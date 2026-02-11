"""
RBAC Middleware + Audit Logging + Rate Limiting
Role hierarchy: admin > manager > rep
"""
import time
import functools
from datetime import datetime, timedelta
from collections import defaultdict
from fastapi import Request, HTTPException

# Role hierarchy - higher number = more access
ROLE_LEVELS = {
    'rep': 1,
    'manager': 2,
    'admin': 3
}

# Endpoint permission map - minimum role required
ENDPOINT_PERMISSIONS = {
    # Admin only
    'admin_users': 'admin',
    'delete_user': 'admin',
    'create_user': 'admin',
    'update_user': 'admin',
    'integration_settings_write': 'admin',
    'api_keys_manage': 'admin',
    'oauth_connect': 'admin',
    'oauth_disconnect': 'admin',
    
    # Manager+
    'brand_create': 'manager',
    'brand_update': 'manager',
    'brand_delete': 'manager',
    'sequence_manage': 'manager',
    'template_manage': 'manager',
    'reports_view': 'manager',
    'audit_view': 'manager',
    'process_inbox': 'manager',
    
    # Rep+ (everyone authenticated)
    'lead_create': 'rep',
    'lead_update': 'rep',
    'lead_view': 'rep',
    'lead_stage_move': 'rep',
    'ai_features': 'rep',
    'sms_send': 'rep',
    'email_send': 'rep',
    'notifications': 'rep',
    'brand_view': 'rep',
    'template_view': 'rep',
    'sequence_view': 'rep',
    'writing_samples': 'rep',
    'enrichment': 'rep',
}


def check_permission(user_role: str, required_permission: str) -> bool:
    """Check if a user role has the required permission"""
    if not user_role:
        return False
    
    required_role = ENDPOINT_PERMISSIONS.get(required_permission, 'admin')
    user_level = ROLE_LEVELS.get(user_role, 0)
    required_level = ROLE_LEVELS.get(required_role, 3)
    
    return user_level >= required_level


def require_role(min_role: str):
    """Check if user meets minimum role requirement"""
    def check(user):
        if not user:
            return False
        user_level = ROLE_LEVELS.get(user.get('role', ''), 0)
        required_level = ROLE_LEVELS.get(min_role, 3)
        return user_level >= required_level
    return check


class AuditLogger:
    """Audit logging service - tracks all user actions"""
    
    def __init__(self, db):
        self.db = db
    
    async def log(self, action: str, user_email: str = 'system', user_id: str = '',
                  resource_type: str = '', resource_id: str = '', details: dict = None,
                  ip_address: str = '', severity: str = 'info'):
        """Create an audit log entry"""
        entry = {
            'action': action,
            'user_email': user_email,
            'user_id': user_id,
            'resource_type': resource_type,
            'resource_id': resource_id,
            'details': details or {},
            'ip_address': ip_address,
            'severity': severity,
            'timestamp': datetime.utcnow()
        }
        await self.db.audit_logs.insert_one(entry)
        return entry
    
    async def get_logs(self, filters: dict = None, limit: int = 100, skip: int = 0):
        """Retrieve audit logs with optional filtering"""
        query = filters or {}
        cursor = self.db.audit_logs.find(query).sort('timestamp', -1).skip(skip).limit(limit)
        logs = await cursor.to_list(limit)
        total = await self.db.audit_logs.count_documents(query)
        return logs, total
    
    async def get_user_activity(self, user_email: str, days: int = 30):
        """Get activity for a specific user"""
        since = datetime.utcnow() - timedelta(days=days)
        query = {'user_email': user_email, 'timestamp': {'$gte': since}}
        logs = await self.db.audit_logs.find(query).sort('timestamp', -1).to_list(500)
        return logs
    
    async def get_stats(self, days: int = 30):
        """Get audit statistics"""
        since = datetime.utcnow() - timedelta(days=days)
        query = {'timestamp': {'$gte': since}}
        
        total = await self.db.audit_logs.count_documents(query)
        
        # Action breakdown
        pipeline = [
            {'$match': query},
            {'$group': {'_id': '$action', 'count': {'$sum': 1}}},
            {'$sort': {'count': -1}}
        ]
        action_counts = {}
        async for doc in self.db.audit_logs.aggregate(pipeline):
            action_counts[doc['_id']] = doc['count']
        
        # User activity
        user_pipeline = [
            {'$match': query},
            {'$group': {'_id': '$user_email', 'count': {'$sum': 1}}},
            {'$sort': {'count': -1}},
            {'$limit': 10}
        ]
        user_activity = []
        async for doc in self.db.audit_logs.aggregate(user_pipeline):
            user_activity.append({'email': doc['_id'], 'actions': doc['count']})
        
        # Severity breakdown
        severity_pipeline = [
            {'$match': query},
            {'$group': {'_id': '$severity', 'count': {'$sum': 1}}}
        ]
        severity_counts = {}
        async for doc in self.db.audit_logs.aggregate(severity_pipeline):
            severity_counts[doc['_id']] = doc['count']
        
        return {
            'total_events': total,
            'action_breakdown': action_counts,
            'top_users': user_activity,
            'severity_breakdown': severity_counts,
            'period_days': days
        }


class RateLimiter:
    """In-memory rate limiter for Bot API"""
    
    def __init__(self, requests_per_minute: int = 60, requests_per_hour: int = 1000):
        self.rpm = requests_per_minute
        self.rph = requests_per_hour
        self.minute_buckets = defaultdict(list)  # key -> list of timestamps
        self.hour_buckets = defaultdict(list)
    
    def _cleanup(self, bucket: list, window_seconds: int):
        """Remove expired entries"""
        cutoff = time.time() - window_seconds
        while bucket and bucket[0] < cutoff:
            bucket.pop(0)
    
    def check_rate(self, key: str) -> tuple:
        """Check if request is within rate limits. Returns (allowed, info)"""
        now = time.time()
        
        # Minute check
        self._cleanup(self.minute_buckets[key], 60)
        if len(self.minute_buckets[key]) >= self.rpm:
            return False, {
                'error': 'Rate limit exceeded',
                'limit': f'{self.rpm}/minute',
                'retry_after': 60 - (now - self.minute_buckets[key][0])
            }
        
        # Hour check
        self._cleanup(self.hour_buckets[key], 3600)
        if len(self.hour_buckets[key]) >= self.rph:
            return False, {
                'error': 'Rate limit exceeded',
                'limit': f'{self.rph}/hour',
                'retry_after': 3600 - (now - self.hour_buckets[key][0])
            }
        
        # Record request
        self.minute_buckets[key].append(now)
        self.hour_buckets[key].append(now)
        
        return True, {
            'remaining_minute': self.rpm - len(self.minute_buckets[key]),
            'remaining_hour': self.rph - len(self.hour_buckets[key])
        }
    
    def get_usage(self, key: str) -> dict:
        """Get current usage stats for a key"""
        self._cleanup(self.minute_buckets[key], 60)
        self._cleanup(self.hour_buckets[key], 3600)
        return {
            'requests_this_minute': len(self.minute_buckets[key]),
            'requests_this_hour': len(self.hour_buckets[key]),
            'limit_per_minute': self.rpm,
            'limit_per_hour': self.rph
        }


# Global rate limiter instance
bot_rate_limiter = RateLimiter(requests_per_minute=30, requests_per_hour=500)
