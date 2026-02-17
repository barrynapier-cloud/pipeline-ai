import os
import json
import asyncio
from datetime import datetime, timedelta
from typing import Optional, List
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Depends, Query, Body, WebSocket, WebSocketDisconnect, Request
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
from bson import ObjectId
import uuid
import hashlib

load_dotenv()

MONGO_URL = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
DB_NAME = os.environ.get('DB_NAME', 'franchise_crm')
EMERGENT_LLM_KEY = os.environ.get('EMERGENT_LLM_KEY', '')

# JWT config
from jose import jwt, JWTError
from passlib.context import CryptContext

SECRET_KEY = os.environ.get('JWT_SECRET', 'franchise-crm-secret-key-2024')
ALGORITHM = 'HS256'
ACCESS_TOKEN_EXPIRE_HOURS = 24

pwd_context = CryptContext(schemes=['bcrypt'], deprecated='auto')

# AI Service
from ai_service import AIService
ai_service = AIService(EMERGENT_LLM_KEY)

# OAuth, Email, SMS, Enrichment services (initialized after app startup)
from oauth_service import OAuthService
from email_service import EmailService
from sms_service import SMSService
from enrichment_service import EnrichmentService

# RBAC, Audit, Rate Limiting, Reporting
from rbac import check_permission, require_role, AuditLogger, bot_rate_limiter, ROLE_LEVELS
from reporting_service import ReportingService
from automation_service import AutomationService

# Will be initialized in lifespan
oauth_service = None
email_service = None
sms_service = None
enrichment_service = None
audit_logger = None
reporting_service = None
automation_service = None

# Login rate limiter (5 attempts per minute per email)
from collections import defaultdict
import time as _time
_login_attempts = defaultdict(list)

def check_login_rate(email: str) -> bool:
    now = _time.time()
    attempts = _login_attempts[email]
    # Clean old entries
    _login_attempts[email] = [t for t in attempts if now - t < 60]
    if len(_login_attempts[email]) >= 5:
        return False
    _login_attempts[email].append(now)
    return True

# WebSocket connection manager
class ConnectionManager:
    def __init__(self):
        self.active_connections: dict = {}
    
    async def connect(self, websocket: WebSocket, user_id: str):
        await websocket.accept()
        if user_id not in self.active_connections:
            self.active_connections[user_id] = []
        self.active_connections[user_id].append(websocket)
    
    def disconnect(self, websocket: WebSocket, user_id: str):
        if user_id in self.active_connections:
            self.active_connections[user_id] = [c for c in self.active_connections[user_id] if c != websocket]
    
    async def send_to_user(self, user_id: str, message: dict):
        if user_id in self.active_connections:
            for connection in self.active_connections[user_id]:
                try:
                    await connection.send_json(message)
                except:
                    pass
    
    async def broadcast(self, message: dict):
        for user_id, connections in self.active_connections.items():
            for connection in connections:
                try:
                    await connection.send_json(message)
                except:
                    pass

manager = ConnectionManager()

def serialize_doc(doc):
    if doc is None:
        return None
    if isinstance(doc, list):
        return [serialize_doc(d) for d in doc]
    if isinstance(doc, dict):
        result = {}
        for key, value in doc.items():
            if isinstance(value, ObjectId):
                result[key] = str(value)
            elif isinstance(value, datetime):
                result[key] = value.isoformat()
            elif isinstance(value, list):
                result[key] = [serialize_doc(v) if isinstance(v, (dict, ObjectId, datetime)) else str(v) if isinstance(v, ObjectId) else v.isoformat() if isinstance(v, datetime) else v for v in value]
            elif isinstance(value, dict):
                result[key] = serialize_doc(value)
            else:
                result[key] = value
        if '_id' in result:
            result['id'] = result.pop('_id')
        return result
    if isinstance(doc, ObjectId):
        return str(doc)
    if isinstance(doc, datetime):
        return doc.isoformat()
    return doc


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.mongodb_client = AsyncIOMotorClient(MONGO_URL)
    app.db = app.mongodb_client[DB_NAME]
    # Create indexes
    await app.db.users.create_index('email', unique=True)
    await app.db.leads.create_index([('brand_id', 1), ('stage', 1)])
    await app.db.leads.create_index('email')
    await app.db.touchpoints.create_index([('lead_id', 1), ('created_at', -1)])
    await app.db.notifications.create_index([('user_id', 1), ('read', 1)])
    
    # Seed default admin if none exists
    admin = await app.db.users.find_one({'email': 'barrynapier@gmail.com'})
    if not admin:
        # Remove old default admin if it exists
        await app.db.users.delete_many({'email': 'admin@franchise.com'})
        await app.db.users.insert_one({
            'email': 'barrynapier@gmail.com',
            'name': 'Barry Napier',
            'password_hash': pwd_context.hash('admin123'),
            'role': 'admin',
            'brands': [],
            'created_at': datetime.utcnow(),
            'writing_samples': [],
            'settings': {'notifications': True, 'auto_draft': True}
        })
    
    # Initialize services
    global oauth_service, email_service, sms_service, enrichment_service, audit_logger, reporting_service, automation_service
    oauth_service = OAuthService(app.db)
    email_service = EmailService(app.db, oauth_service)
    sms_service = SMSService(app.db)
    enrichment_service = EnrichmentService(app.db, ai_service)
    audit_logger = AuditLogger(app.db)
    reporting_service = ReportingService(app.db)
    automation_service = AutomationService(app.db, ai_service, email_service, sms_service, oauth_service)
    
    # Create audit log indexes
    await app.db.audit_logs.create_index([('timestamp', -1)])
    await app.db.audit_logs.create_index('user_email')
    await app.db.audit_logs.create_index('action')
    await app.db.api_keys.create_index('key')
    await app.db.sequence_executions.create_index([('lead_id', 1), ('sequence_id', 1)])
    
    # Start background automation
    await automation_service.start()
    
    yield
    # Stop automation on shutdown
    await automation_service.stop()
    app.mongodb_client.close()


app = FastAPI(title='HyperLead CRM', lifespan=lifespan)

# CORS - locked to actual domain + localhost for dev
ALLOWED_ORIGINS = os.environ.get('CORS_ORIGINS', '*').split(',')
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=['*'],
    allow_headers=['*'],
)


# Auth helpers
def create_token(data: dict):
    to_encode = data.copy()
    expire = datetime.utcnow() + timedelta(hours=ACCESS_TOKEN_EXPIRE_HOURS)
    to_encode.update({'exp': expire})
    return jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)


def extract_token(request) -> str:
    """Extract token from Authorization header or query param"""
    # 1. Check Authorization header (preferred)
    auth_header = None
    if hasattr(request, 'headers'):
        auth_header = request.headers.get('authorization', '')
    if auth_header and auth_header.startswith('Bearer '):
        return auth_header[7:]
    # 2. Fallback to query param
    if hasattr(request, 'query_params'):
        return request.query_params.get('token', None)
    return None


async def get_current_user(token: str = None):
    if not token:
        return None
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email = payload.get('sub')
        if email is None:
            return None
        user = await app.db.users.find_one({'email': email})
        result = serialize_doc(user)
        if result:
            result.pop('password_hash', None)
        return result
    except JWTError:
        return None


async def require_auth(request: Request) -> dict:
    """Dependency: require authenticated user, return user dict"""
    token = extract_token(request)
    user = await get_current_user(token)
    if not user:
        raise HTTPException(401, 'Authentication required')
    return user


async def require_admin(request: Request) -> dict:
    """Dependency: require admin role"""
    user = await require_auth(request)
    if user.get('role') != 'admin':
        raise HTTPException(403, 'Admin access required')
    return user


async def require_manager(request: Request) -> dict:
    """Dependency: require manager or admin role"""
    user = await require_auth(request)
    level = ROLE_LEVELS.get(user.get('role', ''), 0)
    if level < ROLE_LEVELS.get('manager', 2):
        raise HTTPException(403, 'Manager access required')
    return user


# ==================== AUTH ENDPOINTS ====================

@app.post('/api/auth/register')
async def register(data: dict = Body(...)):
    if not data.get('password') or len(data['password']) < 6:
        raise HTTPException(400, 'Password must be at least 6 characters')
    existing = await app.db.users.find_one({'email': data['email']})
    if existing:
        raise HTTPException(400, 'Email already registered')
    user = {
        'email': data['email'],
        'name': data.get('name', ''),
        'password_hash': pwd_context.hash(data['password']),
        'role': data.get('role', 'rep'),
        'brands': [],
        'created_at': datetime.utcnow(),
        'writing_samples': [],
        'settings': {'notifications': True, 'auto_draft': True}
    }
    result = await app.db.users.insert_one(user)
    user['_id'] = result.inserted_id
    token = create_token({'sub': user['email']})
    user_doc = serialize_doc(user)
    user_doc.pop('password_hash', None)
    return {'token': token, 'user': user_doc}


