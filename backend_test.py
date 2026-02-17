#!/usr/bin/env python3

import requests
import sys
import time
import json
from datetime import datetime

class FranchiseCRMTester:
    def __init__(self, base_url="https://franchise-flow-3.preview.emergentagent.com"):
        self.base_url = base_url
        self.token = None
        self.user = None
        self.brand_id = None
        self.lead_id = None
        self.template_id = None
        self.sequence_id = None
        self.api_key = None
        self.tests_run = 0
        self.tests_passed = 0

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/api/{endpoint}"
        request_headers = {'Content-Type': 'application/json'}
        if headers:
            request_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {method} {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=request_headers)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=request_headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=request_headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=request_headers)
            else:
                raise ValueError(f"Unsupported method: {method}")

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    print(f"   Error detail: {error_detail}")
                except:
                    print(f"   Response text: {response.text[:200]}")
                return False, {}

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_health_check(self):
        """Test basic health endpoint"""
        return self.run_test("Health Check", "GET", "health", 200)

    def test_auth_login(self):
        """Test login with Phase 4 default admin credentials"""
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "auth/login",
            200,
            data={"email": "barrynapier@gmail.com", "password": "admin123"}
        )
        if success and 'token' in response:
            self.token = response['token']
            self.user = response['user']
            print(f"   Token: {self.token[:20]}...")
            print(f"   User role: {self.user.get('role', 'unknown')}")
            return True
        return False

    def test_auth_me(self):
        """Test auth/me endpoint with token"""
        return self.run_test(
            "Auth Me Check",
            "GET",
            f"auth/me?token={self.token}",
            200
        )

    def test_register_new_user(self):
        """Test user registration"""
        timestamp = int(time.time())
        return self.run_test(
            "User Registration",
            "POST",
            "auth/register",
            200,
            data={
                "email": f"test{timestamp}@franchise.com",
                "password": "testpass123",
                "name": "Test User"
            }
        )

    def test_brands_get(self):
        """Test getting brands list"""
        return self.run_test("Get Brands", "GET", "brands", 200)

    def test_brands_create(self):
        """Test brand creation"""
        timestamp = int(time.time())
        success, response = self.run_test(
            "Create Brand",
            "POST",
            "brands",
            200,
            data={
                "name": f"TestBrand_{timestamp}",
                "description": "Test brand for API testing"
            }
        )
        if success and 'brand' in response:
            self.brand_id = response['brand']['id']
            print(f"   Created brand ID: {self.brand_id}")
            return True
        return False

    def test_kanban_leads(self):
        """Test kanban leads endpoint"""
        if not self.brand_id:
            print("❌ Skipping kanban test - no brand_id")
            return False
        return self.run_test("Get Kanban Leads", "GET", f"leads/kanban/{self.brand_id}", 200)

    def test_leads_create(self):
        """Test lead creation"""
        if not self.brand_id:
            print("❌ Skipping lead creation - no brand_id")
            return False
        
        timestamp = int(time.time())
        success, response = self.run_test(
            "Create Lead",
            "POST",
            "leads",
            200,
            data={
                "brand_id": self.brand_id,
                "first_name": "John",
                "last_name": f"TestLead_{timestamp}",
                "email": f"testlead{timestamp}@email.com",
                "phone": "+1234567890",
                "company": "Test Corp",
                "location": "New York, NY",
                "source": "api_test",
                "stage": "new_inquiry"
            }
        )
        if success and 'lead' in response:
            self.lead_id = response['lead']['id']
            print(f"   Created lead ID: {self.lead_id}")
            return True
        return False

    def test_lead_detail(self):
        """Test get lead detail"""
        if not self.lead_id:
            print("❌ Skipping lead detail - no lead_id")
            return False
        return self.run_test("Get Lead Detail", "GET", f"leads/{self.lead_id}", 200)

    def test_lead_stage_change(self):
        """Test moving lead to different stage"""
        if not self.lead_id:
            print("❌ Skipping stage change - no lead_id")
            return False
        return self.run_test(
            "Change Lead Stage",
            "POST",
            f"leads/{self.lead_id}/move-stage",
            200,
            data={"stage": "qualified"}
        )

    def test_lead_add_note(self):
        """Test adding note to lead"""
        if not self.lead_id:
            print("❌ Skipping note add - no lead_id")
            return False
        return self.run_test(
            "Add Lead Note",
            "POST",
            f"leads/{self.lead_id}/touchpoint",
            200,
            data={
                "type": "note",
                "content": "Test note from API testing",
                "direction": "internal"
            }
        )

    def test_ai_analyze_email(self):
        """Test AI email analysis (may take time)"""
        print("   ⏳ This may take 10-15 seconds with AI processing...")
        return self.run_test(
            "AI Email Analysis",
            "POST",
            "ai/analyze-email",
            200,
            data={
                "from_email": "prospective.franchisee@gmail.com",
                "subject": "Interested in BurgerBoss Franchise",
                "body": "Hi, I'm John Smith from Chicago. I've been in the restaurant business for 5 years and I'm interested in opening a BurgerBoss franchise. I have about $200k to invest. Can you send me more information?",
                "brand_name": "BurgerBoss"
            }
        )

    def test_ai_draft_reply(self):
        """Test AI draft reply generation"""
        print("   ⏳ This may take 10-15 seconds with AI processing...")
        return self.run_test(
            "AI Draft Reply",
            "POST",
            "ai/draft-reply",
            200,
            data={
                "lead_name": "John Smith",
                "lead_context": json.dumps({
                    "stage": "qualified",
                    "location": "Chicago",
                    "experience": "5 years restaurant",
                    "investment": "$200k"
                }),
                "reply_type": "email",
                "brand_name": "BurgerBoss",
                "writing_samples": []
            }
        )

    def test_ai_suggest_actions(self):
        """Test AI action suggestions"""
        if not self.lead_id:
            print("❌ Skipping AI actions - no lead_id")
            return False
        
        print("   ⏳ This may take 10-15 seconds with AI processing...")
        return self.run_test(
            "AI Suggest Actions",
            "POST",
            "ai/suggest-actions",
            200,
            data={
                "lead_data": {
                    "first_name": "John",
                    "last_name": "Smith",
                    "stage": "qualified",
                    "score": 75,
                    "location": "Chicago"
                },
                "brand_name": "BurgerBoss",
                "touchpoint_history": []
            }
        )

    def test_ai_enrich_lead(self):
        """Test AI lead enrichment"""
        if not self.lead_id:
            print("❌ Skipping AI enrich - no lead_id")
            return False
        
        print("   ⏳ This may take 10-15 seconds with AI processing...")
        return self.run_test(
            "AI Enrich Lead",
            "POST",
            "ai/enrich-lead",
            200,
            data={
                "lead_id": self.lead_id,
                "name": "John Smith",
                "email": "john.smith@email.com",
                "phone": "+1234567890",
                "location": "Chicago, IL"
            }
        )

    def test_templates_crud(self):
        """Test templates CRUD operations"""
        if not self.brand_id:
            print("❌ Skipping templates - no brand_id")
            return False
        
        # Create template
        timestamp = int(time.time())
        success, response = self.run_test(
            "Create Template",
            "POST",
            "templates",
            200,
            data={
                "brand_id": self.brand_id,
                "name": f"Test Template {timestamp}",
                "type": "email",
                "subject": "Welcome to Our Franchise Program",
                "body": "Hi {{first_name}}, thank you for your interest...",
                "category": "welcome"
            }
        )
        if success and 'template' in response:
            self.template_id = response['template']['id']
            print(f"   Created template ID: {self.template_id}")
        
        # Get templates
        self.run_test("Get Templates", "GET", f"templates?brand_id={self.brand_id}", 200)
        
        # Update template
        if self.template_id:
            self.run_test(
                "Update Template",
                "PUT",
                f"templates/{self.template_id}",
                200,
                data={"subject": "Updated Welcome Message"}
            )
        
        return success

    def test_sequences_crud(self):
        """Test sequences CRUD operations"""
        if not self.brand_id:
            print("❌ Skipping sequences - no brand_id")
            return False
        
        # Create sequence
        timestamp = int(time.time())
        success, response = self.run_test(
            "Create Sequence",
            "POST",
            "sequences",
            200,
            data={
                "brand_id": self.brand_id,
                "name": f"Test Sequence {timestamp}",
                "description": "Welcome sequence for new leads",
                "trigger_stage": "new_inquiry",
                "steps": [
                    {"day": 0, "type": "email", "template_id": None, "subject": "Welcome"},
                    {"day": 3, "type": "email", "template_id": None, "subject": "Follow up"}
                ],
                "active": True
            }
        )
        if success and 'sequence' in response:
            self.sequence_id = response['sequence']['id']
            print(f"   Created sequence ID: {self.sequence_id}")
        
        # Get sequences
        self.run_test("Get Sequences", "GET", f"sequences?brand_id={self.brand_id}", 200)
        
        return success

    def test_reports(self):
        """Test reports endpoints"""
        self.run_test("Pipeline Report", "GET", "reports/pipeline", 200)
        self.run_test("Activity Report", "GET", "reports/activity?days=30", 200)
        return True

    def test_admin_users(self):
        """Test admin user management"""
        self.run_test("Get Users", "GET", "admin/users", 200)
        
        # Create test user
        timestamp = int(time.time())
        success, response = self.run_test(
            "Create Admin User",
            "POST",
            "admin/users",
            200,
            data={
                "email": f"admin{timestamp}@franchise.com",
                "name": "Test Admin",
                "role": "rep",
                "password": "testpass123"
            }
        )
        return success

    def test_api_keys(self):
        """Test API keys management with Phase 4 enhancements"""
        self.run_test("Get API Keys", "GET", "api-keys", 200)
        
        # Create API key
        timestamp = int(time.time())
        success, response = self.run_test(
            "Create API Key",
            "POST",
            "api-keys",
            200,
            data={
                "name": f"Test Key {timestamp}",
                "permissions": ["read", "write"]
            }
        )
        if success and 'api_key' in response:
            key_id = response['api_key']['id']
            self.api_key = response['api_key']['key']
            print(f"   Created API key ID: {key_id}")
            print(f"   API key starts with: {self.api_key[:8]}...")
            # Verify it has hl_ prefix
            if self.api_key.startswith('hl_'):
                print("   ✅ API key has correct 'hl_' prefix")
            else:
                print("   ❌ API key missing 'hl_' prefix")
        return success

    def test_notifications(self):
        """Test notifications system"""
        self.run_test("Get Notifications", "GET", "notifications?limit=10", 200)
        self.run_test("Mark All Read", "POST", "notifications/mark-read", 200, data={})
        return True

    def test_dashboard_stats(self):
        """Test dashboard statistics"""
        return self.run_test("Dashboard Stats", "GET", "dashboard/stats", 200)

    def test_integration_settings(self):
        """Test integration settings"""
        self.run_test("Get Integration Settings", "GET", "settings/integrations", 200)
        return True

    def test_oauth_status(self):
        """Test OAuth connection status"""
        return self.run_test("OAuth Status", "GET", "oauth/status", 200)

    def test_oauth_google_start_unconfigured(self):
        """Test Google OAuth start when not configured"""
        success, response = self.run_test("Google OAuth Start (unconfigured)", "GET", "oauth/google/start", 400)
        return success  # Should return 400 when no client ID configured

    def test_oauth_microsoft_start_unconfigured(self):
        """Test Microsoft OAuth start when not configured"""
        success, response = self.run_test("Microsoft OAuth Start (unconfigured)", "GET", "oauth/microsoft/start", 400)
        return success  # Should return 400 when no client ID configured

    def test_update_google_oauth_credentials(self):
        """Test updating Google OAuth credentials"""
        return self.run_test(
            "Update Google OAuth Settings",
            "PUT",
            "settings/integrations",
            200,
            data={
                "google": {
                    "client_id": "test_google_client_id",
                    "client_secret": "test_google_client_secret",
                    "redirect_uri": "http://localhost:49152/api/oauth/google/callback"
                }
            }
        )

    def test_update_microsoft_oauth_credentials(self):
        """Test updating Microsoft OAuth credentials"""
        return self.run_test(
            "Update Microsoft OAuth Settings",
            "PUT",
            "settings/integrations",
            200,
            data={
                "microsoft": {
                    "client_id": "test_microsoft_client_id",
                    "client_secret": "test_microsoft_client_secret",
                    "tenant_id": "common",
                    "redirect_uri": "http://localhost:49152/api/oauth/microsoft/callback"
                }
            }
        )

    def test_update_twilio_credentials(self):
        """Test updating Twilio credentials"""
        return self.run_test(
            "Update Twilio Settings",
            "PUT",
            "settings/integrations",
            200,
            data={
                "twilio": {
                    "account_sid": "test_twilio_sid",
                    "auth_token": "test_twilio_token", 
                    "from_number": "+1234567890"
                }
            }
        )

    def test_update_apollo_credentials(self):
        """Test updating Apollo.io credentials"""
        return self.run_test(
            "Update Apollo Settings",
            "PUT",
            "settings/integrations",
            200,
            data={
                "apollo": {
                    "api_key": "test_apollo_key"
                }
            }
        )

    def test_update_clearbit_credentials(self):
        """Test updating Clearbit credentials"""
        return self.run_test(
            "Update Clearbit Settings",
            "PUT",
            "settings/integrations",
            200,
            data={
                "clearbit": {
                    "api_key": "test_clearbit_key"
                }
            }
        )

    def test_sms_send_unconfigured(self):
        """Test SMS send when Twilio not configured"""
        success, response = self.run_test(
            "SMS Send (unconfigured)",
            "POST",
            "sms/send",
            400,
            data={
                "to": "+1234567890",
                "body": "Test SMS message",
                "lead_id": self.lead_id if self.lead_id else None
            }
        )
        return success  # Should return 400 when Twilio not configured

    def test_sms_test_connection(self):
        """Test SMS connection test"""
        success, response = self.run_test(
            "SMS Test Connection",
            "POST", 
            "sms/test-connection",
            200
        )
        print(f"   Connection message: {response.get('message', 'No message')}")
        return success

    def test_email_send_unconfigured(self):
        """Test email send when no provider connected"""
        success, response = self.run_test(
            "Email Send (unconfigured)",
            "POST",
            "email/send",
            400,
            data={
                "to": "test@example.com",
                "subject": "Test Subject",
                "body": "Test email body",
                "lead_id": self.lead_id if self.lead_id else None
            }
        )
        return success  # Should return 400 when no email provider connected

    def test_email_labels_unconfigured(self):
        """Test email labels when Google not connected"""
        success, response = self.run_test("Email Labels (unconfigured)", "GET", "email/labels", 400)
        return success  # Should return 400 when Google not connected

    def test_enrich_lead_with_ai_fallback(self):
        """Test lead enrichment with AI fallback when Apollo/Clearbit not configured"""
        if not self.lead_id:
            print("❌ Skipping enrichment test - no lead_id")
            return False
        
        print("   ⏳ This may take 10-15 seconds with AI processing...")
        success, response = self.run_test(
            "Enrich Lead (AI fallback)",
            "POST",
            "enrich/lead",
            200,
            data={
                "name": "John Smith",
                "email": "john.smith@example.com",
                "phone": "+1234567890",
                "linkedin": "",
                "location": "Chicago, IL",
                "lead_id": self.lead_id
            }
        )
        
        if success and response.get('enrichment'):
            enrichment = response['enrichment']
            print(f"   Enrichment sources: {enrichment.get('sources', [])}")
            print(f"   Data quality: {enrichment.get('data_quality', 'unknown')}")
            print(f"   Confidence: {enrichment.get('confidence', 'unknown')}")
        
        return success
    
    # ==================== PHASE 4: RBAC, AUDIT, BOT API, ADVANCED REPORTS ====================

    def test_audit_logs(self):
        """Test audit logs endpoint"""
        success, response = self.run_test("Get Audit Logs", "GET", "audit/logs?days=30&limit=50", 200)
        if success:
            logs = response.get('logs', [])
            print(f"   Found {len(logs)} audit log entries")
            # Look for login entries
            login_entries = [log for log in logs if log.get('action') in ['login_success', 'login_failed']]
            print(f"   Found {len(login_entries)} login-related entries")
        return success

    def test_audit_stats(self):
        """Test audit statistics"""
        success, response = self.run_test("Get Audit Stats", "GET", "audit/stats?days=30", 200)
        if success:
            stats = response.get('stats', {})
            print(f"   Total events: {stats.get('total_events', 0)}")
            print(f"   Action breakdown: {len(stats.get('action_breakdown', {}))}")
            print(f"   Top users: {len(stats.get('top_users', []))}")
        return success

    def test_reports_velocity(self):
        """Test pipeline velocity report"""
        success, response = self.run_test("Pipeline Velocity Report", "GET", "reports/velocity?days=90", 200)
        if success:
            velocity = response.get('velocity', {})
            print(f"   Velocity data for {len(velocity)} stages")
            for stage, data in velocity.items():
                print(f"     {stage}: {data.get('avg_days', 0)} avg days")
        return success

    def test_reports_funnel(self):
        """Test conversion funnel report"""
        success, response = self.run_test("Conversion Funnel Report", "GET", "reports/funnel", 200)
        if success:
            funnel_data = response.get('funnel', {})
            print(f"   Win rate: {funnel_data.get('win_rate', 0)}%")
            print(f"   Total leads: {funnel_data.get('total_leads', 0)}")
            print(f"   Overall conversion: {funnel_data.get('overall_conversion', 0)}%")
            print(f"   Funnel stages: {len(funnel_data.get('funnel', []))}")
        return success

    def test_reports_team_performance(self):
        """Test team performance report"""
        success, response = self.run_test("Team Performance Report", "GET", "reports/team-performance?days=30", 200)
        if success:
            performance = response.get('performance', [])
            print(f"   Performance data for {len(performance)} team members")
            for member in performance[:3]:  # Show first 3
                print(f"     {member.get('name', 'Unknown')}: {member.get('conversion_rate', 0)}% conversion")
        return success

    def test_reports_trends(self):
        """Test activity trends report"""
        success, response = self.run_test("Activity Trends Report", "GET", "reports/trends?days=30", 200)
        if success:
            trends = response.get('trends', [])
            print(f"   Trend data for {len(trends)} time periods")
            if trends:
                recent = trends[-1] if trends else {}
                print(f"   Most recent: {recent.get('touchpoints', 0)} touchpoints, {recent.get('new_leads', 0)} new leads")
        return success

    def test_reports_response_time(self):
        """Test response time report"""
        success, response = self.run_test("Response Time Report", "GET", "reports/response-time?days=90", 200)
        if success:
            response_time = response.get('response_time', {})
            print(f"   Avg response time: {response_time.get('avg_hours', 0)}h")
            print(f"   Under 1h: {response_time.get('under_1h', 0)}")
            print(f"   Under 24h: {response_time.get('under_24h', 0)}")
            print(f"   Over 48h: {response_time.get('over_48h', 0)}")
        return success

    def test_reports_sources(self):
        """Test lead source analysis report"""
        success, response = self.run_test("Lead Source Analysis", "GET", "reports/sources", 200)
        if success:
            sources = response.get('sources', [])
            print(f"   Source analysis for {len(sources)} lead sources")
            for source in sources[:3]:  # Show first 3
                print(f"     {source.get('source', 'Unknown')}: {source.get('count', 0)} leads, {source.get('conversion_rate', 0)}% conversion")
        return success

    def test_bot_api_without_key(self):
        """Test bot API endpoints without API key (should fail)"""
        success, response = self.run_test("Bot API No Key", "GET", "bot/leads", 401)
        return success  # Should return 401

    def test_bot_api_with_invalid_key(self):
        """Test bot API endpoints with invalid API key"""
        success, response = self.run_test(
            "Bot API Invalid Key", 
            "GET", 
            "bot/leads?api_key=invalid_key_123", 
            401
        )
        return success  # Should return 401

    def test_bot_api_leads(self):
        """Test bot API leads endpoint with valid key"""
        if not self.api_key:
            print("❌ Skipping bot API test - no API key")
            return False
        
        success, response = self.run_test(
            "Bot API Get Leads",
            "GET",
            f"bot/leads?api_key={self.api_key}&limit=10",
            200
        )
        if success:
            leads = response.get('leads', [])
            print(f"   Bot API returned {len(leads)} leads")
        return success

    def test_bot_api_pipeline_status(self):
        """Test bot API pipeline status endpoint"""
        if not self.api_key:
            print("❌ Skipping bot pipeline test - no API key")
            return False
        
        success, response = self.run_test(
            "Bot API Pipeline Status",
            "GET",
            f"bot/pipeline-status?api_key={self.api_key}",
            200
        )
        if success:
            status = response.get('pipeline_status', {})
            print(f"   Pipeline status: {len(status)} stages")
            print(f"   Total leads: {response.get('total_leads', 0)}")
            print(f"   Avg score: {response.get('avg_score', 0)}")
        return success

    def test_bot_api_lead_detail(self):
        """Test bot API single lead detail"""
        if not self.api_key or not self.lead_id:
            print("❌ Skipping bot lead detail - missing API key or lead_id")
            return False
        
        success, response = self.run_test(
            "Bot API Lead Detail",
            "GET",
            f"bot/lead/{self.lead_id}?api_key={self.api_key}",
            200
        )
        if success:
            lead = response.get('lead', {})
            touchpoints = response.get('touchpoints', [])
            print(f"   Lead: {lead.get('first_name', '')} {lead.get('last_name', '')}")
            print(f"   Touchpoints: {len(touchpoints)}")
        return success

    def test_bot_api_rate_limit(self):
        """Test bot API rate limit status"""
        if not self.api_key:
            print("❌ Skipping rate limit test - no API key")
            return False
        
        success, response = self.run_test(
            "Bot API Rate Limit Status",
            "GET",
            f"bot/rate-limit?api_key={self.api_key}",
            200
        )
        if success:
            rate_limit = response.get('rate_limit', {})
            print(f"   Requests this minute: {rate_limit.get('requests_this_minute', 0)}")
            print(f"   Requests this hour: {rate_limit.get('requests_this_hour', 0)}")
            print(f"   Limit per minute: {rate_limit.get('limit_per_minute', 0)}")
            print(f"   Limit per hour: {rate_limit.get('limit_per_hour', 0)}")
        return success

    def test_bot_api_actions(self):
        """Test bot API actions endpoint"""
        if not self.api_key or not self.lead_id:
            print("❌ Skipping bot actions test - missing API key or lead_id")
            return False
        
        # Test move stage action
        success, response = self.run_test(
            "Bot API Move Stage Action",
            "POST",
            f"bot/actions?api_key={self.api_key}",
            200,
            data={
                "action": "move_stage",
                "lead_id": self.lead_id,
                "stage": "discovery"
            }
        )
        if success:
            print("   ✅ Stage move action successful")
        
        # Test add note action
        success2, response2 = self.run_test(
            "Bot API Add Note Action",
            "POST",
            f"bot/actions?api_key={self.api_key}",
            200,
            data={
                "action": "add_note",
                "lead_id": self.lead_id,
                "content": "Note added via Bot API testing"
            }
        )
        if success2:
            print("   ✅ Add note action successful")
        
        return success and success2

    # ==================== NEW CONTACTS AND CAMPAIGNS TESTS ====================

    def test_contacts_list(self):
        """Test contacts list endpoint with filtering"""
        # Basic contacts list
        success, response = self.run_test("Get Contacts List", "GET", "contacts?limit=50", 200)
        if success:
            contacts = response.get('contacts', [])
            total = response.get('total', 0)
            print(f"   Found {len(contacts)} contacts (total: {total})")
        
        # Test with brand filter
        if self.brand_id:
            success2, response2 = self.run_test(
                "Get Contacts by Brand", 
                "GET", 
                f"contacts?brand_id={self.brand_id}&limit=50", 
                200
            )
            if success2:
                brand_contacts = response2.get('contacts', [])
                print(f"   Found {len(brand_contacts)} contacts for brand {self.brand_id}")
        
        # Test with search
        success3, response3 = self.run_test(
            "Search Contacts", 
            "GET", 
            "contacts?search=John&limit=50", 
            200
        )
        if success3:
            search_contacts = response3.get('contacts', [])
            print(f"   Found {len(search_contacts)} contacts matching 'John'")
        
        # Test with stage filter
        success4, response4 = self.run_test(
            "Filter Contacts by Stage", 
            "GET", 
            "contacts?stage=qualified&limit=50", 
            200
        )
        if success4:
            stage_contacts = response4.get('contacts', [])
            print(f"   Found {len(stage_contacts)} qualified contacts")

        return success

    def test_contact_detail(self):
        """Test individual contact detail endpoint"""
        if not self.lead_id:
            print("❌ Skipping contact detail - no lead_id")
            return False
            
        success, response = self.run_test("Get Contact Detail", "GET", f"contacts/{self.lead_id}", 200)
        if success:
            contact = response.get('contact', {})
            pipeline_position = response.get('pipeline_position', {})
            activity_summary = response.get('activity_summary', {})
            touchpoints = response.get('touchpoints', [])
            
            print(f"   Contact: {contact.get('first_name', '')} {contact.get('last_name', '')}")
            print(f"   Pipeline position: Stage {pipeline_position.get('stage_index', 0)} of {pipeline_position.get('total_stages', 0)}")
            print(f"   Activity: {activity_summary.get('total_touchpoints', 0)} total touchpoints")
            print(f"   Email touchpoints: {activity_summary.get('emails', 0)}")
            print(f"   SMS touchpoints: {activity_summary.get('sms', 0)}")
            print(f"   Notes: {activity_summary.get('notes', 0)}")
            print(f"   Days idle: {activity_summary.get('days_since_last', 'N/A')}")
            print(f"   Touchpoint history: {len(touchpoints)} entries")
        
        return success

    def test_campaigns_crud(self):
        """Test campaigns CRUD operations"""
        if not self.brand_id or not self.lead_id:
            print("❌ Skipping campaigns test - missing brand_id or lead_id")
            return False
        
        # Create campaign
        timestamp = int(time.time())
        success, response = self.run_test(
            "Create Campaign",
            "POST",
            "campaigns",
            200,
            data={
                "name": f"Test Campaign {timestamp}",
                "brand_id": self.brand_id,
                "subject": "Hello {{first_name}}!",
                "body": "Hi {{first_name}}, we have an exciting opportunity at {{company}}...",
                "type": "campaign",
                "recipient_ids": [self.lead_id]
            }
        )
        
        campaign_id = None
        if success and 'campaign' in response:
            campaign_id = response['campaign']['id']
            print(f"   Created campaign ID: {campaign_id}")
        
        # Get campaigns list
        success2, response2 = self.run_test("Get Campaigns List", "GET", "campaigns", 200)
        if success2:
            campaigns = response2.get('campaigns', [])
            print(f"   Found {len(campaigns)} campaigns")
        
        # Get campaign detail
        if campaign_id:
            success3, response3 = self.run_test("Get Campaign Detail", "GET", f"campaigns/{campaign_id}", 200)
            if success3:
                campaign = response3.get('campaign', {})
                send_log = response3.get('send_log', [])
                print(f"   Campaign status: {campaign.get('status', 'unknown')}")
                print(f"   Send log entries: {len(send_log)}")
        
        # Clean up - delete campaign
        if campaign_id:
            self.run_test("Delete Campaign", "DELETE", f"campaigns/{campaign_id}", 200)
        
        return success

    def test_campaigns_send(self):
        """Test sending a campaign"""
        if not self.brand_id or not self.lead_id:
            print("❌ Skipping campaign send test - missing brand_id or lead_id")
            return False
        
        # Create draft campaign
        timestamp = int(time.time())
        success, response = self.run_test(
            "Create Draft Campaign for Sending",
            "POST",
            "campaigns",
            200,
            data={
                "name": f"Send Test Campaign {timestamp}",
                "brand_id": self.brand_id,
                "subject": "Test Send {{first_name}}",
                "body": "Hi {{first_name}}, this is a test campaign send.",
                "type": "campaign",
                "recipient_ids": [self.lead_id]
            }
        )
        
        campaign_id = None
        if success and 'campaign' in response:
            campaign_id = response['campaign']['id']
            print(f"   Created draft campaign ID: {campaign_id}")
            
            # Try to send the campaign
            success2, response2 = self.run_test(
                "Send Campaign",
                "POST",
                f"campaigns/{campaign_id}/send",
                200
            )
            if success2:
                stats = response2.get('stats', {})
                print(f"   Campaign sent - Total: {stats.get('total', 0)}, Sent: {stats.get('sent', 0)}, Failed: {stats.get('failed', 0)}")
            
            # Clean up
            self.run_test("Delete Sent Campaign", "DELETE", f"campaigns/{campaign_id}", 200)
        
        return success

    def test_campaigns_one_off(self):
        """Test one-off email campaigns"""
        if not self.lead_id:
            print("❌ Skipping one-off campaign test - no lead_id")
            return False
        
        success, response = self.run_test(
            "Send One-off Email",
            "POST",
            "campaigns/one-off",
            200,
            data={
                "name": "Test One-off Email",
                "subject": "One-off test to {{first_name}}",
                "body": "Hi {{first_name}}, this is a one-off email test.",
                "recipient_ids": [self.lead_id],
                "brand_id": self.brand_id or ""
            }
        )
        
        if success:
            campaign_id = response.get('campaign_id', '')
            stats = response.get('stats', {})
            print(f"   One-off email sent - Campaign ID: {campaign_id}")
            print(f"   Stats - Sent: {stats.get('sent', 0)}, Failed: {stats.get('failed', 0)}")
        
        return success

    def cleanup(self):
        """Clean up test data"""
        print("\n🧹 Cleaning up test data...")
        
        # Delete template
        if self.template_id:
            self.run_test("Delete Template", "DELETE", f"templates/{self.template_id}", 200)
        
        # Delete sequence
        if self.sequence_id:
            self.run_test("Delete Sequence", "DELETE", f"sequences/{self.sequence_id}", 200)
        
        # Delete lead
        if self.lead_id:
            self.run_test("Delete Lead", "DELETE", f"leads/{self.lead_id}", 200)
        
        # Delete brand
        if self.brand_id:
            self.run_test("Delete Brand", "DELETE", f"brands/{self.brand_id}", 200)

