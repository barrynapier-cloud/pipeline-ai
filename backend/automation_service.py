"""
Background Automation Service
- Inbox poller: periodically checks Gmail/Outlook for new emails
- Sequence runner: executes due sequence steps (email/SMS)
"""
import asyncio
from datetime import datetime, timedelta
from bson import ObjectId


class AutomationService:
    def __init__(self, db, ai_service, email_service, sms_service, oauth_service):
        self.db = db
        self.ai = ai_service
        self.email = email_service
        self.sms = sms_service
        self.oauth = oauth_service
        self._inbox_task = None
        self._sequence_task = None
        self._running = False

    async def start(self):
        """Start background automation loops"""
        self._running = True
        self._inbox_task = asyncio.create_task(self._inbox_loop())
        self._sequence_task = asyncio.create_task(self._sequence_loop())

    async def stop(self):
        """Stop background automation"""
        self._running = False
        if self._inbox_task:
            self._inbox_task.cancel()
        if self._sequence_task:
            self._sequence_task.cancel()

    # ==================== INBOX POLLER ====================

    async def _inbox_loop(self):
        """Poll inbox every 5 minutes for new emails"""
        while self._running:
            try:
                await self._process_inbox()
            except Exception as e:
                print(f"[Inbox Poller] Error: {e}")
            await asyncio.sleep(300)  # 5 minutes

    async def _process_inbox(self):
        """Fetch and process unread emails from connected providers"""
        # Check if Google is connected
        google_token = await self.db.oauth_tokens.find_one({'provider': 'google'})
        if google_token:
            await self._process_gmail_inbox()

        # Check if Microsoft is connected
        ms_token = await self.db.oauth_tokens.find_one({'provider': 'microsoft'})
        if ms_token:
            await self._process_outlook_inbox()

    async def _process_gmail_inbox(self):
        """Process unread Gmail messages"""
        messages, error = await self.email.gmail_fetch_messages(
            query='is:unread -label:CRM-Processed',
            max_results=10
        )
        if error or not messages:
            return

        # Get default brand (first brand or configured default)
        brand = await self.db.brands.find_one()
        brand_id = str(brand['_id']) if brand else ''
        brand_name = brand.get('name', '') if brand else ''

        for msg in messages:
            await self._process_single_email(msg, brand_id, brand_name, 'google')

    async def _process_outlook_inbox(self):
        """Process unread Outlook messages"""
        messages, error = await self.email.outlook_fetch_messages(
            filter_str="isRead eq false",
            max_results=10
        )
        if error or not messages:
            return

        brand = await self.db.brands.find_one()
        brand_id = str(brand['_id']) if brand else ''
        brand_name = brand.get('name', '') if brand else ''

        for msg in messages:
            await self._process_single_email(msg, brand_id, brand_name, 'microsoft')

    async def _process_single_email(self, msg, brand_id, brand_name, provider):
        """Process a single inbound email with AI analysis"""
        from_email = msg.get('from', '')
        subject = msg.get('subject', '')
        body = msg.get('body', msg.get('snippet', ''))
        msg_id = msg.get('id', '')

        # Check if already processed (idempotency)
        existing = await self.db.touchpoints.find_one({
            'metadata.message_id': msg_id,
            'type': 'email',
            'direction': 'inbound'
        })
        if existing:
            return

        # AI Analysis
        try:
            analysis = await self.ai.analyze_inbound_email(
                from_email=from_email,
                subject=subject,
                body=body,
                brand_name=brand_name
            )
        except Exception as e:
            print(f"[Inbox Poller] AI analysis failed for {from_email}: {e}")
            return

        if not analysis or 'lead_fields' not in analysis:
            return

        lf = analysis['lead_fields']
        lead_email = lf.get('email', from_email)

        # Check if lead exists
        existing_lead = await self.db.leads.find_one({
            'email': lead_email,
            'brand_id': brand_id
        }) if lead_email else None

        if existing_lead:
            lead_id = str(existing_lead['_id'])
            # Add touchpoint
            await self.db.touchpoints.insert_one({
                'lead_id': lead_id,
                'type': 'email',
                'content': f"From: {from_email}\nSubject: {subject}\n\n{body[:500]}",
                'direction': 'inbound',
                'metadata': {'message_id': msg_id, 'provider': provider},
                'created_at': datetime.utcnow()
            })
            await self.db.leads.update_one(
                {'_id': existing_lead['_id']},
                {'$set': {'last_touchpoint': datetime.utcnow(), 'updated_at': datetime.utcnow()}}
            )
        else:
            # Create new lead
            lead = {
                'brand_id': brand_id,
                'first_name': lf.get('first_name', ''),
                'last_name': lf.get('last_name', ''),
                'email': lead_email,
                'phone': lf.get('phone', ''),
                'company': lf.get('company', ''),
                'location': lf.get('location', ''),
                'linkedin': lf.get('linkedin', ''),
                'industry_experience': lf.get('industry_experience', ''),
                'investment_capacity': lf.get('investment_capacity', ''),
                'source': f'email_auto_{provider}',
                'stage': analysis.get('stage', 'new_inquiry'),
                'score': analysis.get('lead_score', 50),
                'tags': analysis.get('tags', []),
                'assigned_to': '',
                'notes': '',
                'enrichment_data': {},
                'custom_fields': {},
                'last_touchpoint': datetime.utcnow(),
                'next_followup': None,
                'created_at': datetime.utcnow(),
                'updated_at': datetime.utcnow()
            }
            result = await self.db.leads.insert_one(lead)
            lead_id = str(result.inserted_id)

            # Inbound touchpoint
            await self.db.touchpoints.insert_one({
                'lead_id': lead_id,
                'type': 'email',
                'content': f"From: {from_email}\nSubject: {subject}\n\n{body[:500]}",
                'direction': 'inbound',
                'metadata': {'message_id': msg_id, 'provider': provider, 'ai_analysis': analysis},
                'created_at': datetime.utcnow()
            })

            # Notification
            await self.db.notifications.insert_one({
                'type': 'new_lead',
                'message': f"Auto-created: {lf.get('first_name', '')} {lf.get('last_name', '')} (Score: {analysis.get('lead_score', '?')})",
                'data': {'lead_id': lead_id, 'brand_id': brand_id, 'source': f'email_auto_{provider}'},
                'read': False,
                'created_at': datetime.utcnow()
            })

        # Mark as processed in Gmail
        if provider == 'google' and msg_id:
            try:
                await self.email.gmail_manage_labels(msg_id, remove_labels=['UNREAD'])
            except:
                pass

    # ==================== SEQUENCE RUNNER ====================

    async def _sequence_loop(self):
        """Check for due sequence steps every 2 minutes"""
        while self._running:
            try:
                await self._run_due_sequences()
            except Exception as e:
                print(f"[Sequence Runner] Error: {e}")
            await asyncio.sleep(120)  # 2 minutes

    async def _run_due_sequences(self):
        """Find and execute due sequence steps"""
        # Get all active sequences
        sequences = await self.db.sequences.find({'active': True}).to_list(100)

        for seq in sequences:
            trigger_stage = seq.get('trigger_stage', '')
            steps = seq.get('steps', [])
            brand_id = seq.get('brand_id', '')

            if not trigger_stage or not steps:
                continue

            # Find leads in the trigger stage for this brand
            leads = await self.db.leads.find({
                'brand_id': brand_id,
                'stage': trigger_stage
            }).to_list(100)

            for lead in leads:
                lead_id = str(lead['_id'])
                await self._execute_sequence_for_lead(seq, lead, steps)

    async def _execute_sequence_for_lead(self, sequence, lead, steps):
        """Execute sequence steps for a specific lead"""
        lead_id = str(lead['_id'])
        seq_id = str(sequence['_id'])

        # Check which steps have already been executed
        executed = await self.db.sequence_executions.find({
            'lead_id': lead_id,
            'sequence_id': seq_id
        }).to_list(100)
        executed_steps = {e.get('step_order') for e in executed}

        for step in steps:
            step_order = step.get('order', 0)

            # Skip already executed
            if step_order in executed_steps:
                continue

            # Check delay
            lead_entered_stage = lead.get('updated_at', lead.get('created_at', datetime.utcnow()))
            delay_days = step.get('delay_days', 0)
            due_at = lead_entered_stage + timedelta(days=delay_days)

            if datetime.utcnow() < due_at:
                break  # Not due yet, and subsequent steps have longer delays

            # Execute the step
            step_type = step.get('type', 'email')
            success = False

            if step_type == 'email' and lead.get('email'):
                # Draft with AI
                try:
                    draft = await self.ai.draft_reply(
                        lead_name=f"{lead.get('first_name', '')} {lead.get('last_name', '')}",
                        lead_context=f"Stage: {lead.get('stage')}, Score: {lead.get('score')}",
                        reply_type='email',
                        brand_name=sequence.get('brand_name', ''),
                        instructions=step.get('body', '')
                    )
                    if draft and draft.get('body'):
                        # Log as touchpoint (draft mode - not actually sending without email provider)
                        await self.db.touchpoints.insert_one({
                            'lead_id': lead_id,
                            'type': 'email',
                            'content': f"[Sequence Auto-Draft] Subject: {step.get('subject', draft.get('subject', 'Follow up'))}\n\n{draft['body']}",
                            'direction': 'outbound',
                            'metadata': {'sequence_id': seq_id, 'step_order': step_order, 'auto': True},
                            'created_at': datetime.utcnow()
                        })
                        success = True
                except Exception as e:
                    print(f"[Sequence Runner] Email step failed for lead {lead_id}: {e}")

            elif step_type == 'sms' and lead.get('phone'):
                body = step.get('body', '')
                if body:
                    try:
                        from sms_service import SMSService
                        sms = SMSService(self.db)
                        result, error = await sms.send_sms(
                            to=lead['phone'], body=body, lead_id=lead_id
                        )
                        success = not error
                    except Exception as e:
                        print(f"[Sequence Runner] SMS step failed for lead {lead_id}: {e}")

            # Record execution
            await self.db.sequence_executions.insert_one({
                'sequence_id': seq_id,
                'lead_id': lead_id,
                'step_order': step_order,
                'step_type': step_type,
                'success': success,
                'executed_at': datetime.utcnow()
            })

            # Update lead last touchpoint
            if success:
                await self.db.leads.update_one(
                    {'_id': lead['_id']},
                    {'$set': {'last_touchpoint': datetime.utcnow(), 'updated_at': datetime.utcnow()}}
                )

    # ==================== STATUS ====================

    async def get_status(self):
        """Get automation status"""
        google_connected = bool(await self.db.oauth_tokens.find_one({'provider': 'google'}))
        ms_connected = bool(await self.db.oauth_tokens.find_one({'provider': 'microsoft'}))
        active_sequences = await self.db.sequences.count_documents({'active': True})
        total_executions = await self.db.sequence_executions.count_documents({})

        return {
            'running': self._running,
            'inbox_poller': {
                'active': self._running and (google_connected or ms_connected),
                'gmail_connected': google_connected,
                'outlook_connected': ms_connected,
                'poll_interval': '5 minutes'
            },
            'sequence_runner': {
                'active': self._running and active_sequences > 0,
                'active_sequences': active_sequences,
                'total_executions': total_executions,
                'check_interval': '2 minutes'
            }
        }