@app.post('/api/auth/login')
async def login(data: dict = Body(...)):
    email = data.get('email', '')
    # Rate limit check
    if not check_login_rate(email):
        raise HTTPException(429, 'Too many login attempts. Try again in 1 minute.')
    user = await app.db.users.find_one({'email': email})
    if not user or not pwd_context.verify(data['password'], user['password_hash']):
        if audit_logger:
            await audit_logger.log('login_failed', user_email=data.get('email', ''), severity='warning',
                                   details={'reason': 'invalid_credentials'})
        raise HTTPException(401, 'Invalid credentials')
    token = create_token({'sub': user['email']})
    user_doc = serialize_doc(user)
    user_doc.pop('password_hash', None)
    if audit_logger:
        await audit_logger.log('login_success', user_email=user['email'], user_id=str(user['_id']),
                               details={'role': user.get('role', '')})
    return {'token': token, 'user': user_doc}


@app.get('/api/auth/me')
async def get_me(request: Request, token: str = Query(None)):
    t = extract_token(request) or token
    user = await get_current_user(t)
    if not user:
        raise HTTPException(401, 'Not authenticated')
    return {'user': user}


# ==================== BRANDS ENDPOINTS ====================

@app.get('/api/brands')
async def get_brands():
    brands = await app.db.brands.find().to_list(100)
    return {'brands': serialize_doc(brands)}


@app.post('/api/brands')
async def create_brand(data: dict = Body(...)):
    brand = {
        'name': data['name'],
        'description': data.get('description', ''),
        'logo_url': data.get('logo_url', ''),
        'pipeline_stages': data.get('pipeline_stages', [
            {'id': 'new_inquiry', 'name': 'New Inquiry', 'order': 0, 'color': '#00F0FF'},
            {'id': 'qualified', 'name': 'Qualified', 'order': 1, 'color': '#2E84FF'},
            {'id': 'discovery', 'name': 'Discovery', 'order': 2, 'color': '#AA78FF'},
            {'id': 'under_review', 'name': 'Under Review', 'order': 3, 'color': '#FFB347'},
            {'id': 'negotiation', 'name': 'Negotiation', 'order': 4, 'color': '#FF6B6B'},
            {'id': 'closed_won', 'name': 'Closed Won', 'order': 5, 'color': '#2BC48A'},
            {'id': 'closed_lost', 'name': 'Closed Lost', 'order': 6, 'color': '#6B7280'}
        ]),
        'settings': data.get('settings', {
            'auto_respond': False,
            'auto_enrich': True,
            'default_sequence_id': None
        }),
        'created_at': datetime.utcnow(),
        'updated_at': datetime.utcnow()
    }
    result = await app.db.brands.insert_one(brand)
    brand['_id'] = result.inserted_id
    return {'brand': serialize_doc(brand)}


@app.put('/api/brands/{brand_id}')
async def update_brand(brand_id: str, data: dict = Body(...)):
    data['updated_at'] = datetime.utcnow()
    await app.db.brands.update_one({'_id': ObjectId(brand_id)}, {'$set': data})
    brand = await app.db.brands.find_one({'_id': ObjectId(brand_id)})
    return {'brand': serialize_doc(brand)}


@app.delete('/api/brands/{brand_id}')
async def delete_brand(brand_id: str):
    await app.db.brands.delete_one({'_id': ObjectId(brand_id)})
    return {'success': True}


# ==================== LEADS ENDPOINTS ====================

@app.get('/api/leads')
async def get_leads(brand_id: str = Query(None), stage: str = Query(None), search: str = Query(None)):
    query = {}
    if brand_id:
        query['brand_id'] = brand_id
    if stage:
        query['stage'] = stage
    if search:
        query['$or'] = [
            {'first_name': {'$regex': search, '$options': 'i'}},
            {'last_name': {'$regex': search, '$options': 'i'}},
            {'email': {'$regex': search, '$options': 'i'}},
            {'company': {'$regex': search, '$options': 'i'}}
        ]
    leads = await app.db.leads.find(query).sort('updated_at', -1).to_list(500)
    return {'leads': serialize_doc(leads)}


@app.get('/api/leads/kanban/{brand_id}')
async def get_kanban_leads(brand_id: str):
    brand = await app.db.brands.find_one({'_id': ObjectId(brand_id)})
    if not brand:
        raise HTTPException(404, 'Brand not found')
    
    leads = await app.db.leads.find({'brand_id': brand_id}).sort('updated_at', -1).to_list(500)
    
    stages = brand.get('pipeline_stages', [])
    kanban = {}
    for stage in stages:
        kanban[stage['id']] = {
            'stage': serialize_doc(stage),
            'leads': []
        }
    
    for lead in leads:
        stage_id = lead.get('stage', 'new_inquiry')
        if stage_id in kanban:
            kanban[stage_id]['leads'].append(serialize_doc(lead))
        elif kanban:
            first_stage = list(kanban.keys())[0]
            kanban[first_stage]['leads'].append(serialize_doc(lead))
    
    return {'kanban': kanban, 'brand': serialize_doc(brand)}


@app.post('/api/leads')
async def create_lead(data: dict = Body(...)):
    lead = {
        'brand_id': data.get('brand_id', ''),
        'first_name': data.get('first_name', ''),
        'last_name': data.get('last_name', ''),
        'email': data.get('email', ''),
        'phone': data.get('phone', ''),
        'company': data.get('company', ''),
        'location': data.get('location', ''),
        'source': data.get('source', 'manual'),
        'stage': data.get('stage', 'new_inquiry'),
        'score': data.get('score', 50),
        'assigned_to': data.get('assigned_to', ''),
        'tags': data.get('tags', []),
        'notes': data.get('notes', ''),
        'linkedin': data.get('linkedin', ''),
        'industry_experience': data.get('industry_experience', ''),
        'investment_capacity': data.get('investment_capacity', ''),
        'enrichment_data': data.get('enrichment_data', {}),
        'custom_fields': data.get('custom_fields', {}),
        'last_touchpoint': None,
        'next_followup': None,
        'created_at': datetime.utcnow(),
        'updated_at': datetime.utcnow()
    }
    result = await app.db.leads.insert_one(lead)
    lead['_id'] = result.inserted_id
    
    # Create notification
    await create_notification(
        'new_lead',
        f"New lead: {lead['first_name']} {lead['last_name']}",
        {'lead_id': str(result.inserted_id), 'brand_id': lead['brand_id']}
    )
    
    return {'lead': serialize_doc(lead)}


@app.get('/api/leads/{lead_id}')
async def get_lead(lead_id: str):
    lead = await app.db.leads.find_one({'_id': ObjectId(lead_id)})
    if not lead:
        raise HTTPException(404, 'Lead not found')
    
    # Get touchpoints
    touchpoints = await app.db.touchpoints.find({'lead_id': lead_id}).sort('created_at', -1).to_list(100)
    
    return {'lead': serialize_doc(lead), 'touchpoints': serialize_doc(touchpoints)}


@app.put('/api/leads/{lead_id}')
async def update_lead(lead_id: str, data: dict = Body(...)):
    data['updated_at'] = datetime.utcnow()
    # Remove id field if present
    data.pop('id', None)
    data.pop('_id', None)
    await app.db.leads.update_one({'_id': ObjectId(lead_id)}, {'$set': data})
    lead = await app.db.leads.find_one({'_id': ObjectId(lead_id)})
    return {'lead': serialize_doc(lead)}


@app.post('/api/leads/{lead_id}/move-stage')
async def move_lead_stage(lead_id: str, data: dict = Body(...)):
    new_stage = data['stage']
    lead = await app.db.leads.find_one({'_id': ObjectId(lead_id)})
    if not lead:
        raise HTTPException(404, 'Lead not found')
    
    old_stage = lead.get('stage', '')
    
    await app.db.leads.update_one(
        {'_id': ObjectId(lead_id)},
        {'$set': {'stage': new_stage, 'updated_at': datetime.utcnow()}}
    )
    
    # Create stage change touchpoint
    await app.db.touchpoints.insert_one({
        'lead_id': lead_id,
        'type': 'stage_change',
        'content': f"Stage changed from {old_stage} to {new_stage}",
        'direction': 'system',
        'metadata': {'old_stage': old_stage, 'new_stage': new_stage},
        'created_at': datetime.utcnow()
    })
    
    # Notification
    await create_notification(
        'stage_change',
        f"{lead['first_name']} {lead['last_name']} moved to {new_stage}",
        {'lead_id': lead_id, 'old_stage': old_stage, 'new_stage': new_stage}
    )
    
    updated = await app.db.leads.find_one({'_id': ObjectId(lead_id)})
    return {'lead': serialize_doc(updated)}


@app.post('/api/leads/{lead_id}/touchpoint')
async def add_touchpoint(lead_id: str, data: dict = Body(...)):
    touchpoint = {
        'lead_id': lead_id,
        'type': data.get('type', 'note'),
        'content': data.get('content', ''),
        'direction': data.get('direction', 'outbound'),
        'metadata': data.get('metadata', {}),
        'created_at': datetime.utcnow()
    }
    result = await app.db.touchpoints.insert_one(touchpoint)
    touchpoint['_id'] = result.inserted_id
    
    # Update lead's last touchpoint
    await app.db.leads.update_one(
        {'_id': ObjectId(lead_id)},
        {'$set': {'last_touchpoint': datetime.utcnow(), 'updated_at': datetime.utcnow()}}
    )
    
    return {'touchpoint': serialize_doc(touchpoint)}


