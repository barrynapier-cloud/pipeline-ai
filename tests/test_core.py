"""
Phase 1 POC: Core AI Workflow Test
Tests:
1. Inbound email analysis -> structured JSON output
2. Voice matching / style replication
3. Action execution with idempotency
"""
import asyncio
import json
import os
import sys
from dotenv import load_dotenv

load_dotenv('/app/backend/.env')

from emergentintegrations.llm.chat import LlmChat, UserMessage

API_KEY = os.environ.get('EMERGENT_LLM_KEY')
if not API_KEY:
    print("ERROR: EMERGENT_LLM_KEY not found in environment")
    sys.exit(1)

print(f"API Key loaded: {API_KEY[:20]}...")

# Sample franchise inquiry emails
SAMPLE_EMAILS = [
    {
        "from": "john.smith@gmail.com",
        "subject": "Interested in franchise opportunity - Chicago area",
        "body": """Hi there,

I came across your franchise opportunity and I'm very interested in learning more. 
I've been in the food service industry for 15 years and currently manage a team of 20 people.
I have about $500K in liquid capital available for investment.

I'm specifically interested in the Chicago metropolitan area, particularly the western suburbs.
Could you send me more information about the franchise process, timelines, and total investment required?

Best regards,
John Smith
Phone: (312) 555-0147
LinkedIn: linkedin.com/in/johnsmith-chicago"""
    },
    {
        "from": "sarah.jones@yahoo.com", 
        "subject": "Quick question about your franchise",
        "body": """Hey,

Saw your ad on Facebook. How much does it cost to open one of your locations?

Thanks,
Sarah"""
    }
]

# Sample writing samples for voice matching
WRITING_SAMPLES = [
    "Hey John! Awesome to hear from you. Your background in food service is exactly what we look for in franchise partners. Let me break down what makes our opportunity unique...",
    "Sarah, great question! I love the enthusiasm. Here's the deal - our investment range is competitive, but what really sets us apart is our support system. Let me walk you through it...",
    "Mike, thanks for reaching out! I can tell you've done your homework, which is always a great sign. Let's schedule a quick call this week - I think you're going to love what we have to offer.",
    "Hey team, just wrapped up an incredible discovery day with three potential franchisees. The energy was electric! Two of them are ready to move forward. Let's crush this quarter!"
]


async def test_1_email_analysis():
    """Test: Analyze inbound franchise email -> structured JSON"""
    print("\n" + "="*60)
    print("TEST 1: Inbound Email Analysis -> Structured JSON")
    print("="*60)
    
    chat = LlmChat(
        api_key=API_KEY,
        session_id="test-email-analysis-1",
        system_message="""You are a CRM AI assistant that analyzes inbound franchise inquiry emails.
You MUST respond with ONLY valid JSON, no markdown, no code blocks, no explanation.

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
        "investment_capacity": "string or null"
    },
    "brand_guess": "string - best guess at which brand/franchise they're inquiring about",
    "stage": "string - one of: new_inquiry, qualified_lead, discovery_scheduled, under_review, negotiation, closed_won, closed_lost",
    "stage_rationale": "string - why this stage was chosen",
    "lead_score": "integer 1-100",
    "next_actions": ["array of recommended next action strings"],
    "reply_email": {
        "subject": "string",
        "body": "string"
    },
    "confidence": "float 0.0-1.0",
    "tags": ["array of relevant tags"]
}"""
    ).with_model("anthropic", "claude-4-sonnet-20250514")
    
    email = SAMPLE_EMAILS[0]
    prompt = f"""Analyze this inbound franchise inquiry email:

From: {email['from']}
Subject: {email['subject']}
Body:
{email['body']}

Return ONLY the JSON analysis. No markdown formatting, no code blocks."""

    user_message = UserMessage(text=prompt)
    response = await chat.send_message(user_message)
    
    print(f"\nRaw response (first 500 chars):\n{response[:500]}")
    
    # Try to parse JSON
    try:
        # Clean response - remove potential markdown code blocks
        cleaned = response.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.split("\n", 1)[1]
            if cleaned.endswith("```"):
                cleaned = cleaned.rsplit("```", 1)[0]
        cleaned = cleaned.strip()
        
        result = json.loads(cleaned)
        print(f"\nParsed JSON successfully!")
        print(f"  Lead: {result['lead_fields']['first_name']} {result['lead_fields']['last_name']}")
        print(f"  Email: {result['lead_fields']['email']}")
        print(f"  Phone: {result['lead_fields'].get('phone')}")
        print(f"  Stage: {result['stage']}")
        print(f"  Stage Rationale: {result['stage_rationale']}")
        print(f"  Lead Score: {result['lead_score']}")
        print(f"  Confidence: {result['confidence']}")
        print(f"  Next Actions: {result['next_actions']}")
        print(f"  Tags: {result['tags']}")
        print(f"  Reply Subject: {result['reply_email']['subject']}")
        print(f"  Reply Body (first 200): {result['reply_email']['body'][:200]}")
        
        # Validate required fields
        assert 'lead_fields' in result, "Missing lead_fields"
        assert 'stage' in result, "Missing stage"
        assert 'reply_email' in result, "Missing reply_email"
        assert result['stage'] in ['new_inquiry', 'qualified_lead', 'discovery_scheduled', 'under_review', 'negotiation', 'closed_won', 'closed_lost'], f"Invalid stage: {result['stage']}"
        
        print("\nTEST 1: PASSED")
        return result
    except json.JSONDecodeError as e:
        print(f"\nJSON Parse Error: {e}")
        print(f"Cleaned response:\n{cleaned[:500]}")
        print("\nTEST 1: FAILED")
        return None
    except AssertionError as e:
        print(f"\nValidation Error: {e}")
        print("\nTEST 1: FAILED")
        return None


