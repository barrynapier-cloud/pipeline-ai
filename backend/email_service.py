"""
Email Service - Gmail and Outlook email operations
Fetch, send, and manage labels using OAuth tokens
"""
import base64
import email
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import datetime
import httpx

GMAIL_API_URL = 'https://gmail.googleapis.com/gmail/v1/users/me'
GRAPH_API_URL = 'https://graph.microsoft.com/v1.0/me'


class EmailService:
    def __init__(self, db, oauth_service):
        self.db = db
        self.oauth = oauth_service
    
    # ==================== GMAIL ====================
    
    async def gmail_fetch_messages(self, query='is:unread', max_results=20):
        """Fetch emails from Gmail"""
        token, error = await self.oauth.google_get_valid_token()
        if error:
            return None, error
        
        headers = {'Authorization': f'Bearer {token}'}
        
        async with httpx.AsyncClient() as client:
            # List messages
            params = {'q': query, 'maxResults': max_results}
            response = await client.get(f'{GMAIL_API_URL}/messages', headers=headers, params=params)
            
            if response.status_code != 200:
                return None, f'Gmail API error: {response.status_code} - {response.text}'
            
            data = response.json()
            messages = data.get('messages', [])
            
            # Fetch full message details
            full_messages = []
            for msg in messages[:max_results]:
                msg_response = await client.get(
                    f"{GMAIL_API_URL}/messages/{msg['id']}",
                    headers=headers,
                    params={'format': 'full'}
                )
                if msg_response.status_code == 200:
                    msg_data = msg_response.json()
                    parsed = self._parse_gmail_message(msg_data)
                    full_messages.append(parsed)
            
            return full_messages, None
    
    def _parse_gmail_message(self, msg_data):
        """Parse a Gmail API message into a clean dict"""
        headers = {h['name'].lower(): h['value'] for h in msg_data.get('payload', {}).get('headers', [])}
        
        # Extract body
        body = ''
        payload = msg_data.get('payload', {})
        
        if payload.get('body', {}).get('data'):
            body = base64.urlsafe_b64decode(payload['body']['data']).decode('utf-8', errors='replace')
        elif payload.get('parts'):
            for part in payload['parts']:
                if part.get('mimeType') == 'text/plain' and part.get('body', {}).get('data'):
                    body = base64.urlsafe_b64decode(part['body']['data']).decode('utf-8', errors='replace')
                    break
            if not body:
                for part in payload['parts']:
                    if part.get('mimeType') == 'text/html' and part.get('body', {}).get('data'):
                        body = base64.urlsafe_b64decode(part['body']['data']).decode('utf-8', errors='replace')
                        break
        
        return {
            'id': msg_data.get('id', ''),
            'thread_id': msg_data.get('threadId', ''),
            'from': headers.get('from', ''),
            'to': headers.get('to', ''),
            'subject': headers.get('subject', ''),
            'date': headers.get('date', ''),
            'body': body,
            'snippet': msg_data.get('snippet', ''),
            'labels': msg_data.get('labelIds', []),
            'internal_date': msg_data.get('internalDate', '')
        }
    
    async def gmail_send_message(self, to: str, subject: str, body: str, reply_to_id: str = None):
        """Send an email via Gmail"""
        token, error = await self.oauth.google_get_valid_token()
        if error:
            return None, error
        
        msg = MIMEMultipart()
        msg['to'] = to
        msg['subject'] = subject
        msg.attach(MIMEText(body, 'plain'))
        
        raw = base64.urlsafe_b64encode(msg.as_bytes()).decode('utf-8')
        
        headers = {
            'Authorization': f'Bearer {token}',
            'Content-Type': 'application/json'
        }
        
        send_body = {'raw': raw}
        if reply_to_id:
            send_body['threadId'] = reply_to_id
        
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f'{GMAIL_API_URL}/messages/send',
                headers=headers,
                json=send_body
            )
            
            if response.status_code != 200:
                return None, f'Gmail send error: {response.status_code} - {response.text}'
            
            return response.json(), None
    
    async def gmail_manage_labels(self, message_id: str, add_labels: list = None, remove_labels: list = None):
        """Add or remove labels from a Gmail message"""
        token, error = await self.oauth.google_get_valid_token()
        if error:
            return None, error
        
        headers = {
            'Authorization': f'Bearer {token}',
            'Content-Type': 'application/json'
        }
        
        body = {}
        if add_labels:
            body['addLabelIds'] = add_labels
        if remove_labels:
            body['removeLabelIds'] = remove_labels
        
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f"{GMAIL_API_URL}/messages/{message_id}/modify",
                headers=headers,
                json=body
            )
            
            if response.status_code != 200:
                return None, f'Label modify error: {response.status_code}'
            
            return response.json(), None
    
    async def gmail_create_label(self, label_name: str):
        """Create a Gmail label"""
        token, error = await self.oauth.google_get_valid_token()
        if error:
            return None, error
        
        headers = {
            'Authorization': f'Bearer {token}',
            'Content-Type': 'application/json'
        }
        
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f'{GMAIL_API_URL}/labels',
                headers=headers,
                json={
                    'name': label_name,
                    'labelListVisibility': 'labelShow',
                    'messageListVisibility': 'show'
                }
            )
            
            if response.status_code == 200:
                return response.json(), None
            elif response.status_code == 409:  # Already exists
                return {'name': label_name, 'exists': True}, None
            else:
                return None, f'Label create error: {response.status_code}'
    
    async def gmail_get_labels(self):
        """List all Gmail labels"""
        token, error = await self.oauth.google_get_valid_token()
        if error:
            return None, error
        
        headers = {'Authorization': f'Bearer {token}'}
        
        async with httpx.AsyncClient() as client:
            response = await client.get(f'{GMAIL_API_URL}/labels', headers=headers)
            if response.status_code != 200:
                return None, f'Labels fetch error: {response.status_code}'
            return response.json().get('labels', []), None
    
    # ==================== MICROSOFT OUTLOOK ====================
    
    async def outlook_fetch_messages(self, folder='inbox', filter_str=None, max_results=20):
        """Fetch emails from Outlook via Microsoft Graph"""
        token, error = await self.oauth.microsoft_get_valid_token()
        if error:
            return None, error
        
        headers = {'Authorization': f'Bearer {token}'}
        params = {'$top': max_results, '$orderby': 'receivedDateTime desc'}
        if filter_str:
            params['$filter'] = filter_str
        
        async with httpx.AsyncClient() as client:
            response = await client.get(
                f'{GRAPH_API_URL}/mailFolders/{folder}/messages',
                headers=headers,
                params=params
            )
            
            if response.status_code != 200:
                return None, f'Outlook API error: {response.status_code} - {response.text}'
            
            messages = response.json().get('value', [])
            parsed = [{
                'id': m.get('id', ''),
                'from': m.get('from', {}).get('emailAddress', {}).get('address', ''),
                'from_name': m.get('from', {}).get('emailAddress', {}).get('name', ''),
                'subject': m.get('subject', ''),
                'body': m.get('body', {}).get('content', ''),
                'body_type': m.get('body', {}).get('contentType', ''),
                'date': m.get('receivedDateTime', ''),
                'is_read': m.get('isRead', False),
                'snippet': m.get('bodyPreview', '')
            } for m in messages]
            
            return parsed, None
    
    async def outlook_send_message(self, to: str, subject: str, body: str):
        """Send an email via Outlook"""
        token, error = await self.oauth.microsoft_get_valid_token()
        if error:
            return None, error
        
        headers = {
            'Authorization': f'Bearer {token}',
            'Content-Type': 'application/json'
        }
        
        message = {
            'message': {
                'subject': subject,
                'body': {
                    'contentType': 'Text',
                    'content': body
                },
                'toRecipients': [{
                    'emailAddress': {'address': to}
                }]
            }
        }
        
        async with httpx.AsyncClient() as client:
            response = await client.post(
                f'{GRAPH_API_URL}/sendMail',
                headers=headers,
                json=message
            )
            
            if response.status_code != 202:
                return None, f'Outlook send error: {response.status_code} - {response.text}'
            
            return {'status': 'sent'}, None