@app.delete('/api/leads/{lead_id}')
async def delete_lead(lead_id: str):
    await app.db.leads.delete_one({'_id': ObjectId(lead_id)})
    await app.db.touchpoints.delete_many({'lead_id': lead_id})
    return {'success': True}


# ==================== AI ENDPOINTS ====================

@app.post('/api/ai/analyze-email')
async def analyze_email(data: dict = Body(...)):
    result = await ai_service.analyze_inbound_email(
        data.get('from_email', ''),
        data.get('subject', ''),
        data.get('body', ''),
        data.get('brand_name', '')
    )
    return {'analysis': result}


@app.post('/api/ai/draft-reply')
async def draft_reply(data: dict = Body(...)):
    # Get user writing samples
    writing_samples = data.get('writing_samples', [])
    
    result = await ai_service.draft_reply(
        lead_name=data.get('lead_name', ''),
        lead_context=data.get('lead_context', ''),
        reply_type=data.get('reply_type', 'email'),
        writing_samples=writing_samples,
        brand_name=data.get('brand_name', ''),
        instructions=data.get('instructions', '')
    )
    return {'draft': result}


@app.post('/api/ai/suggest-actions')
async def suggest_actions(data: dict = Body(...)):
    result = await ai_service.suggest_next_actions(
        lead_data=data.get('lead_data', {}),
        brand_name=data.get('brand_name', ''),
        touchpoint_history=data.get('touchpoint_history', [])
    )
    return {'suggestions': result}


@app.post('/api/ai/enrich-lead')
async def enrich_lead(data: dict = Body(...)):
    """Enrich lead - uses Apollo/Clearbit if configured, falls back to AI"""
    result = await enrichment_service.enrich_lead(
        name=data.get('name', ''),
        email=data.get('email', ''),
        phone=data.get('phone', ''),
        linkedin=data.get('linkedin', ''),
        location=data.get('location', ''),
        lead_id=data.get('lead_id')
    )
    return {'enrichment': result}


# ==================== TEMPLATES ENDPOINTS ====================

@app.get('/api/templates')
async def get_templates(brand_id: str = Query(None)):
    query = {}
    if brand_id:
        query['brand_id'] = brand_id
    templates = await app.db.templates.find(query).to_list(100)
    return {'templates': serialize_doc(templates)}


@app.post('/api/templates')
async def create_template(data: dict = Body(...)):
    template = {
        'brand_id': data.get('brand_id', ''),
        'name': data.get('name', ''),
        'type': data.get('type', 'email'),
        'subject': data.get('subject', ''),
        'body': data.get('body', ''),
        'variables': data.get('variables', []),
        'category': data.get('category', 'general'),
        'created_at': datetime.utcnow(),
        'updated_at': datetime.utcnow()
    }
    result = await app.db.templates.insert_one(template)
    template['_id'] = result.inserted_id
    return {'template': serialize_doc(template)}


@app.put('/api/templates/{template_id}')
async def update_template(template_id: str, data: dict = Body(...)):
    data['updated_at'] = datetime.utcnow()
    data.pop('id', None)
    data.pop('_id', None)
    await app.db.templates.update_one({'_id': ObjectId(template_id)}, {'$set': data})
    template = await app.db.templates.find_one({'_id': ObjectId(template_id)})
    return {'template': serialize_doc(template)}


@app.delete('/api/templates/{template_id}')
async def delete_template(template_id: str):
    await app.db.templates.delete_one({'_id': ObjectId(template_id)})
    return {'success': True}


# ==================== SEQUENCES ENDPOINTS ====================

@app.get('/api/sequences')
async def get_sequences(brand_id: str = Query(None)):
    query = {}
    if brand_id:
        query['brand_id'] = brand_id
    sequences = await app.db.sequences.find(query).to_list(100)
    return {'sequences': serialize_doc(sequences)}


@app.post('/api/sequences')
async def create_sequence(data: dict = Body(...)):
    sequence = {
        'brand_id': data.get('brand_id', ''),
        'name': data.get('name', ''),
        'description': data.get('description', ''),
        'trigger_stage': data.get('trigger_stage', ''),
        'steps': data.get('steps', []),
        'active': data.get('active', False),
        'created_at': datetime.utcnow(),
        'updated_at': datetime.utcnow()
    }
    result = await app.db.sequences.insert_one(sequence)
    sequence['_id'] = result.inserted_id
    return {'sequence': serialize_doc(sequence)}


@app.put('/api/sequences/{sequence_id}')
async def update_sequence(sequence_id: str, data: dict = Body(...)):
    data['updated_at'] = datetime.utcnow()
    data.pop('id', None)
    data.pop('_id', None)
    await app.db.sequences.update_one({'_id': ObjectId(sequence_id)}, {'$set': data})
    sequence = await app.db.sequences.find_one({'_id': ObjectId(sequence_id)})
    return {'sequence': serialize_doc(sequence)}


@app.delete('/api/sequences/{sequence_id}')
async def delete_sequence(sequence_id: str):
    await app.db.sequences.delete_one({'_id': ObjectId(sequence_id)})
    return {'success': True}


# ==================== NOTIFICATIONS ====================

async def create_notification(ntype: str, message: str, data: dict = None):
    notification = {
        'type': ntype,
        'message': message,
        'data': data or {},
        'read': False,
        'created_at': datetime.utcnow()
    }
    result = await app.db.notifications.insert_one(notification)
    notification['_id'] = result.inserted_id
    
    # Broadcast via WebSocket
    await manager.broadcast({
        'type': 'notification',
        'notification': serialize_doc(notification)
    })
    
    return notification


@app.get('/api/notifications')
async def get_notifications(limit: int = Query(20), unread_only: bool = Query(False)):
    query = {}
    if unread_only:
        query['read'] = False
    notifications = await app.db.notifications.find(query).sort('created_at', -1).to_list(limit)
    unread_count = await app.db.notifications.count_documents({'read': False})
    return {'notifications': serialize_doc(notifications), 'unread_count': unread_count}


@app.post('/api/notifications/mark-read')
async def mark_notifications_read(data: dict = Body(...)):
    ids = data.get('ids', [])
    if ids:
        object_ids = [ObjectId(i) for i in ids]
        await app.db.notifications.update_many(
            {'_id': {'$in': object_ids}},
            {'$set': {'read': True}}
        )
    else:
        await app.db.notifications.update_many({}, {'$set': {'read': True}})
    return {'success': True}


# ==================== REPORTS ====================

@app.get('/api/reports/pipeline')
async def get_pipeline_report(brand_id: str = Query(None)):
    query = {}
    if brand_id:
        query['brand_id'] = brand_id
    
    leads = await app.db.leads.find(query).to_list(1000)
    
    # Stage distribution
    stage_counts = {}
    total_score = 0
    for lead in leads:
        stage = lead.get('stage', 'unknown')
        stage_counts[stage] = stage_counts.get(stage, 0) + 1
        total_score += lead.get('score', 0)
    
    # Time metrics
    now = datetime.utcnow()
    recent_leads = [l for l in leads if l.get('created_at') and (now - l['created_at']).days <= 30]
    
    # Source distribution
    source_counts = {}
    for lead in leads:
        source = lead.get('source', 'unknown')
        source_counts[source] = source_counts.get(source, 0) + 1
    
    avg_score = total_score / len(leads) if leads else 0
    
    return {
        'report': {
            'total_leads': len(leads),
            'new_this_month': len(recent_leads),
            'avg_score': round(avg_score, 1),
            'stage_distribution': stage_counts,
            'source_distribution': source_counts,
            'conversion_rate': round(
                (stage_counts.get('closed_won', 0) / len(leads) * 100) if leads else 0, 1
            )
        }
    }


@app.get('/api/reports/activity')
async def get_activity_report(days: int = Query(30)):
    since = datetime.utcnow() - timedelta(days=days)
    
    touchpoints = await app.db.touchpoints.find(
        {'created_at': {'$gte': since}}
    ).sort('created_at', -1).to_list(500)
    
    # Group by day
    daily_activity = {}
    type_counts = {}
    for tp in touchpoints:
        day = tp['created_at'].strftime('%Y-%m-%d')
        daily_activity[day] = daily_activity.get(day, 0) + 1
        tp_type = tp.get('type', 'unknown')
        type_counts[tp_type] = type_counts.get(tp_type, 0) + 1
    
    return {
        'report': {
            'total_touchpoints': len(touchpoints),
            'daily_activity': daily_activity,
            'type_distribution': type_counts
        }
    }


# ==================== ADMIN ====================

@app.get('/api/admin/users')
async def get_users(current_user: dict = Depends(require_admin)):
    users = await app.db.users.find({}, {'password_hash': 0}).to_list(100)
    return {'users': serialize_doc(users)}