def main():
    print("🚀 Starting Franchise CRM API Tests")
    print("=" * 50)
    
    tester = FranchiseCRMTester()
    
    # Core functionality tests
    test_suite = [
        tester.test_health_check,
        tester.test_auth_login,
        tester.test_auth_me,
        tester.test_register_new_user,
        tester.test_dashboard_stats,
        tester.test_brands_get,
        tester.test_brands_create,
        tester.test_kanban_leads,
        tester.test_leads_create,
        tester.test_lead_detail,
        tester.test_lead_stage_change,
        tester.test_lead_add_note,
        tester.test_templates_crud,
        tester.test_sequences_crud,
        tester.test_reports,
        tester.test_admin_users,
        tester.test_api_keys,
        tester.test_notifications,
        tester.test_integration_settings,
        
        # Phase 4: RBAC, Audit Logging
        tester.test_audit_logs,
        tester.test_audit_stats,
        
        # Phase 4: Advanced Reporting
        tester.test_reports_velocity,
        tester.test_reports_funnel,
        tester.test_reports_team_performance,
        tester.test_reports_trends,
        tester.test_reports_response_time,
        tester.test_reports_sources,
        
        # Phase 4: Hardened Bot API
        tester.test_bot_api_without_key,
        tester.test_bot_api_with_invalid_key,
        tester.test_bot_api_leads,
        tester.test_bot_api_pipeline_status,
        tester.test_bot_api_lead_detail,
        tester.test_bot_api_rate_limit,
        tester.test_bot_api_actions,
        
        # NEW: Contacts and Campaigns Tests
        tester.test_contacts_list,
        tester.test_contact_detail,
        tester.test_campaigns_crud,
        tester.test_campaigns_send,
        tester.test_campaigns_one_off,
        
        # Phase 3: OAuth Integration Tests
        tester.test_oauth_status,
        tester.test_oauth_google_start_unconfigured,
        tester.test_oauth_microsoft_start_unconfigured,
        tester.test_update_google_oauth_credentials,
        tester.test_update_microsoft_oauth_credentials,
        
        # Phase 3: Twilio SMS Tests
        tester.test_update_twilio_credentials,
        tester.test_sms_send_unconfigured,
        tester.test_sms_test_connection,
        
        # Phase 3: Data Enrichment Tests
        tester.test_update_apollo_credentials,
        tester.test_update_clearbit_credentials,
        
        # Phase 3: Email Integration Tests
        tester.test_email_send_unconfigured,
        tester.test_email_labels_unconfigured,
        
        # AI tests (may take time)
        tester.test_ai_analyze_email,
        tester.test_ai_draft_reply,
        tester.test_ai_suggest_actions,
        tester.test_ai_enrich_lead,
        
        # Phase 3: Enrichment with AI Fallback
        tester.test_enrich_lead_with_ai_fallback,
    ]
    
    # Run basic tests
    for test in test_suite:
        try:
            test()
            time.sleep(0.5)  # Brief pause between tests
        except Exception as e:
            print(f"❌ Test failed with exception: {str(e)}")
    
    # Cleanup
    tester.cleanup()
    
    # Results
    print("\n" + "=" * 50)
    print(f"📊 Test Results: {tester.tests_passed}/{tester.tests_run} passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        failed = tester.tests_run - tester.tests_passed
        success_rate = (tester.tests_passed / tester.tests_run) * 100
        print(f"⚠️  {failed} tests failed (Success rate: {success_rate:.1f}%)")
        return 1

if __name__ == "__main__":
    sys.exit(main())