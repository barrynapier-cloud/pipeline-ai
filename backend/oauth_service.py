"""
OAuth Service - Google and Microsoft OAuth2 flows
Configurable redirect URIs for both providers
"""
import os
import json
import time
import secrets
from datetime import datetime, timedelta
from urllib.parse import urlencode, quote_plus
import httpx

# Google OAuth2 endpoints
GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth'
GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
GOOGLE_USERINFO_URL = 'https://www.googleapis.com/oauth2/v2/userinfo'
GOOGLE_REVOKE_URL = 'https://oauth2.googleapis.com/revoke'

# Microsoft OAuth2 endpoints  
MICROSOFT_AUTH_URL = 'https://login.microsoftonline.com/common/oauth2/v2.0/authorize'
MICROSOFT_TOKEN_URL = 'https://login.microsoftonline.com/common/oauth2/v2.0/token'
MICROSOFT_GRAPH_URL = 'https://graph.microsoft.com/v1.0'

# Default scopes
GOOGLE_SCOPES = [
    'https://www.googleapis.com/auth/gmail.readonly',
    'https://www.googleapis.com/auth/gmail.send',
    'https://www.googleapis.com/auth/gmail.labels',
    'https://www.googleapis.com/auth/gmail.modify',
    'openid',
    'email',
    'profile'
]

MICROSOFT_SCOPES = [
    'https://graph.microsoft.com/Mail.Read',
    'https://graph.microsoft.com/Mail.Send',
    'https://graph.microsoft.com/Mail.ReadWrite',
    'https://graph.microsoft.com/User.Read',
    'offline_access',
    'openid',
    'email',
    'profile'
]