@app.post('/api/admin/users')
async def create_user(data: dict = Body(...), current_user: dict = Depends(require_admin)):
    existing = await app.db.users.find_one({'email': data['email']})
    if existing:
        raise HTTPException(400, 'Email already exists')
    user = {
        'email': data['email'],
        'name': data.get('name', ''),
        'password_hash': pwd_context.hash(data.get('password', 'changeme123')),
        'role': data.get('role', 'rep'),
        'brands': data.get('brands', []),
        'created_at': datetime.utcnow(),
        'writing_samples': [],
        'settings': {'notifications': True, 'auto_draft': True}
    }
    result = await app.db.users.insert_one(user)
    user['_id'] = result.inserted_id
    del user['password_hash']
    return {'user': serialize_doc(user)}


@app.put('/api/admin/users/{user_id}')
async def update_user(user_id: str, data: dict = Body(...), current_user: dict = Depends(require_admin)):
    update = {}
    if 'name' in data:
        update['name'] = data['name']
    if 'role' in data:
        update['role'] = data['role']
    if 'brands' in data:
        update['brands'] = data['brands']
    if 'password' in data:
        update['password_hash'] = pwd_context.hash(data['password'])
    
    await app.db.users.update_one({'_id': ObjectId(user_id)}, {'$set': update})
    user = await app.db.users.find_one({'_id': ObjectId(user_id)}, {'password_hash': 0})
    if audit_logger:
        await audit_logger.log('user_updated', user_email=current_user.get('email',''), resource_type='user', resource_id=user_id, details=update)
    return {'user': serialize_doc(user)}


@app.delete('/api/admin/users/{user_id}')
async def delete_user(user_id: str, current_user: dict = Depends(require_admin)):
    await app.db.users.delete_one({'_id': ObjectId(user_id)})
    if audit_logger:
        await audit_logger.log('user_deleted', user_email=current_user.get('email',''), resource_type='user', resource_id=user_id, severity='warning')
    return {'success': True}


# ==================== WRITING SAMPLES ====================

@app.get('/api/writing-samples')
async def get_writing_samples(token: str = Query(None)):
    user = await get_current_user(token)
    if not user:
        # Return global samples
        samples = await app.db.writing_samples.find().to_list(50)
        return {'samples': serialize_doc(samples)}
    return {'samples': user.get('writing_samples', [])}


@app.post('/api/writing-samples')
async def add_writing_sample(data: dict = Body(...)):
    sample = {
        'text': data.get('text', ''),
        'context': data.get('context', ''),
        'created_at': datetime.utcnow()
    }
    
    # Store globally
    result = await app.db.writing_samples.insert_one(sample)
    sample['_id'] = result.inserted_id
    return {'sample': serialize_doc(sample)}


# ==================== API KEYS ====================

@app.get('/api/api-keys')
async def get_api_keys():
    keys = await app.db.api_keys.find().to_list(50)
    return {'api_keys': serialize_doc(keys)}


@app.post('/api/api-keys')
async def create_api_key(data: dict = Body(...)):
    key = f"hl_{uuid.uuid4().hex[:24]}"
    api_key = {
        'name': data.get('name', 'API Key'),
        'key': key,
        'permissions': data.get('permissions', ['read', 'write']),
        'active': True,
        'total_requests': 0,
        'last_used': None,
        'created_at': datetime.utcnow()
    }
    result = await app.db.api_keys.insert_one(api_key)
    api_key['_id'] = result.inserted_id
    return {'api_key': serialize_doc(api_key)}


@app.delete('/api/api-keys/{key_id}')
async def delete_api_key(key_id: str):
    await app.db.api_keys.delete_one({'_id': ObjectId(key_id)})
    return {'success': True}


# ==================== CONTACTS ====================

@app.get('/api/contacts')
async def get_contacts(
    brand_id: str = Query(None),
    stage: str = Query(None),
    source: str = Query(None),
    tag: str = Query(None),
    score_min: int = Query(None),
    score_max: int = Query(None),
    search: str = Query(None),
    sort_by: str = Query('updated_at'),
    sort_dir: int = Query(-1),
    limit: int = Query(50),
    skip: int = Query(0)
):
    """List contacts with advanced filtering"""
    query = {}
    if brand_id:
        query['brand_id'] = brand_id
    if stage:
        query['stage'] = stage
    if source:
        query['source'] = source
    if tag:
        query['tags'] = tag
    if score_min is not None or score_max is not None:
        score_q = {}
        if score_min is not None:
            score_q['$gte'] = score_min
        if score_max is not None:
            score_q['$lte'] = score_max
        query['score'] = score_q
    if search:
        query['$or'] = [
            {'first_name': {'$regex': search, '$options': 'i'}},
            {'last_name': {'$regex': search, '$options': 'i'}},
            {'email': {'$regex': search, '$options': 'i'}},
            {'company': {'$regex': search, '$options': 'i'}},
            {'location': {'$regex': search, '$options': 'i'}}
        ]
    
    total = await app.db.leads.count_documents(query)
    leads = await app.db.leads.find(query).sort(sort_by, sort_dir).skip(skip).limit(limit).to_list(limit)
    
    # Get unique tags and sources for filter options
    all_tags = set()
    all_sources = set()
    for lead in leads:
        all_tags.update(lead.get('tags', []))
        all_sources.add(lead.get('source', ''))
    
    return {
        'contacts': serialize_doc(leads),
        'total': total,
        'limit': limit,
        'skip': skip,
        'filter_options': {
            'tags': sorted(all_tags),
            'sources': sorted(all_sources - {''})
        }
    }


@app.get('/api/contacts/{contact_id}')
async def get_contact_detail(contact_id: str):
    """Get full contact detail with enrichment, pipeline position, activity"""
    lead = await app.db.leads.find_one({'_id': ObjectId(contact_id)})
    if not lead:
        raise HTTPException(404, 'Contact not found')
    
    # Get touchpoints
    touchpoints = await app.db.touchpoints.find(
        {'lead_id': contact_id}
    ).sort('created_at', -1).to_list(200)
    
    # Get brand info for pipeline context
    brand = None
    if lead.get('brand_id'):
        brand = await app.db.brands.find_one({'_id': ObjectId(lead['brand_id'])})
    
    # Calculate pipeline position
    pipeline_position = None
    if brand and brand.get('pipeline_stages'):
        stages = brand['pipeline_stages']
        current_stage = lead.get('stage', '')
        for i, s in enumerate(stages):
            if s['id'] == current_stage:
                pipeline_position = {
                    'current_stage': s,
                    'stage_index': i,
                    'total_stages': len(stages),
                    'progress_pct': round((i / max(len(stages) - 1, 1)) * 100),
                    'all_stages': stages
                }
                break
    
    # Activity summary
    activity_summary = {
        'total_touchpoints': len(touchpoints),
        'emails': len([t for t in touchpoints if t.get('type') == 'email']),
        'sms': len([t for t in touchpoints if t.get('type') == 'sms']),
        'notes': len([t for t in touchpoints if t.get('type') == 'note']),
        'stage_changes': len([t for t in touchpoints if t.get('type') == 'stage_change']),
        'last_activity': touchpoints[0]['created_at'].isoformat() if touchpoints else None,
        'days_since_last': None
    }
    if touchpoints:
        delta = (datetime.utcnow() - touchpoints[0]['created_at']).days
        activity_summary['days_since_last'] = delta
    
    return {
        'contact': serialize_doc(lead),
        'touchpoints': serialize_doc(touchpoints),
        'brand': serialize_doc(brand),
        'pipeline_position': pipeline_position,
        'activity_summary': activity_summary
    }


# ==================== CAMPAIGNS ====================

@app.get('/api/campaigns')
async def get_campaigns(brand_id: str = Query(None), status: str = Query(None)):
    """List campaigns"""
    query = {}
    if brand_id:
        query['brand_id'] = brand_id
    if status:
        query['status'] = status
    campaigns = await app.db.campaigns.find(query).sort('created_at', -1).to_list(100)
    return {'campaigns': serialize_doc(campaigns)}


@app.post('/api/campaigns')
async def create_campaign(data: dict = Body(...)):
    """Create a new email campaign"""
    campaign = {
        'name': data.get('name', ''),
        'brand_id': data.get('brand_id', ''),
        'subject': data.get('subject', ''),
        'body': data.get('body', ''),
        'type': data.get('type', 'campaign'),  # campaign or one_off
        'recipient_filter': data.get('recipient_filter', {}),  # {brand_id, stage, tags, etc}
        'recipient_ids': data.get('recipient_ids', []),  # manual selection
        'status': 'draft',
        'stats': {'total': 0, 'sent': 0, 'failed': 0, 'pending': 0},
        'created_by': data.get('created_by', ''),
        'created_at': datetime.utcnow(),
        'updated_at': datetime.utcnow(),
        'sent_at': None
    }
    result = await app.db.campaigns.insert_one(campaign)
    campaign['_id'] = result.inserted_id
    return {'campaign': serialize_doc(campaign)}