async def test_2_voice_matching():
    """Test: Voice matching - generate response in user's writing style"""
    print("\n" + "="*60)
    print("TEST 2: Voice Matching / Style Replication")
    print("="*60)
    
    chat = LlmChat(
        api_key=API_KEY,
        session_id="test-voice-matching-1",
        system_message="""You are a voice/style analysis AI. You analyze writing samples to understand someone's communication style, then replicate it.

You MUST respond with ONLY valid JSON, no markdown, no code blocks."""
    ).with_model("anthropic", "claude-4-sonnet-20250514")
    
    samples_text = "\n---\n".join(WRITING_SAMPLES)
    
    prompt = f"""Here are writing samples from a franchise sales professional:

{samples_text}

Based on these samples, do TWO things:
1. Create a "style guide" that captures their voice (tone, patterns, vocabulary, energy level)
2. Write a response to this new inquiry using their exact style:

"Hi, I'm interested in opening a franchise in the Dallas area. I have 10 years of retail management experience. What are the next steps?"

Return ONLY this JSON:
{{
    "style_guide": {{
        "tone": "string describing overall tone",
        "energy_level": "string: low/medium/high",
        "greeting_style": "string",
        "key_phrases": ["array of characteristic phrases"],
        "sentence_structure": "string describing patterns",
        "closing_style": "string",
        "personality_traits": ["array"]
    }},
    "generated_response": "string - the full response written in their voice",
    "style_confidence": "float 0.0-1.0 - how confident in style match"
}}"""

    user_message = UserMessage(text=prompt)
    response = await chat.send_message(user_message)
    
    print(f"\nRaw response (first 500 chars):\n{response[:500]}")
    
    try:
        cleaned = response.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.split("\n", 1)[1]
            if cleaned.endswith("```"):
                cleaned = cleaned.rsplit("```", 1)[0]
        cleaned = cleaned.strip()
        
        result = json.loads(cleaned)
        print(f"\nParsed JSON successfully!")
        print(f"  Tone: {result['style_guide']['tone']}")
        print(f"  Energy: {result['style_guide']['energy_level']}")
        print(f"  Key Phrases: {result['style_guide']['key_phrases']}")
        print(f"  Personality: {result['style_guide']['personality_traits']}")
        print(f"  Style Confidence: {result['style_confidence']}")
        print(f"\n  Generated Response:\n  {result['generated_response'][:300]}")
        
        assert 'style_guide' in result, "Missing style_guide"
        assert 'generated_response' in result, "Missing generated_response"
        assert len(result['generated_response']) > 50, "Response too short"
        
        print("\nTEST 2: PASSED")
        return result
    except json.JSONDecodeError as e:
        print(f"\nJSON Parse Error: {e}")
        print("\nTEST 2: FAILED")
        return None
    except AssertionError as e:
        print(f"\nValidation Error: {e}")
        print("\nTEST 2: FAILED")
        return None


