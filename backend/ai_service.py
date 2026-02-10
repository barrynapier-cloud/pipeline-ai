import json
import os
from emergentintegrations.llm.chat import LlmChat, UserMessage

class AIService:
    def __init__(self, api_key: str):
        self.api_key = api_key
        self.model_provider = 'anthropic'
        self.model_name = 'claude-4-sonnet-20250514'
    
    def _clean_json(self, text: str) -> dict:
        """Clean and parse JSON from LLM response"""
        cleaned = text.strip()
        if cleaned.startswith('```'):
            cleaned = cleaned.split('\n', 1)[1] if '\n' in cleaned else cleaned[3:]
            if cleaned.endswith('```'):
                cleaned = cleaned.rsplit('```', 1)[0]
        cleaned = cleaned.strip()
        if cleaned.startswith('json'):
            cleaned = cleaned[4:].strip()
        try:
            return json.loads(cleaned)
        except json.JSONDecodeError:
            return {'error': 'Failed to parse AI response', 'raw': text[:500]}
    
    async def analyze_inbound_email(self, from_email: str, subject: str, body: str, brand_name: str = '') -> dict:
        chat = LlmChat(
            api_key=self.api_key,
            session_id=f"analyze-{hash(from_email + subject)}",
            system_message="""You are a CRM AI assistant that analyzes inbound franchise inquiry emails.
You MUST respond with ONLY valid JSON, no markdown, no code blocks.

Analyze the email and return this exact JSON structure:
{
    "lead_fields": {
        "first_name": "string",
        "last_name": "string",
        "email": "string",
        "phone": "string or null",
        "linkedin": "string or null",
        "location": "string or null",
        "industry_experience": "string or null",
        "investment_capacity": "string or null",
        "company": "string or null"
    },
    "brand_guess": "string",
    "stage": "string - one of: new_inquiry, qualified, discovery, under_review, negotiation, closed_won, closed_lost",
    "stage_rationale": "string",
    "lead_score": "integer 1-100",
    "next_actions": ["array of strings"],
    "reply_email": {
        "subject": "string",
        "body": "string"
    },
    "confidence": "float 0.0-1.0",
    "tags": ["array of strings"]
}"""
        ).with_model(self.model_provider, self.model_name)
        
        brand_context = f"\nBrand: {brand_name}" if brand_name else ""
        prompt = f"""Analyze this inbound franchise inquiry email:{brand_context}

From: {from_email}
Subject: {subject}
Body:
{body}

Return ONLY the JSON analysis."""
        
        response = await chat.send_message(UserMessage(text=prompt))
        return self._clean_json(response)
    
    async def draft_reply(self, lead_name: str, lead_context: str, reply_type: str = 'email',
                          writing_samples: list = None, brand_name: str = '', instructions: str = '') -> dict:
        samples_text = ""
        if writing_samples:
            samples_text = "\n\nHere are writing samples to match the style:\n" + "\n---\n".join(writing_samples)
        
        chat = LlmChat(
            api_key=self.api_key,
            session_id=f"draft-{hash(lead_name)}",
            system_message=f"""You are a franchise sales AI assistant. Draft a {reply_type} response that is professional, warm, and persuasive.
{samples_text}

You MUST respond with ONLY valid JSON:
{{
    "subject": "string (for email only)",
    "body": "string - the full message",
    "tone": "string - description of tone used",
    "key_points": ["array of key points covered"],
    "suggested_followup": "string - when to follow up"
}}"""
        ).with_model(self.model_provider, self.model_name)
        
        prompt = f"""Draft a {reply_type} to {lead_name}.

Context: {lead_context}
Brand: {brand_name}
{'Instructions: ' + instructions if instructions else ''}

Return ONLY JSON."""
        
        response = await chat.send_message(UserMessage(text=prompt))
        return self._clean_json(response)
    
    async def suggest_next_actions(self, lead_data: dict, brand_name: str = '',
                                    touchpoint_history: list = None) -> dict:
        history_text = ""
        if touchpoint_history:
            history_text = "\nRecent touchpoints:\n" + "\n".join(
                [f"- {t.get('type')}: {t.get('content', '')[:100]}" for t in touchpoint_history[:10]]
            )
        
        chat = LlmChat(
            api_key=self.api_key,
            session_id=f"actions-{hash(str(lead_data))}",
            system_message="""You are a CRM AI that suggests next best actions for franchise leads.
You MUST respond with ONLY valid JSON:
{
    "actions": [
        {
            "action_type": "string - send_email/send_sms/schedule_call/move_stage/enrich_data/create_task",
            "priority": "integer 1-5",
            "description": "string",
            "auto_execute": "boolean",
            "estimated_impact": "string"
        }
    ],
    "recommended_stage": "string or null",
    "reasoning": "string",
    "urgency": "string - low/medium/high/critical"
}"""
        ).with_model(self.model_provider, self.model_name)
        
        prompt = f"""Lead data: {json.dumps(lead_data, default=str)}
Brand: {brand_name}
{history_text}

Suggest next best actions. Return ONLY JSON."""
        
        response = await chat.send_message(UserMessage(text=prompt))
        return self._clean_json(response)
    
    async def enrich_lead_data(self, name: str, email: str = '', phone: str = '',
                               linkedin: str = '', location: str = '') -> dict:
        chat = LlmChat(
            api_key=self.api_key,
            session_id=f"enrich-{hash(name + email)}",
            system_message="""You are a data enrichment AI. Based on the provided contact info, generate reasonable enrichment data.
Note: This is AI-generated enrichment based on available signals. For verified data, integrate Apollo.io or Clearbit.

You MUST respond with ONLY valid JSON:
{
    "enriched_profile": {
        "full_name": "string",
        "likely_title": "string or null",
        "likely_industry": "string or null",
        "estimated_company_size": "string or null",
        "social_profiles": {
            "linkedin": "string or null",
            "twitter": "string or null"
        },
        "location_details": {
            "city": "string or null",
            "state": "string or null",
            "region": "string or null"
        },
        "business_signals": ["array of relevant business signals"],
        "franchise_readiness_score": "integer 1-100",
        "notes": "string"
    },
    "data_quality": "string - ai_estimated/partially_verified/verified",
    "confidence": "float 0.0-1.0",
    "sources": ["array of data source descriptions"]
}"""
        ).with_model(self.model_provider, self.model_name)
        
        prompt = f"""Enrich this contact:
Name: {name}
Email: {email}
Phone: {phone}
LinkedIn: {linkedin}
Location: {location}

Return ONLY JSON enrichment data."""
        
        response = await chat.send_message(UserMessage(text=prompt))
        return self._clean_json(response)