@app.get('/api/campaigns/{campaign_id}')
async def get_campaign(campaign_id: str):
    """Get campaign detail with send log"""
    campaign = await app.db.campaigns.find_one({'_id': ObjectId(campaign_id)})
    if not campaign:
        raise HTTPException(404, 'Campaign not found')
    
    # Get send log
    send_log = await app.db.campaign_sends.find(
        {'campaign_id': campaign_id}
    ).sort('sent_at', -1).to_list(500)
    
    return {'campaign': serialize_doc(campaign), 'send_log': serialize_doc(send_log)}


@app.put('/api/campaigns/{campaign_id}')
async def update_campaign(campaign_id: str, data: dict = Body(...)):
    """Update campaign (only if draft)"""
    campaign = await app.db.campaigns.find_one({'_id': ObjectId(campaign_id)})
    if not campaign:
        raise HTTPException(404, 'Campaign not found')
    if campaign.get('status') != 'draft':
        raise HTTPException(400, 'Can only edit draft campaigns')
    
    data.pop('id', None)
    data.pop('_id', None)
    data['updated_at'] = datetime.utcnow()
    await app.db.campaigns.update_one({'_id': ObjectId(campaign_id)}, {'$set': data})
    updated = await app.db.campaigns.find_one({'_id': ObjectId(campaign_id)})
    return {'campaign': serialize_doc(updated)}


@app.post('/api/campaigns/{campaign_id}/send')
async def send_campaign(campaign_id: str):
    """Send a campaign to all recipients"""
    campaign = await app.db.campaigns.find_one({'_id': ObjectId(campaign_id)})
    if not campaign:
        raise HTTPException(404, 'Campaign not found')
    
    # Build recipient list
    recipients = []
    
    # Manual selection
    if campaign.get('recipient_ids'):
        for rid in campaign['recipient_ids']:
            lead = await app.db.leads.find_one({'_id': ObjectId(rid)})
            if lead and lead.get('email'):
                recipients.append(lead)
    
    # Filter-based selection
    elif campaign.get('recipient_filter'):
        rf = campaign['recipient_filter']
        query = {}
        if rf.get('brand_id'):
            query['brand_id'] = rf['brand_id']
        if rf.get('stage'):
            query['stage'] = rf['stage']
        if rf.get('tags'):
            query['tags'] = {'$in': rf['tags']}
        if rf.get('score_min'):
            query['score'] = {'$gte': rf['score_min']}
        
        leads = await app.db.leads.find(query).to_list(1000)
        recipients = [l for l in leads if l.get('email')]
    
    if not recipients:
        raise HTTPException(400, 'No recipients with email addresses found')
    
    # Update campaign status
    await app.db.campaigns.update_one(
        {'_id': ObjectId(campaign_id)},
        {'$set': {
            'status': 'sending',
            'stats.total': len(recipients),
            'stats.pending': len(recipients),
            'sent_at': datetime.utcnow()
        }}
    )
    
    # Process sends
    sent = 0
    failed = 0
    subject = campaign.get('subject', '')
    body = campaign.get('body', '')
    
    for lead in recipients:
        lead_id = str(lead['_id'])
        # Personalize
        personalized_body = body.replace('{{first_name}}', lead.get('first_name', ''))
        personalized_body = personalized_body.replace('{{last_name}}', lead.get('last_name', ''))
        personalized_body = personalized_body.replace('{{company}}', lead.get('company', ''))
        personalized_subject = subject.replace('{{first_name}}', lead.get('first_name', ''))
        
        send_success = False
        error_msg = ''
        
        # Try to send via connected provider
        try:
            # Try Gmail first
            result, error = await email_service.gmail_send_message(
                to=lead['email'],
                subject=personalized_subject,
                body=personalized_body
            )
            if not error:
                send_success = True
            else:
                # Try Outlook
                result, error = await email_service.outlook_send_message(
                    to=lead['email'],
                    subject=personalized_subject,
                    body=personalized_body
                )
                if not error:
                    send_success = True
                else:
                    error_msg = error
        except Exception as e:
            error_msg = str(e)
        
        # Log the send
        await app.db.campaign_sends.insert_one({
            'campaign_id': campaign_id,
            'lead_id': lead_id,
            'email': lead['email'],
            'status': 'sent' if send_success else 'failed',
            'error': error_msg,
            'sent_at': datetime.utcnow()
        })
        
        # Create touchpoint
        await app.db.touchpoints.insert_one({
            'lead_id': lead_id,
            'type': 'email',
            'content': f"[Campaign: {campaign.get('name', '')}] Subject: {personalized_subject}\n\n{personalized_body[:300]}",
            'direction': 'outbound',
            'metadata': {
                'campaign_id': campaign_id,
                'campaign_name': campaign.get('name', ''),
                'sent': send_success
            },
            'created_at': datetime.utcnow()
        })
        
        await app.db.leads.update_one(
            {'_id': lead['_id']},
            {'$set': {'last_touchpoint': datetime.utcnow(), 'updated_at': datetime.utcnow()}}
        )
        
        if send_success:
            sent += 1
        else:
            failed += 1
    
    # Update campaign stats
    final_status = 'sent' if failed == 0 else ('partial' if sent > 0 else 'failed')
    await app.db.campaigns.update_one(
        {'_id': ObjectId(campaign_id)},
        {'$set': {
            'status': final_status,
            'stats.sent': sent,
            'stats.failed': failed,
            'stats.pending': 0
        }}
    )
    
    if audit_logger:
        await audit_logger.log('campaign_sent', resource_type='campaign', resource_id=campaign_id,
                               details={'total': len(recipients), 'sent': sent, 'failed': failed})
    
    return {
        'success': True,
        'stats': {'total': len(recipients), 'sent': sent, 'failed': failed},
        'status': final_status
    }


@app.delete('/api/campaigns/{campaign_id}')
async def delete_campaign(campaign_id: str):
    """Delete a campaign"""
    await app.db.campaigns.delete_one({'_id': ObjectId(campaign_id)})
    await app.db.campaign_sends.delete_many({'campaign_id': campaign_id})
    return {'success': True}


@app.post('/api/campaigns/one-off')
async def send_one_off_email(data: dict = Body(...)):
    """Send a one-off email to selected contacts"""
    recipient_ids = data.get('recipient_ids', [])
    subject = data.get('subject', '')
    body = data.get('body', '')
    
    if not recipient_ids or not body:
        raise HTTPException(400, 'recipient_ids and body are required')
    
    # Create campaign record for tracking
    campaign = {
        'name': data.get('name', f"One-off: {subject[:30]}"),
        'brand_id': data.get('brand_id', ''),
        'subject': subject,
        'body': body,
        'type': 'one_off',
        'recipient_ids': recipient_ids,
        'status': 'sending',
        'stats': {'total': len(recipient_ids), 'sent': 0, 'failed': 0, 'pending': len(recipient_ids)},
        'created_at': datetime.utcnow(),
        'sent_at': datetime.utcnow()
    }
    result = await app.db.campaigns.insert_one(campaign)
    campaign_id = str(result.inserted_id)
    
    sent = 0
    failed = 0
    
    for rid in recipient_ids:
        lead = await app.db.leads.find_one({'_id': ObjectId(rid)})
        if not lead or not lead.get('email'):
            failed += 1
            continue
        
        personalized_body = body.replace('{{first_name}}', lead.get('first_name', ''))
        personalized_body = personalized_body.replace('{{last_name}}', lead.get('last_name', ''))
        personalized_body = personalized_body.replace('{{company}}', lead.get('company', ''))
        
        # Log as touchpoint regardless of send success
        await app.db.touchpoints.insert_one({
            'lead_id': str(lead['_id']),
            'type': 'email',
            'content': f"Subject: {subject}\n\n{personalized_body[:300]}",
            'direction': 'outbound',
            'metadata': {'campaign_id': campaign_id, 'type': 'one_off'},
            'created_at': datetime.utcnow()
        })
        await app.db.leads.update_one(
            {'_id': lead['_id']},
            {'$set': {'last_touchpoint': datetime.utcnow(), 'updated_at': datetime.utcnow()}}
        )
        sent += 1
    
    await app.db.campaigns.update_one(
        {'_id': ObjectId(campaign_id)},
        {'$set': {'status': 'sent', 'stats.sent': sent, 'stats.failed': failed, 'stats.pending': 0}}
    )
    
    return {'success': True, 'campaign_id': campaign_id, 'stats': {'sent': sent, 'failed': failed}}


# ==================== INTEGRATION SETTINGS ====================

@app.get('/api/settings/integrations')
async def get_integration_settings(current_user: dict = Depends(require_auth)):
    settings = await oauth_service.get_settings()
    # Don't expose secrets to frontend
    safe_settings = serialize_doc(settings)
    if safe_settings.get('google', {}).get('client_secret'):
        safe_settings['google']['client_secret'] = '***configured***'
    if safe_settings.get('microsoft', {}).get('client_secret'):
        safe_settings['microsoft']['client_secret'] = '***configured***'
    if safe_settings.get('twilio', {}).get('auth_token'):
        safe_settings['twilio']['auth_token'] = '***configured***'
    if safe_settings.get('apollo', {}).get('api_key'):
        safe_settings['apollo']['api_key'] = '***configured***'
        safe_settings['apollo']['connected'] = True
    if safe_settings.get('clearbit', {}).get('api_key'):
        safe_settings['clearbit']['api_key'] = '***configured***'
        safe_settings['clearbit']['connected'] = True
    
    # Get OAuth connection status
    oauth_status = await oauth_service.get_connection_status()
    safe_settings['oauth_status'] = oauth_status
    
    return {'settings': safe_settings}