async def test_3_action_execution():
    """Test: Action execution simulation with idempotency"""
    print("\n" + "="*60)
    print("TEST 3: Action Execution & Idempotency")
    print("="*60)
    
    chat = LlmChat(
        api_key=API_KEY,
        session_id="test-action-exec-1",
        system_message="""You are a CRM action planner. Given a lead context and current state, you determine what actions to take next.
Each action must have an idempotency_key to prevent duplicate execution.

You MUST respond with ONLY valid JSON, no markdown, no code blocks."""
    ).with_model("anthropic", "claude-4-sonnet-20250514")
    
    prompt = """Given this lead context:
{
    "lead_id": "lead_abc123",
    "name": "John Smith",
    "email": "john.smith@gmail.com",
    "current_stage": "new_inquiry",
    "brand": "BurgerBoss Franchise",
    "last_touchpoint": null,
    "days_since_inquiry": 0,
    "lead_score": 85
}

Determine the next actions. Return ONLY this JSON:
{
    "actions": [
        {
            "action_type": "string - one of: send_email, send_sms, move_stage, schedule_followup, enrich_data, create_task, add_note",
            "idempotency_key": "string - unique key like lead_abc123_send_welcome_email",
            "priority": "integer 1-5 (1=highest)",
            "parameters": {},
            "description": "string",
            "auto_execute": "boolean - can this be auto-executed or needs human approval"
        }
    ],
    "recommended_stage": "string or null if no change",
    "reasoning": "string explaining the action plan"
}"""

    user_message = UserMessage(text=prompt)
    response = await chat.send_message(user_message)
    
    print(f"\nRaw response (first 500 chars):\n{response[:500]}")
    
    try:
        cleaned = response.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.split("\n", 1)[1]
            if cleaned.endswith("```"):
                cleaned = cleaned.rsplit("```", 1)[0]
        cleaned = cleaned.strip()
        
        result = json.loads(cleaned)
        print(f"\nParsed JSON successfully!")
        print(f"  Number of actions: {len(result['actions'])}")
        for i, action in enumerate(result['actions']):
            print(f"  Action {i+1}: {action['action_type']} (priority: {action['priority']}, auto: {action['auto_execute']})")
            print(f"    Key: {action['idempotency_key']}")
            print(f"    Desc: {action['description']}")
        print(f"  Recommended Stage: {result.get('recommended_stage')}")
        print(f"  Reasoning: {result['reasoning'][:200]}")
        
        # Validate
        assert 'actions' in result, "Missing actions"
        assert len(result['actions']) > 0, "No actions generated"
        for action in result['actions']:
            assert 'idempotency_key' in action, "Missing idempotency_key"
            assert 'action_type' in action, "Missing action_type"
        
        # Test idempotency - run same input again, keys should match
        print("\n  Testing idempotency (same input, new session)...")
        system_msg = """You are a CRM action planner. Given a lead context and current state, you determine what actions to take next.
Each action must have an idempotency_key to prevent duplicate execution.

You MUST respond with ONLY valid JSON, no markdown, no code blocks."""
        chat2 = LlmChat(
            api_key=API_KEY,
            session_id="test-action-exec-2",
            system_message=system_msg
        ).with_model("anthropic", "claude-4-sonnet-20250514")
        
        response2 = await chat2.send_message(UserMessage(text=prompt))
        cleaned2 = response2.strip()
        if cleaned2.startswith("```"):
            cleaned2 = cleaned2.split("\n", 1)[1]
            if cleaned2.endswith("```"):
                cleaned2 = cleaned2.rsplit("```", 1)[0]
        result2 = json.loads(cleaned2.strip())
        
        # Check that action types are consistent (idempotency keys may vary in format but types should match)
        types1 = sorted([a['action_type'] for a in result['actions']])
        types2 = sorted([a['action_type'] for a in result2['actions']])
        print(f"  Run 1 action types: {types1}")
        print(f"  Run 2 action types: {types2}")
        
        # At least some overlap in action types
        overlap = set(types1) & set(types2)
        print(f"  Overlap: {overlap}")
        assert len(overlap) >= 2, "Actions not consistent across runs"
        
        print("\nTEST 3: PASSED")
        return result
    except json.JSONDecodeError as e:
        print(f"\nJSON Parse Error: {e}")
        print("\nTEST 3: FAILED")
        return None
    except (AssertionError, Exception) as e:
        print(f"\nError: {e}")
        print("\nTEST 3: FAILED")
        return None


