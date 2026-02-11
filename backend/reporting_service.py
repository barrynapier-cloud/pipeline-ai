"""
Advanced Reporting Service
Pipeline velocity, conversion metrics, team performance, activity trends
"""
from datetime import datetime, timedelta
from collections import defaultdict


class ReportingService:
    def __init__(self, db):
        self.db = db
    
    async def pipeline_velocity(self, brand_id: str = None, days: int = 90):
        """Calculate average time leads spend in each stage"""
        since = datetime.utcnow() - timedelta(days=days)
        match = {'created_at': {'$gte': since}, 'type': 'stage_change'}
        
        touchpoints = await self.db.touchpoints.find(match).sort('created_at', 1).to_list(5000)
        
        # Group stage changes by lead
        lead_stages = defaultdict(list)
        for tp in touchpoints:
            lead_id = tp.get('lead_id', '')
            meta = tp.get('metadata', {})
            lead_stages[lead_id].append({
                'from': meta.get('old_stage', ''),
                'to': meta.get('new_stage', ''),
                'at': tp['created_at']
            })
        
        # Calculate avg time per stage
        stage_durations = defaultdict(list)
        for lead_id, changes in lead_stages.items():
            for i in range(len(changes) - 1):
                stage = changes[i]['to']
                duration = (changes[i+1]['at'] - changes[i]['at']).total_seconds() / 3600  # hours
                stage_durations[stage].append(duration)
        
        velocity = {}
        for stage, durations in stage_durations.items():
            velocity[stage] = {
                'avg_hours': round(sum(durations) / len(durations), 1) if durations else 0,
                'avg_days': round(sum(durations) / len(durations) / 24, 1) if durations else 0,
                'min_hours': round(min(durations), 1) if durations else 0,
                'max_hours': round(max(durations), 1) if durations else 0,
                'count': len(durations)
            }
        
        return velocity
    
    async def conversion_funnel(self, brand_id: str = None, days: int = 90):
        """Calculate conversion rates between stages"""
        query = {}
        if brand_id:
            query['brand_id'] = brand_id
        
        leads = await self.db.leads.find(query).to_list(5000)
        
        # Get brand stages for ordering
        stages_order = ['new_inquiry', 'qualified', 'discovery', 'under_review', 'negotiation', 'closed_won', 'closed_lost']
        if brand_id:
            brand = await self.db.brands.find_one({'_id': __import__('bson').ObjectId(brand_id)})
            if brand and brand.get('pipeline_stages'):
                stages_order = [s['id'] for s in brand['pipeline_stages']]
        
        # Count leads per stage
        stage_counts = defaultdict(int)
        for lead in leads:
            stage_counts[lead.get('stage', 'unknown')] += 1
        
        # Build funnel
        total = len(leads)
        funnel = []
        cumulative_remaining = total
        for stage in stages_order:
            count = stage_counts.get(stage, 0)
            funnel.append({
                'stage': stage,
                'count': count,
                'percentage': round(count / total * 100, 1) if total > 0 else 0,
                'cumulative_pct': round(cumulative_remaining / total * 100, 1) if total > 0 else 0
            })
        
        # Conversion rate (closed_won / total)
        won = stage_counts.get('closed_won', 0)
        lost = stage_counts.get('closed_lost', 0)
        closed = won + lost
        
        return {
            'funnel': funnel,
            'total_leads': total,
            'closed_won': won,
            'closed_lost': lost,
            'win_rate': round(won / closed * 100, 1) if closed > 0 else 0,
            'overall_conversion': round(won / total * 100, 1) if total > 0 else 0
        }
    
    async def team_performance(self, days: int = 30):
        """Calculate performance metrics per team member"""
        since = datetime.utcnow() - timedelta(days=days)
        
        # Get all users
        users = await self.db.users.find({}, {'password_hash': 0}).to_list(100)
        
        # Get leads and touchpoints
        leads = await self.db.leads.find().to_list(5000)
        touchpoints = await self.db.touchpoints.find(
            {'created_at': {'$gte': since}}
        ).to_list(5000)
        
        # Build per-user metrics
        performance = []
        for user in users:
            user_email = user.get('email', '')
            user_id = str(user.get('_id', ''))
            
            # Leads assigned
            assigned = [l for l in leads if l.get('assigned_to') == user_id or l.get('assigned_to') == user_email]
            
            # Touchpoints by this user (approximation - count notes/emails)
            user_touches = [t for t in touchpoints if t.get('metadata', {}).get('user_id') == user_id]
            
            # Won leads
            won = len([l for l in assigned if l.get('stage') == 'closed_won'])
            total_assigned = len(assigned)
            
            # Active leads (not closed)
            active = len([l for l in assigned if l.get('stage') not in ('closed_won', 'closed_lost')])
            
            # Avg lead score
            scores = [l.get('score', 0) for l in assigned if l.get('score')]
            avg_score = round(sum(scores) / len(scores), 1) if scores else 0
            
            performance.append({
                'user_id': user_id,
                'name': user.get('name', ''),
                'email': user_email,
                'role': user.get('role', ''),
                'total_assigned': total_assigned,
                'active_leads': active,
                'won': won,
                'conversion_rate': round(won / total_assigned * 100, 1) if total_assigned > 0 else 0,
                'touchpoints': len(user_touches),
                'avg_score': avg_score
            })
        
        # Sort by conversion rate
        performance.sort(key=lambda x: x['conversion_rate'], reverse=True)
        
        return performance
    
    async def activity_trends(self, days: int = 30):
        """Get detailed activity trends over time"""
        since = datetime.utcnow() - timedelta(days=days)
        
        # Touchpoints by day
        touchpoints = await self.db.touchpoints.find(
            {'created_at': {'$gte': since}}
        ).to_list(5000)
        
        # Leads created by day
        leads = await self.db.leads.find(
            {'created_at': {'$gte': since}}
        ).to_list(5000)
        
        # Group by day
        daily = defaultdict(lambda: {'touchpoints': 0, 'new_leads': 0, 'emails': 0, 'sms': 0, 'notes': 0, 'stage_changes': 0})
        
        for tp in touchpoints:
            day = tp['created_at'].strftime('%Y-%m-%d')
            daily[day]['touchpoints'] += 1
            tp_type = tp.get('type', '')
            if tp_type == 'email':
                daily[day]['emails'] += 1
            elif tp_type == 'sms':
                daily[day]['sms'] += 1
            elif tp_type == 'note':
                daily[day]['notes'] += 1
            elif tp_type == 'stage_change':
                daily[day]['stage_changes'] += 1
        
        for lead in leads:
            day = lead['created_at'].strftime('%Y-%m-%d')
            daily[day]['new_leads'] += 1
        
        # Convert to sorted list
        trend_data = []
        for day in sorted(daily.keys()):
            entry = daily[day]
            entry['date'] = day
            trend_data.append(entry)
        
        return trend_data
    
    async def time_to_first_response(self, brand_id: str = None, days: int = 90):
        """Calculate average time to first response for leads"""
        since = datetime.utcnow() - timedelta(days=days)
        query = {'created_at': {'$gte': since}}
        if brand_id:
            query['brand_id'] = brand_id
        
        leads = await self.db.leads.find(query).to_list(5000)
        
        response_times = []
        for lead in leads:
            lead_id = str(lead['_id'])
            created = lead['created_at']
            
            # Find first outbound touchpoint
            first_response = await self.db.touchpoints.find_one({
                'lead_id': lead_id,
                'direction': {'$in': ['outbound', 'internal']},
                'type': {'$in': ['email', 'sms', 'note']}
            }, sort=[('created_at', 1)])
            
            if first_response:
                delta = (first_response['created_at'] - created).total_seconds() / 3600  # hours
                if delta >= 0:
                    response_times.append(delta)
        
        if response_times:
            return {
                'avg_hours': round(sum(response_times) / len(response_times), 1),
                'median_hours': round(sorted(response_times)[len(response_times) // 2], 1),
                'min_hours': round(min(response_times), 1),
                'max_hours': round(max(response_times), 1),
                'total_measured': len(response_times),
                'under_1h': len([t for t in response_times if t < 1]),
                'under_24h': len([t for t in response_times if t < 24]),
                'over_48h': len([t for t in response_times if t > 48])
            }
        return {
            'avg_hours': 0, 'median_hours': 0, 'min_hours': 0, 'max_hours': 0,
            'total_measured': 0, 'under_1h': 0, 'under_24h': 0, 'over_48h': 0
        }
    
    async def lead_source_analysis(self, brand_id: str = None):
        """Analyze lead performance by source"""
        query = {}
        if brand_id:
            query['brand_id'] = brand_id
        
        leads = await self.db.leads.find(query).to_list(5000)
        
        sources = defaultdict(lambda: {'count': 0, 'won': 0, 'avg_score': 0, 'scores': []})
        for lead in leads:
            source = lead.get('source', 'unknown')
            sources[source]['count'] += 1
            sources[source]['scores'].append(lead.get('score', 0))
            if lead.get('stage') == 'closed_won':
                sources[source]['won'] += 1
        
        result = []
        for source, data in sources.items():
            avg_score = round(sum(data['scores']) / len(data['scores']), 1) if data['scores'] else 0
            result.append({
                'source': source,
                'count': data['count'],
                'won': data['won'],
                'conversion_rate': round(data['won'] / data['count'] * 100, 1) if data['count'] > 0 else 0,
                'avg_score': avg_score
            })
        
        result.sort(key=lambda x: x['count'], reverse=True)
        return result