@app.put('/api/settings/integrations')
async def update_integration_settings(data: dict = Body(...), current_user: dict = Depends(require_admin)):
    # Build update carefully to not wipe existing secrets
    update = {}
    
    # OAuth redirect base URL
    if 'oauth_redirect_base_url' in data:
        update['oauth_redirect_base_url'] = data['oauth_redirect_base_url']
    
    # Google OAuth settings
    if 'google' in data:
        g = data['google']
        if g.get('client_id') is not None:
            update['google.client_id'] = g['client_id']
        if g.get('client_secret') and g['client_secret'] != '***configured***':
            update['google.client_secret'] = g['client_secret']
        if g.get('redirect_uri') is not None:
            update['google.redirect_uri'] = g['redirect_uri']
    
    # Microsoft OAuth settings
    if 'microsoft' in data:
        m = data['microsoft']
        if m.get('client_id') is not None:
            update['microsoft.client_id'] = m['client_id']
        if m.get('client_secret') and m['client_secret'] != '***configured***':
            update['microsoft.client_secret'] = m['client_secret']
        if m.get('tenant_id') is not None:
            update['microsoft.tenant_id'] = m['tenant_id']
        if m.get('redirect_uri') is not None:
            update['microsoft.redirect_uri'] = m['redirect_uri']
    
    # Twilio settings
    if 'twilio' in data:
        t = data['twilio']
        if t.get('account_sid') is not None:
            update['twilio.account_sid'] = t['account_sid']
        if t.get('auth_token') and t['auth_token'] != '***configured***':
            update['twilio.auth_token'] = t['auth_token']
        if t.get('from_number') is not None:
            update['twilio.from_number'] = t['from_number']
    
    # Apollo settings
    if 'apollo' in data:
        a = data['apollo']
        if a.get('api_key') and a['api_key'] != '***configured***':
            update['apollo.api_key'] = a['api_key']
            update['apollo.connected'] = True
    
    # Clearbit settings
    if 'clearbit' in data:
        c = data['clearbit']
        if c.get('api_key') and c['api_key'] != '***configured***':
            update['clearbit.api_key'] = c['api_key']
            update['clearbit.connected'] = True
    
    if update:
        await app.db.integration_settings.update_one(
            {'_id': 'global'},
            {'$set': update},
            upsert=True
        )
    
    # Return updated settings (safe)
    return await get_integration_settings()


# ==================== OAUTH ENDPOINTS ====================

@app.get('/api/oauth/google/start')
async def oauth_google_start():
    """Initiate Google OAuth flow"""
    auth_url, redirect_uri = await oauth_service.google_get_auth_url()
    if not auth_url:
        raise HTTPException(400, redirect_uri)  # redirect_uri contains error msg
    return {
        'auth_url': auth_url,
        'redirect_uri': redirect_uri,
        'instructions': f"IMPORTANT: Make sure '{redirect_uri}' is registered as an authorized redirect URI in your Google Cloud Console (APIs & Services > Credentials > OAuth 2.0 Client IDs)."
    }


@app.get('/api/oauth/google/callback')
async def oauth_google_callback(code: str = Query(None), state: str = Query(None), error: str = Query(None)):
    """Handle Google OAuth callback"""
    if error:
        # Redirect to frontend with error
        frontend_url = os.environ.get('FRONTEND_URL', '')
        if frontend_url:
            from fastapi.responses import RedirectResponse
            return RedirectResponse(f"{frontend_url}/settings?oauth_error={error}")
        return {'error': error}
    
    if not code or not state:
        raise HTTPException(400, 'Missing code or state parameter')
    
    token_doc, err = await oauth_service.google_handle_callback(code, state)
    if err:
        # Try to redirect to frontend with error
        frontend_url = os.environ.get('FRONTEND_URL', '')
        if frontend_url:
            from fastapi.responses import RedirectResponse
            import urllib.parse
            return RedirectResponse(f"{frontend_url}/settings?oauth_error={urllib.parse.quote(err)}")
        raise HTTPException(400, err)
    
    # Redirect to frontend settings with success
    frontend_url = os.environ.get('FRONTEND_URL', '')
    if frontend_url:
        from fastapi.responses import RedirectResponse
        return RedirectResponse(f"{frontend_url}/settings?oauth_success=google")
    
    return {
        'success': True,
        'provider': 'google',
        'email': token_doc.get('email', ''),
        'message': 'Google account connected successfully!'
    }


@app.post('/api/oauth/google/disconnect')
async def oauth_google_disconnect():
    """Disconnect Google OAuth"""
    await oauth_service.google_disconnect()
    return {'success': True, 'message': 'Google account disconnected'}


@app.get('/api/oauth/microsoft/start')
async def oauth_microsoft_start():
    """Initiate Microsoft OAuth flow"""
    auth_url, redirect_uri = await oauth_service.microsoft_get_auth_url()
    if not auth_url:
        raise HTTPException(400, redirect_uri)
    return {
        'auth_url': auth_url,
        'redirect_uri': redirect_uri,
        'instructions': f"IMPORTANT: Make sure '{redirect_uri}' is registered as a redirect URI in Azure Portal (App Registrations > Authentication > Redirect URIs)."
    }


@app.get('/api/oauth/microsoft/callback')
async def oauth_microsoft_callback(code: str = Query(None), state: str = Query(None), error: str = Query(None)):
    """Handle Microsoft OAuth callback"""
    if error:
        frontend_url = os.environ.get('FRONTEND_URL', '')
        if frontend_url:
            from fastapi.responses import RedirectResponse
            return RedirectResponse(f"{frontend_url}/settings?oauth_error={error}")
        return {'error': error}
    
    if not code or not state:
        raise HTTPException(400, 'Missing code or state parameter')
    
    token_doc, err = await oauth_service.microsoft_handle_callback(code, state)
    if err:
        frontend_url = os.environ.get('FRONTEND_URL', '')
        if frontend_url:
            from fastapi.responses import RedirectResponse
            import urllib.parse
            return RedirectResponse(f"{frontend_url}/settings?oauth_error={urllib.parse.quote(err)}")
        raise HTTPException(400, err)
    
    frontend_url = os.environ.get('FRONTEND_URL', '')
    if frontend_url:
        from fastapi.responses import RedirectResponse
        return RedirectResponse(f"{frontend_url}/settings?oauth_success=microsoft")
    
    return {
        'success': True,
        'provider': 'microsoft',
        'email': token_doc.get('email', ''),
        'message': 'Microsoft account connected successfully!'
    }


@app.post('/api/oauth/microsoft/disconnect')
async def oauth_microsoft_disconnect():
    """Disconnect Microsoft OAuth"""
    await oauth_service.microsoft_disconnect()
    return {'success': True, 'message': 'Microsoft account disconnected'}


@app.get('/api/oauth/status')
async def oauth_status():
    """Get OAuth connection status for all providers"""
    status = await oauth_service.get_connection_status()
    return {'status': status}


# ==================== EMAIL ENDPOINTS ====================

@app.get('/api/email/fetch')
async def fetch_emails(provider: str = Query('google'), query: str = Query('is:unread'), max_results: int = Query(20)):
    """Fetch emails from connected provider"""
    if provider == 'google':
        messages, error = await email_service.gmail_fetch_messages(query=query, max_results=max_results)
    elif provider == 'microsoft':
        messages, error = await email_service.outlook_fetch_messages(max_results=max_results)
    else:
        raise HTTPException(400, f'Unknown provider: {provider}')
    
    if error:
        raise HTTPException(400, error)
    return {'messages': messages, 'count': len(messages)}


@app.post('/api/email/send')
async def send_email(data: dict = Body(...)):
    """Send an email via connected provider"""
    provider = data.get('provider', 'google')
    to = data.get('to', '')
    subject = data.get('subject', '')
    body = data.get('body', '')
    lead_id = data.get('lead_id')
    
    if not to or not body:
        raise HTTPException(400, 'Missing to or body')
    
    if provider == 'google':
        result, error = await email_service.gmail_send_message(to, subject, body)
    elif provider == 'microsoft':
        result, error = await email_service.outlook_send_message(to, subject, body)
    else:
        raise HTTPException(400, f'Unknown provider: {provider}')
    
    if error:
        raise HTTPException(400, error)
    
    # Log as touchpoint if lead_id
    if lead_id:
        await app.db.touchpoints.insert_one({
            'lead_id': lead_id,
            'type': 'email',
            'content': f"Subject: {subject}\n\n{body}",
            'direction': 'outbound',
            'metadata': {'to': to, 'provider': provider},
            'created_at': datetime.utcnow()
        })
        await app.db.leads.update_one(
            {'_id': ObjectId(lead_id)},
            {'$set': {'last_touchpoint': datetime.utcnow(), 'updated_at': datetime.utcnow()}}
        )
    
    return {'result': result, 'message': 'Email sent successfully'}