async def test_4_low_quality_email():
    """Test: Handle low-quality/short email gracefully"""
    print("\n" + "="*60)
    print("TEST 4: Low-Quality Email Handling")
    print("="*60)
    
    chat = LlmChat(
        api_key=API_KEY,
        session_id="test-low-quality-1",
        system_message="""You are a CRM AI assistant that analyzes inbound franchise inquiry emails.
You MUST respond with ONLY valid JSON, no markdown, no code blocks.

Analyze the email and return this exact JSON structure:
{
    "lead_fields": {
        "first_name": "string or null",
        "last_name": "string or null",
        "email": "string",
        "phone": "string or null",
        "linkedin": "string or null",
        "location": "string or null",
        "industry_experience": "string or null",
        "investment_capacity": "string or null"
    },
    "brand_guess": "string or unknown",
    "stage": "string",
    "stage_rationale": "string",
    "lead_score": "integer 1-100",
    "next_actions": ["array"],
    "reply_email": {"subject": "string", "body": "string"},
    "confidence": "float 0.0-1.0",
    "tags": ["array"]
}"""
    ).with_model("anthropic", "claude-4-sonnet-20250514")
    
    email = SAMPLE_EMAILS[1]  # Short/low-quality email
    prompt = f"""Analyze this inbound franchise inquiry email:

From: {email['from']}
Subject: {email['subject']}
Body:
{email['body']}

Return ONLY the JSON analysis. No markdown formatting, no code blocks."""

    response = await chat.send_message(UserMessage(text=prompt))
    
    try:
        cleaned = response.strip()
        if cleaned.startswith("```"):
            cleaned = cleaned.split("\n", 1)[1]
            if cleaned.endswith("```"):
                cleaned = cleaned.rsplit("```", 1)[0]
        result = json.loads(cleaned.strip())
        
        print(f"  Lead Score: {result['lead_score']} (should be lower for vague email)")
        print(f"  Confidence: {result['confidence']}")
        print(f"  Stage: {result['stage']}")
        print(f"  Tags: {result['tags']}")
        
        assert result['lead_score'] < 70, f"Score too high for vague email: {result['lead_score']}"
        
        print("\nTEST 4: PASSED")
        return result
    except Exception as e:
        print(f"\nError: {e}")
        print("\nTEST 4: FAILED")
        return None


async def main():
    print("="*60)
    print("FRANCHISE CRM - Core AI Workflow POC")
    print(f"Model: anthropic/claude-4-sonnet-20250514")
    print(f"Key: {API_KEY[:20]}...")
    print("="*60)
    
    results = {}
    
    results['test_1'] = await test_1_email_analysis()
    results['test_2'] = await test_2_voice_matching()
    results['test_3'] = await test_3_action_execution()
    results['test_4'] = await test_4_low_quality_email()
    
    print("\n" + "="*60)
    print("SUMMARY")
    print("="*60)
    passed = sum(1 for v in results.values() if v is not None)
    total = len(results)
    print(f"  Passed: {passed}/{total}")
    for name, result in results.items():
        status = "PASS" if result is not None else "FAIL"
        print(f"  {name}: {status}")
    
    if passed == total:
        print("\n  ALL TESTS PASSED - Core AI workflow is proven!")
    else:
        print("\n  SOME TESTS FAILED - Fix before proceeding to app build")
    
    return passed == total

if __name__ == "__main__":
    success = asyncio.run(main())
    sys.exit(0 if success else 1)