class OAuthService:
    def __init__(self, db):
        self.db = db
    
    async def get_settings(self):
        """Get integration settings from DB"""
        settings = await self.db.integration_settings.find_one({'_id': 'global'})
        if not settings:
            settings = {
                '_id': 'global',
                'oauth_redirect_base_url': os.environ.get('OAUTH_REDIRECT_BASE_URL', ''),
                'google': {
                    'connected': False,
                    'client_id': '',
                    'client_secret': '',
                    'redirect_uri': '',
                    'scopes': GOOGLE_SCOPES
                },
                'microsoft': {
                    'connected': False,
                    'client_id': '',
                    'client_secret': '',
                    'tenant_id': 'common',
                    'redirect_uri': '',
                    'scopes': MICROSOFT_SCOPES
                },
                'twilio': {
                    'connected': False,
                    'account_sid': '',
                    'auth_token': '',
                    'from_number': ''
                },
                'apollo': {
                    'connected': False,
                    'api_key': ''
                },
                'clearbit': {
                    'connected': False,
                    'api_key': ''
                }
            }
            await self.db.integration_settings.insert_one(settings)
        return settings
    
    def _get_redirect_uri(self, settings, provider):
        """
        Build the redirect URI.
        Priority: provider-specific setting > base URL + path > env var + path > default
        """
        provider_settings = settings.get(provider, {})
        
        # 1. Check provider-specific redirect URI
        if provider_settings.get('redirect_uri'):
            return provider_settings['redirect_uri']
        
        # 2. Check base URL setting
        base_url = settings.get('oauth_redirect_base_url', '')
        if not base_url:
            base_url = os.environ.get('OAUTH_REDIRECT_BASE_URL', '')
        
        if base_url:
            base_url = base_url.rstrip('/')
            return f"{base_url}/api/oauth/{provider}/callback"
        
        # 3. Default fallback
        return f"http://localhost:49152/api/oauth/{provider}/callback"
    
    # ==================== GOOGLE OAUTH ====================
    
    async def google_get_auth_url(self):
        """Generate Google OAuth authorization URL"""
        settings = await self.get_settings()
        google = settings.get('google', {})
        
        client_id = google.get('client_id', '')
        if not client_id:
            return None, 'Google Client ID not configured. Go to Settings > Integrations to add it.'
        
        redirect_uri = self._get_redirect_uri(settings, 'google')
        state = secrets.token_urlsafe(32)
        
        # Store state for CSRF protection
        await self.db.oauth_states.insert_one({
            'state': state,
            'provider': 'google',
            'redirect_uri': redirect_uri,
            'created_at': datetime.utcnow(),
            'expires_at': datetime.utcnow() + timedelta(minutes=10)
        })
        
        params = {
            'client_id': client_id,
            'redirect_uri': redirect_uri,
            'response_type': 'code',
            'scope': ' '.join(google.get('scopes', GOOGLE_SCOPES)),
            'access_type': 'offline',
            'prompt': 'consent',
            'state': state
        }
        
        auth_url = f"{GOOGLE_AUTH_URL}?{urlencode(params)}"
        return auth_url, redirect_uri
    
    async def google_handle_callback(self, code: str, state: str):
        """Exchange authorization code for tokens"""
        # Verify state
        state_doc = await self.db.oauth_states.find_one({
            'state': state,
            'provider': 'google',
            'expires_at': {'$gt': datetime.utcnow()}
        })
        if not state_doc:
            return None, 'Invalid or expired state. Please try connecting again.'
        
        # Clean up state
        await self.db.oauth_states.delete_one({'_id': state_doc['_id']})
        
        settings = await self.get_settings()
        google = settings.get('google', {})
        redirect_uri = state_doc.get('redirect_uri', self._get_redirect_uri(settings, 'google'))
        
        # Exchange code for tokens
        async with httpx.AsyncClient() as client:
            try:
                response = await client.post(GOOGLE_TOKEN_URL, data={
                    'code': code,
                    'client_id': google.get('client_id', ''),
                    'client_secret': google.get('client_secret', ''),
                    'redirect_uri': redirect_uri,
                    'grant_type': 'authorization_code'
                })
                
                if response.status_code != 200:
                    error_data = response.json()
                    error_desc = error_data.get('error_description', error_data.get('error', 'Unknown error'))
                    return None, f"Token exchange failed: {error_desc}. Make sure redirect URI '{redirect_uri}' is registered in Google Cloud Console."
                
                token_data = response.json()
            except Exception as e:
                return None, f"Token exchange request failed: {str(e)}"
        
        # Get user info
        user_email = ''
        try:
            async with httpx.AsyncClient() as client:
                headers = {'Authorization': f"Bearer {token_data['access_token']}"}
                user_response = await client.get(GOOGLE_USERINFO_URL, headers=headers)
                if user_response.status_code == 200:
                    user_info = user_response.json()
                    user_email = user_info.get('email', '')
        except:
            pass
        
        # Store tokens
        token_doc = {
            'provider': 'google',
            'access_token': token_data.get('access_token', ''),
            'refresh_token': token_data.get('refresh_token', ''),
            'token_type': token_data.get('token_type', 'Bearer'),
            'expires_in': token_data.get('expires_in', 3600),
            'expires_at': datetime.utcnow() + timedelta(seconds=token_data.get('expires_in', 3600)),
            'scope': token_data.get('scope', ''),
            'email': user_email,
            'created_at': datetime.utcnow(),
            'updated_at': datetime.utcnow()
        }
        
        await self.db.oauth_tokens.update_one(
            {'provider': 'google'},
            {'$set': token_doc},
            upsert=True
        )
        
        # Update integration settings
        await self.db.integration_settings.update_one(
            {'_id': 'global'},
            {'$set': {
                'google.connected': True,
                'google.connected_email': user_email,
                'google.connected_at': datetime.utcnow()
            }}
        )
        
        return token_doc, None
    
    async def google_refresh_token(self):
        """Refresh Google access token"""
        token_doc = await self.db.oauth_tokens.find_one({'provider': 'google'})
        if not token_doc or not token_doc.get('refresh_token'):
            return None, 'No refresh token available. Reconnect Google.'
        
        settings = await self.get_settings()
        google = settings.get('google', {})
        
        async with httpx.AsyncClient() as client:
            response = await client.post(GOOGLE_TOKEN_URL, data={
                'client_id': google.get('client_id', ''),
                'client_secret': google.get('client_secret', ''),
                'refresh_token': token_doc['refresh_token'],
                'grant_type': 'refresh_token'
            })
            
            if response.status_code != 200:
                return None, 'Token refresh failed. Reconnect Google.'
            
            new_tokens = response.json()
        
        # Update stored tokens
        update = {
            'access_token': new_tokens['access_token'],
            'expires_in': new_tokens.get('expires_in', 3600),
            'expires_at': datetime.utcnow() + timedelta(seconds=new_tokens.get('expires_in', 3600)),
            'updated_at': datetime.utcnow()
        }
        if 'refresh_token' in new_tokens:
            update['refresh_token'] = new_tokens['refresh_token']
        
        await self.db.oauth_tokens.update_one(
            {'provider': 'google'},
            {'$set': update}
        )
        
        token_doc.update(update)
        return token_doc, None
    
    async def google_get_valid_token(self):
        """Get a valid Google access token, refreshing if needed"""
        token_doc = await self.db.oauth_tokens.find_one({'provider': 'google'})
        if not token_doc:
            return None, 'Google not connected'
        
        # Check if expired (with 5min buffer)
        if token_doc.get('expires_at') and token_doc['expires_at'] < datetime.utcnow() + timedelta(minutes=5):
            token_doc, error = await self.google_refresh_token()
            if error:
                return None, error
        
        return token_doc['access_token'], None
    
    async def google_disconnect(self):
        """Disconnect Google OAuth"""
        token_doc = await self.db.oauth_tokens.find_one({'provider': 'google'})
        
        # Revoke token if possible
        if token_doc and token_doc.get('access_token'):
            try:
                async with httpx.AsyncClient() as client:
                    await client.post(GOOGLE_REVOKE_URL, params={
                        'token': token_doc['access_token']
                    })
            except:
                pass
        
        await self.db.oauth_tokens.delete_many({'provider': 'google'})
        await self.db.integration_settings.update_one(
            {'_id': 'global'},
            {'$set': {
                'google.connected': False,
                'google.connected_email': '',
                'google.connected_at': None
            }}
        )
        return True
    
    # ==================== MICROSOFT OAUTH ====================
    
    async def microsoft_get_auth_url(self):
        """Generate Microsoft OAuth authorization URL"""
        settings = await self.get_settings()
        ms = settings.get('microsoft', {})
        
        client_id = ms.get('client_id', '')
        if not client_id:
            return None, 'Microsoft Client ID not configured. Go to Settings > Integrations to add it.'
        
        redirect_uri = self._get_redirect_uri(settings, 'microsoft')
        state = secrets.token_urlsafe(32)
        
        await self.db.oauth_states.insert_one({
            'state': state,
            'provider': 'microsoft',
            'redirect_uri': redirect_uri,
            'created_at': datetime.utcnow(),
            'expires_at': datetime.utcnow() + timedelta(minutes=10)
        })
        
        tenant = ms.get('tenant_id', 'common')
        auth_base = f"https://login.microsoftonline.com/{tenant}/oauth2/v2.0/authorize"
        
        params = {
            'client_id': client_id,
            'response_type': 'code',
            'redirect_uri': redirect_uri,
            'scope': ' '.join(ms.get('scopes', MICROSOFT_SCOPES)),
            'state': state,
            'prompt': 'consent'
        }
        
        auth_url = f"{auth_base}?{urlencode(params)}"
        return auth_url, redirect_uri
    
    async def microsoft_handle_callback(self, code: str, state: str):
        """Exchange Microsoft authorization code for tokens"""
        state_doc = await self.db.oauth_states.find_one({
            'state': state,
            'provider': 'microsoft',
            'expires_at': {'$gt': datetime.utcnow()}
        })
        if not state_doc:
            return None, 'Invalid or expired state. Please try connecting again.'
        
        await self.db.oauth_states.delete_one({'_id': state_doc['_id']})
        
        settings = await self.get_settings()
        ms = settings.get('microsoft', {})
        redirect_uri = state_doc.get('redirect_uri', self._get_redirect_uri(settings, 'microsoft'))
        tenant = ms.get('tenant_id', 'common')
        token_url = f"https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token"
        
        async with httpx.AsyncClient() as client:
            try:
                response = await client.post(token_url, data={
                    'code': code,
                    'client_id': ms.get('client_id', ''),
                    'client_secret': ms.get('client_secret', ''),
                    'redirect_uri': redirect_uri,
                    'grant_type': 'authorization_code'
                })
                
                if response.status_code != 200:
                    error_data = response.json()
                    error_desc = error_data.get('error_description', error_data.get('error', 'Unknown error'))
                    return None, f"Token exchange failed: {error_desc}. Make sure redirect URI '{redirect_uri}' is registered in Azure Portal."
                
                token_data = response.json()
            except Exception as e:
                return None, f"Token exchange request failed: {str(e)}"
        
        # Get user info from Graph
        user_email = ''
        try:
            async with httpx.AsyncClient() as client:
                headers = {'Authorization': f"Bearer {token_data['access_token']}"}
                user_response = await client.get(f"{MICROSOFT_GRAPH_URL}/me", headers=headers)
                if user_response.status_code == 200:
                    user_info = user_response.json()
                    user_email = user_info.get('mail', user_info.get('userPrincipalName', ''))
        except:
            pass
        
        token_doc = {
            'provider': 'microsoft',
            'access_token': token_data.get('access_token', ''),
            'refresh_token': token_data.get('refresh_token', ''),
            'token_type': token_data.get('token_type', 'Bearer'),
            'expires_in': token_data.get('expires_in', 3600),
            'expires_at': datetime.utcnow() + timedelta(seconds=token_data.get('expires_in', 3600)),
            'scope': token_data.get('scope', ''),
            'email': user_email,
            'created_at': datetime.utcnow(),
            'updated_at': datetime.utcnow()
        }
        
        await self.db.oauth_tokens.update_one(
            {'provider': 'microsoft'},
            {'$set': token_doc},
            upsert=True
        )
        
        await self.db.integration_settings.update_one(
            {'_id': 'global'},
            {'$set': {
                'microsoft.connected': True,
                'microsoft.connected_email': user_email,
                'microsoft.connected_at': datetime.utcnow()
            }}
        )
        
        return token_doc, None
    
    async def microsoft_refresh_token(self):
        """Refresh Microsoft access token"""
        token_doc = await self.db.oauth_tokens.find_one({'provider': 'microsoft'})
        if not token_doc or not token_doc.get('refresh_token'):
            return None, 'No refresh token. Reconnect Microsoft.'
        
        settings = await self.get_settings()
        ms = settings.get('microsoft', {})
        tenant = ms.get('tenant_id', 'common')
        token_url = f"https://login.microsoftonline.com/{tenant}/oauth2/v2.0/token"
        
        async with httpx.AsyncClient() as client:
            response = await client.post(token_url, data={
                'client_id': ms.get('client_id', ''),
                'client_secret': ms.get('client_secret', ''),
                'refresh_token': token_doc['refresh_token'],
                'grant_type': 'refresh_token'
            })
            
            if response.status_code != 200:
                return None, 'Token refresh failed. Reconnect Microsoft.'
            
            new_tokens = response.json()
        
        update = {
            'access_token': new_tokens['access_token'],
            'expires_in': new_tokens.get('expires_in', 3600),
            'expires_at': datetime.utcnow() + timedelta(seconds=new_tokens.get('expires_in', 3600)),
            'updated_at': datetime.utcnow()
        }
        if 'refresh_token' in new_tokens:
            update['refresh_token'] = new_tokens['refresh_token']
        
        await self.db.oauth_tokens.update_one(
            {'provider': 'microsoft'},
            {'$set': update}
        )
        
        token_doc.update(update)
        return token_doc, None
    
    async def microsoft_get_valid_token(self):
        """Get a valid Microsoft access token"""
        token_doc = await self.db.oauth_tokens.find_one({'provider': 'microsoft'})
        if not token_doc:
            return None, 'Microsoft not connected'
        
        if token_doc.get('expires_at') and token_doc['expires_at'] < datetime.utcnow() + timedelta(minutes=5):
            token_doc, error = await self.microsoft_refresh_token()
            if error:
                return None, error
        
        return token_doc['access_token'], None
    
    async def microsoft_disconnect(self):
        """Disconnect Microsoft OAuth"""
        await self.db.oauth_tokens.delete_many({'provider': 'microsoft'})
        await self.db.integration_settings.update_one(
            {'_id': 'global'},
            {'$set': {
                'microsoft.connected': False,
                'microsoft.connected_email': '',
                'microsoft.connected_at': None
            }}
        )
        return True
    
    # ==================== TOKEN STATUS ====================
    
    async def get_connection_status(self):
        """Get connection status for all OAuth providers"""
        settings = await self.get_settings()
        google_token = await self.db.oauth_tokens.find_one({'provider': 'google'})
        ms_token = await self.db.oauth_tokens.find_one({'provider': 'microsoft'})
        
        return {
            'google': {
                'connected': bool(google_token),
                'email': google_token.get('email', '') if google_token else '',
                'expires_at': google_token['expires_at'].isoformat() if google_token and google_token.get('expires_at') else None,
                'redirect_uri': self._get_redirect_uri(settings, 'google')
            },
            'microsoft': {
                'connected': bool(ms_token),
                'email': ms_token.get('email', '') if ms_token else '',
                'expires_at': ms_token['expires_at'].isoformat() if ms_token and ms_token.get('expires_at') else None,
                'redirect_uri': self._get_redirect_uri(settings, 'microsoft')
            }
        }