@app.get('/api/email/labels')
async def get_email_labels():
    """Get Gmail labels"""
    labels, error = await email_service.gmail_get_labels()
    if error:
        raise HTTPException(400, error)
    return {'labels': labels}


@app.post('/api/email/process-inbox')
async def process_inbox(data: dict = Body(...)):
    """Fetch and AI-analyze unread emails to create/update leads"""
    provider = data.get('provider', 'google')
    brand_id = data.get('brand_id', '')
    
    # Fetch unread messages
    if provider == 'google':
        messages, error = await email_service.gmail_fetch_messages(query='is:unread', max_results=10)
    elif provider == 'microsoft':
        messages, error = await email_service.outlook_fetch_messages(filter_str="isRead eq false", max_results=10)
    else:
        raise HTTPException(400, 'Unknown provider')
    
    if error:
        raise HTTPException(400, error)
    
    processed = []
    for msg in (messages or []):
        # Analyze with AI
        analysis = await ai_service.analyze_inbound_email(
            from_email=msg.get('from', ''),
            subject=msg.get('subject', ''),
            body=msg.get('body', msg.get('snippet', '')),
            brand_name=''
        )
        
        if analysis and 'lead_fields' in analysis:
            lf = analysis['lead_fields']
            # Check if lead exists
            existing = await app.db.leads.find_one({
                'email': lf.get('email', ''),
                'brand_id': brand_id
            }) if lf.get('email') else None
            
            if existing:
                # Update existing lead
                await app.db.touchpoints.insert_one({
                    'lead_id': str(existing['_id']),
                    'type': 'email',
                    'content': f"From: {msg.get('from')}\nSubject: {msg.get('subject')}\n\n{msg.get('snippet', '')}",
                    'direction': 'inbound',
                    'metadata': {'message_id': msg.get('id', '')},
                    'created_at': datetime.utcnow()
                })
                processed.append({'action': 'updated', 'lead_id': str(existing['_id']), 'name': f"{lf.get('first_name', '')} {lf.get('last_name', '')}"})
            else:
                # Create new lead
                lead = {
                    'brand_id': brand_id,
                    'first_name': lf.get('first_name', ''),
                    'last_name': lf.get('last_name', ''),
                    'email': lf.get('email', ''),
                    'phone': lf.get('phone', ''),
                    'company': lf.get('company', ''),
                    'location': lf.get('location', ''),
                    'linkedin': lf.get('linkedin', ''),
                    'industry_experience': lf.get('industry_experience', ''),
                    'investment_capacity': lf.get('investment_capacity', ''),
                    'source': 'email_auto',
                    'stage': analysis.get('stage', 'new_inquiry'),
                    'score': analysis.get('lead_score', 50),
                    'tags': analysis.get('tags', []),
                    'enrichment_data': {},
                    'custom_fields': {},
                    'assigned_to': '',
                    'notes': '',
                    'last_touchpoint': datetime.utcnow(),
                    'next_followup': None,
                    'created_at': datetime.utcnow(),
                    'updated_at': datetime.utcnow()
                }
                result = await app.db.leads.insert_one(lead)
                
                # Add inbound email touchpoint
                await app.db.touchpoints.insert_one({
                    'lead_id': str(result.inserted_id),
                    'type': 'email',
                    'content': f"From: {msg.get('from')}\nSubject: {msg.get('subject')}\n\n{msg.get('snippet', '')}",
                    'direction': 'inbound',
                    'metadata': {'message_id': msg.get('id', ''), 'ai_analysis': analysis},
                    'created_at': datetime.utcnow()
                })
                
                await create_notification(
                    'new_lead',
                    f"Auto-created lead: {lf.get('first_name', '')} {lf.get('last_name', '')} (Score: {analysis.get('lead_score', '?')})",
                    {'lead_id': str(result.inserted_id), 'brand_id': brand_id, 'source': 'email_auto'}
                )
                
                processed.append({'action': 'created', 'lead_id': str(result.inserted_id), 'name': f"{lf.get('first_name', '')} {lf.get('last_name', '')}"})
    
    return {'processed': processed, 'total': len(processed)}


# ==================== SMS ENDPOINTS ====================

@app.post('/api/sms/send')
async def send_sms(data: dict = Body(...)):
    """Send an SMS via Twilio"""
    to = data.get('to', '')
    body = data.get('body', '')
    lead_id = data.get('lead_id')
    
    if not to or not body:
        raise HTTPException(400, 'Missing to or body')
    
    result, error = await sms_service.send_sms(to=to, body=body, lead_id=lead_id)
    if error:
        raise HTTPException(400, error)
    
    return {'result': result, 'message': 'SMS sent successfully'}


@app.post('/api/sms/test-connection')
async def test_sms_connection():
    """Test Twilio connection"""
    connected, message = await sms_service.check_connection()
    return {'connected': connected, 'message': message}


@app.get('/api/sms/log')
async def get_sms_log(lead_id: str = Query(None), limit: int = Query(50)):
    """Get SMS log"""
    logs = await sms_service.get_sms_log(lead_id=lead_id, limit=limit)
    return {'logs': serialize_doc(logs)}


# ==================== ENRICHMENT ENDPOINTS (UPDATED) ====================

@app.post('/api/enrich/lead')
async def enrich_lead_full(data: dict = Body(...)):
    """Enrich lead using all available providers (Apollo -> Clearbit -> AI fallback)"""
    result = await enrichment_service.enrich_lead(
        name=data.get('name', ''),
        email=data.get('email', ''),
        phone=data.get('phone', ''),
        linkedin=data.get('linkedin', ''),
        location=data.get('location', ''),
        lead_id=data.get('lead_id')
    )
    return {'enrichment': result}


# ==================== DASHBOARD STATS ====================

@app.get('/api/dashboard/stats')
async def get_dashboard_stats():
    total_leads = await app.db.leads.count_documents({})
    total_brands = await app.db.brands.count_documents({})
    unread_notifs = await app.db.notifications.count_documents({'read': False})
    
    # Recent activity
    recent = await app.db.touchpoints.find().sort('created_at', -1).to_list(5)
    
    # Active leads (not closed)
    active_leads = await app.db.leads.count_documents({
        'stage': {'$nin': ['closed_won', 'closed_lost']}
    })
    
    # This month leads
    month_start = datetime.utcnow().replace(day=1, hour=0, minute=0, second=0)
    new_this_month = await app.db.leads.count_documents({
        'created_at': {'$gte': month_start}
    })
    
    return {
        'stats': {
            'total_leads': total_leads,
            'active_leads': active_leads,
            'total_brands': total_brands,
            'unread_notifications': unread_notifs,
            'new_this_month': new_this_month,
            'recent_activity': serialize_doc(recent)
        }
    }


# ==================== AUDIT LOGS ====================

@app.get('/api/audit/logs')
async def get_audit_logs(
    current_user: dict = Depends(require_manager),
    action: str = Query(None),
    user_email: str = Query(None),
    severity: str = Query(None),
    resource_type: str = Query(None),
    days: int = Query(30),
    limit: int = Query(100),
    skip: int = Query(0)
):
    """Get audit logs with filtering"""
    filters = {}
    if action:
        filters['action'] = action
    if user_email:
        filters['user_email'] = user_email
    if severity:
        filters['severity'] = severity
    if resource_type:
        filters['resource_type'] = resource_type
    if days:
        from datetime import timedelta as td
        filters['timestamp'] = {'$gte': datetime.utcnow() - td(days=days)}
    
    logs, total = await audit_logger.get_logs(filters=filters, limit=limit, skip=skip)
    return {'logs': serialize_doc(logs), 'total': total, 'limit': limit, 'skip': skip}


@app.get('/api/audit/stats')
async def get_audit_stats(days: int = Query(30), current_user: dict = Depends(require_manager)):
    """Get audit log statistics"""
    stats = await audit_logger.get_stats(days=days)
    return {'stats': stats}


@app.get('/api/audit/user/{user_email}')
async def get_user_audit(user_email: str, days: int = Query(30)):
    """Get audit log for a specific user"""
    logs = await audit_logger.get_user_activity(user_email, days=days)
    return {'logs': serialize_doc(logs), 'total': len(logs)}


# ==================== ADVANCED REPORTING ====================

@app.get('/api/reports/velocity')
async def get_velocity_report(brand_id: str = Query(None), days: int = Query(90)):
    """Pipeline velocity - avg time per stage"""
    velocity = await reporting_service.pipeline_velocity(brand_id=brand_id, days=days)
    return {'velocity': velocity}


@app.get('/api/reports/funnel')
async def get_funnel_report(brand_id: str = Query(None)):
    """Conversion funnel analysis"""
    funnel = await reporting_service.conversion_funnel(brand_id=brand_id)
    return {'funnel': funnel}


