"""
SMS Service - Twilio integration for sending SMS
"""
from datetime import datetime
from twilio.rest import Client as TwilioClient
from twilio.base.exceptions import TwilioRestException


class SMSService:
    def __init__(self, db):
        self.db = db
    
    async def _get_client(self):
        """Get Twilio client with current credentials"""
        settings = await self.db.integration_settings.find_one({'_id': 'global'})
        if not settings:
            return None, None, 'Integration settings not found'
        
        twilio = settings.get('twilio', {})
        account_sid = twilio.get('account_sid', '')
        auth_token = twilio.get('auth_token', '')
        from_number = twilio.get('from_number', '')
        
        if not account_sid or not auth_token:
            return None, None, 'Twilio credentials not configured. Go to Settings > Integrations.'
        if not from_number:
            return None, None, 'Twilio from number not configured.'
        
        try:
            client = TwilioClient(account_sid, auth_token)
            return client, from_number, None
        except Exception as e:
            return None, None, f'Twilio client error: {str(e)}'
    
    async def send_sms(self, to: str, body: str, lead_id: str = None):
        """Send an SMS via Twilio"""
        client, from_number, error = await self._get_client()
        if error:
            return None, error
        
        try:
            message = client.messages.create(
                body=body,
                from_=from_number,
                to=to
            )
            
            # Log the SMS
            sms_log = {
                'sid': message.sid,
                'to': to,
                'from': from_number,
                'body': body,
                'status': message.status,
                'lead_id': lead_id,
                'direction': 'outbound',
                'created_at': datetime.utcnow()
            }
            await self.db.sms_log.insert_one(sms_log)
            
            # If lead_id, create touchpoint
            if lead_id:
                await self.db.touchpoints.insert_one({
                    'lead_id': lead_id,
                    'type': 'sms',
                    'content': body,
                    'direction': 'outbound',
                    'metadata': {'sid': message.sid, 'to': to, 'status': message.status},
                    'created_at': datetime.utcnow()
                })
                
                # Update lead last touchpoint
                from bson import ObjectId
                await self.db.leads.update_one(
                    {'_id': ObjectId(lead_id)},
                    {'$set': {'last_touchpoint': datetime.utcnow(), 'updated_at': datetime.utcnow()}}
                )
            
            return {
                'sid': message.sid,
                'status': message.status,
                'to': to,
                'body': body
            }, None
            
        except TwilioRestException as e:
            return None, f'Twilio error: {e.msg}'
        except Exception as e:
            return None, f'SMS send failed: {str(e)}'
    
    async def get_sms_log(self, lead_id: str = None, limit: int = 50):
        """Get SMS log, optionally filtered by lead"""
        query = {}
        if lead_id:
            query['lead_id'] = lead_id
        
        logs = await self.db.sms_log.find(query).sort('created_at', -1).to_list(limit)
        return logs
    
    async def check_connection(self):
        """Test Twilio connection"""
        client, from_number, error = await self._get_client()
        if error:
            return False, error
        
        try:
            # Try to fetch account info to verify credentials
            account = client.api.accounts(client.username).fetch()
            return True, f'Connected as {account.friendly_name}'
        except TwilioRestException as e:
            return False, f'Connection failed: {e.msg}'
        except Exception as e:
            return False, f'Connection failed: {str(e)}'