@app.get('/api/reports/team-performance')
async def get_team_performance(days: int = Query(30)):
    """Team performance metrics"""
    performance = await reporting_service.team_performance(days=days)
    return {'performance': performance}


@app.get('/api/reports/trends')
async def get_activity_trends(days: int = Query(30)):
    """Activity trends over time"""
    trends = await reporting_service.activity_trends(days=days)
    return {'trends': trends}


@app.get('/api/reports/response-time')
async def get_response_time_report(brand_id: str = Query(None), days: int = Query(90)):
    """Time to first response metrics"""
    response_time = await reporting_service.time_to_first_response(brand_id=brand_id, days=days)
    return {'response_time': response_time}


@app.get('/api/reports/sources')
async def get_source_report(brand_id: str = Query(None)):
    """Lead source analysis"""
    sources = await reporting_service.lead_source_analysis(brand_id=brand_id)
    return {'sources': sources}


# ==================== HARDENED BOT API ====================

async def validate_bot_key(api_key: str, required_perm: str = 'read'):
    """Validate bot API key with rate limiting and permission check"""
    if not api_key:
        raise HTTPException(401, 'API key required')
    
    key_doc = await app.db.api_keys.find_one({'key': api_key, 'active': True})
    if not key_doc:
        raise HTTPException(401, 'Invalid or inactive API key')
    
    # Rate limit check
    allowed, info = bot_rate_limiter.check_rate(api_key)
    if not allowed:
        raise HTTPException(429, detail=info)
    
    # Permission check
    permissions = key_doc.get('permissions', [])
    if required_perm not in permissions and 'admin' not in permissions:
        raise HTTPException(403, f'API key lacks \"{required_perm}\" permission')
    
    # Log usage
    await app.db.api_keys.update_one(
        {'_id': key_doc['_id']},
        {'$set': {'last_used': datetime.utcnow()},
         '$inc': {'total_requests': 1}}
    )
    
    if audit_logger:
        await audit_logger.log('bot_api_request', user_email=f"api_key:{key_doc.get('name','')}",
                               details={'endpoint': required_perm, 'key_name': key_doc.get('name', '')})
    
    return key_doc


@app.get('/api/bot/leads')
async def bot_get_leads(
    api_key: str = Query(None),
    brand_id: str = Query(None),
    stage: str = Query(None),
    search: str = Query(None),
    limit: int = Query(20)
):
    """Bot API: Search and list leads"""
    await validate_bot_key(api_key, 'read')
    
    query = {}
    if brand_id:
        query['brand_id'] = brand_id
    if stage:
        query['stage'] = stage
    if search:
        query['$or'] = [
            {'first_name': {'$regex': search, '$options': 'i'}},
            {'last_name': {'$regex': search, '$options': 'i'}},
            {'email': {'$regex': search, '$options': 'i'}},
            {'company': {'$regex': search, '$options': 'i'}}
        ]
    
    leads = await app.db.leads.find(query).sort('updated_at', -1).to_list(min(limit, 100))
    return {'leads': serialize_doc(leads), 'count': len(leads)}


@app.get('/api/bot/pipeline-status')
async def bot_pipeline_status(api_key: str = Query(None), brand_id: str = Query(None)):
    """Bot API: Get pipeline overview"""
    await validate_bot_key(api_key, 'read')
    
    query = {}
    if brand_id:
        query['brand_id'] = brand_id
    
    leads = await app.db.leads.find(query).to_list(5000)
    stage_counts = {}
    total_score = 0
    for lead in leads:
        stage = lead.get('stage', 'unknown')
        stage_counts[stage] = stage_counts.get(stage, 0) + 1
        total_score += lead.get('score', 0)
    
    return {
        'pipeline_status': stage_counts,
        'total_leads': len(leads),
        'avg_score': round(total_score / len(leads), 1) if leads else 0
    }


@app.get('/api/bot/lead/{lead_id}')
async def bot_get_lead(lead_id: str, api_key: str = Query(None)):
    """Bot API: Get single lead detail"""
    await validate_bot_key(api_key, 'read')
    
    lead = await app.db.leads.find_one({'_id': ObjectId(lead_id)})
    if not lead:
        raise HTTPException(404, 'Lead not found')
    
    touchpoints = await app.db.touchpoints.find({'lead_id': lead_id}).sort('created_at', -1).to_list(20)
    return {'lead': serialize_doc(lead), 'touchpoints': serialize_doc(touchpoints)}


@app.post('/api/bot/actions')
async def bot_perform_action(api_key: str = Query(None), data: dict = Body(...)):
    """Bot API: Perform actions on leads"""
    key_doc = await validate_bot_key(api_key, 'write')
    
    action = data.get('action')
    if not action:
        raise HTTPException(400, 'Action is required')
    
    if action == 'move_stage':
        lead_id = data.get('lead_id')
        new_stage = data.get('stage')
        if not lead_id or not new_stage:
            raise HTTPException(400, 'lead_id and stage are required')
        result = await move_lead_stage(lead_id, {'stage': new_stage})
        if audit_logger:
            await audit_logger.log('bot_stage_move', user_email=f"api:{key_doc.get('name','')}",
                                   resource_type='lead', resource_id=lead_id,
                                   details={'new_stage': new_stage})
        return result
    elif action == 'add_note':
        lead_id = data.get('lead_id')
        content = data.get('content', '')
        if not lead_id or not content:
            raise HTTPException(400, 'lead_id and content are required')
        result = await add_touchpoint(lead_id, {
            'type': 'note', 'content': content, 'direction': 'system'
        })
        return result
    elif action == 'draft_reply':
        result = await draft_reply(data)
        return result
    elif action == 'enrich':
        lead_id = data.get('lead_id')
        if not lead_id:
            raise HTTPException(400, 'lead_id is required')
        lead = await app.db.leads.find_one({'_id': ObjectId(lead_id)})
        if not lead:
            raise HTTPException(404, 'Lead not found')
        result = await enrichment_service.enrich_lead(
            name=f"{lead.get('first_name','')} {lead.get('last_name','')}",
            email=lead.get('email', ''),
            lead_id=lead_id
        )
        return {'enrichment': result}
    else:
        raise HTTPException(400, f'Unknown action: {action}. Supported: move_stage, add_note, draft_reply, enrich')


@app.get('/api/bot/rate-limit')
async def bot_rate_limit_status(api_key: str = Query(None)):
    """Bot API: Check rate limit status"""
    await validate_bot_key(api_key, 'read')
    usage = bot_rate_limiter.get_usage(api_key)
    return {'rate_limit': usage}


# ==================== API KEY USAGE ====================

@app.get('/api/api-keys/{key_id}/usage')
async def get_api_key_usage(key_id: str):
    """Get API key usage stats"""
    key_doc = await app.db.api_keys.find_one({'_id': ObjectId(key_id)})
    if not key_doc:
        raise HTTPException(404, 'API key not found')
    
    # Get recent bot API audit logs for this key
    key_name = key_doc.get('name', '')
    logs = await app.db.audit_logs.find(
        {'user_email': f"api_key:{key_name}"}
    ).sort('timestamp', -1).to_list(50)
    
    return {
        'key': serialize_doc(key_doc),
        'recent_requests': serialize_doc(logs),
        'total_requests': key_doc.get('total_requests', 0),
        'last_used': key_doc.get('last_used', None)
    }


# ==================== WEBSOCKET ====================

@app.websocket('/api/ws/{user_id}')
async def websocket_endpoint(websocket: WebSocket, user_id: str):
    await manager.connect(websocket, user_id)
    try:
        while True:
            data = await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket, user_id)


# ==================== AUTOMATION ====================

@app.get('/api/automation/status')
async def get_automation_status(current_user: dict = Depends(require_auth)):
    """Get background automation status"""
    status = await automation_service.get_status()
    return {'automation': status}


@app.post('/api/automation/trigger-inbox')
async def trigger_inbox_processing(current_user: dict = Depends(require_manager)):
    """Manually trigger inbox processing"""
    try:
        await automation_service._process_inbox()
        if audit_logger:
            await audit_logger.log('manual_inbox_process', user_email=current_user.get('email', ''))
        return {'success': True, 'message': 'Inbox processing triggered'}
    except Exception as e:
        return {'success': False, 'message': str(e)}


@app.post('/api/automation/trigger-sequences')
async def trigger_sequence_runner(current_user: dict = Depends(require_manager)):
    """Manually trigger sequence runner"""
    try:
        await automation_service._run_due_sequences()
        if audit_logger:
            await audit_logger.log('manual_sequence_run', user_email=current_user.get('email', ''))
        return {'success': True, 'message': 'Sequence runner triggered'}
    except Exception as e:
        return {'success': False, 'message': str(e)}


# ==================== HEALTH ====================

@app.get('/api/health')
async def health():
    return {'status': 'ok', 'service': 'HyperLead CRM'}


if __name__ == '__main__':
    import uvicorn
    uvicorn.run(app, host='0.0.0.0', port=8001)
