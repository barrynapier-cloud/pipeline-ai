#!/usr/bin/env python3

import requests
import sys
import time
import json
from datetime import datetime

class ProductionHardeningTester:
    def __init__(self, base_url="https://franchise-flow-3.preview.emergentagent.com"):
        self.base_url = base_url
        self.admin_token = None
        self.user_token = None
        self.tests_run = 0
        self.tests_passed = 0

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None, ignore_response_body=False):
        """Run a single API test with detailed logging"""
        url = f"{self.base_url}/api/{endpoint}"
        request_headers = {'Content-Type': 'application/json'}
        if headers:
            request_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 {self.tests_run}. Testing {name}...")
        print(f"   URL: {method} {url}")
        if data and not ignore_response_body:
            print(f"   Data: {json.dumps(data, indent=2)}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=request_headers, params=data)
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
                print(f"✅ PASSED - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    if not ignore_response_body and len(str(response_data)) < 500:
                        print(f"   Response: {json.dumps(response_data, indent=2)}")
                    return True, response_data
                except:
                    return True, {}
            else:
                print(f"❌ FAILED - Expected {expected_status}, got {response.status_code}")
                try:
                    error_detail = response.json()
                    print(f"   Error: {json.dumps(error_detail, indent=2)}")
                except:
                    print(f"   Response text: {response.text[:300]}")
                return False, {}

        except Exception as e:
            print(f"❌ FAILED - Exception: {str(e)}")
            return False, {}

    def test_admin_login(self):
        """Test login with production admin credentials"""
        print("=" * 60)
        print("🔐 AUTHENTICATION & BEARER TOKEN TESTS")
        print("=" * 60)
        
        success, response = self.run_test(
            "Admin Login (barrynapier@gmail.com / admin123)",
            "POST",
            "auth/login",
            200,
            data={"email": "barrynapier@gmail.com", "password": "admin123"}
        )
        if success and 'token' in response:
            self.admin_token = response['token']
            print(f"   ✅ Admin token acquired: {self.admin_token[:20]}...")
            print(f"   ✅ User role: {response.get('user', {}).get('role', 'unknown')}")
            return True
        print("   ❌ Failed to get admin token")
        return False

    def test_bearer_token_auth_me(self):
        """Test GET /api/auth/me with Authorization: Bearer header"""
        if not self.admin_token:
            print("❌ Skipping - no admin token")
            return False
        
        success, response = self.run_test(
            "Auth Me with Bearer Token",
            "GET",
            "auth/me",
            200,
            headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        return success

    def test_login_rate_limiting(self):
        """Test login rate limiting - 6th attempt should return 429"""
        print("\n🚫 LOGIN RATE LIMITING TEST")
        test_email = f"ratelimit{int(time.time())}@test.com"
        
        # Make 5 failed login attempts
        for i in range(1, 6):
            print(f"   Attempt {i}/5...")
            self.run_test(
                f"Rate Limit Login Attempt {i}",
                "POST",
                "auth/login",
                401,  # Should fail with invalid credentials
                data={"email": test_email, "password": "wrongpassword"},
                ignore_response_body=True
            )
            time.sleep(0.2)  # Brief pause
        
        # 6th attempt should be rate limited
        success, response = self.run_test(
            "Rate Limited Login (6th attempt)",
            "POST",
            "auth/login",
            429,  # Should be rate limited
            data={"email": test_email, "password": "wrongpassword"}
        )
        
        if success:
            print("   ✅ Rate limiting working correctly")
        return success

    def test_password_validation(self):
        """Test password validation - min 6 chars"""
        timestamp = int(time.time())
        
        success, response = self.run_test(
            "Register with short password (should fail)",
            "POST",
            "auth/register",
            400,  # Should fail
            data={
                "email": f"short{timestamp}@test.com",
                "password": "12345",  # Only 5 chars
                "name": "Test User"
            }
        )
        
        if success:
            print("   ✅ Password validation working - short password rejected")
        return success

    def test_rbac_admin_endpoints_without_auth(self):
        """Test RBAC - admin endpoints without authentication should return 401"""
        print("\n🛡️  RBAC - ADMIN ENDPOINTS WITHOUT AUTH")
        
        endpoints = [
            ("Admin Users", "GET", "admin/users"),
            ("Audit Logs", "GET", "audit/logs"),
            ("Integration Settings", "GET", "settings/integrations")
        ]
        
        all_passed = True
        for name, method, endpoint in endpoints:
            success, _ = self.run_test(
                f"RBAC - {name} without auth",
                method,
                endpoint,
                401  # Should require auth
            )
            all_passed = all_passed and success
        
        return all_passed

    def test_rbac_admin_endpoints_with_auth(self):
        """Test RBAC - admin endpoints WITH Bearer token should work"""
        if not self.admin_token:
            print("❌ Skipping - no admin token")
            return False
            
        print("\n🔓 RBAC - ADMIN ENDPOINTS WITH AUTH")
        
        endpoints = [
            ("Admin Users", "GET", "admin/users"),
            ("Audit Logs", "GET", "audit/logs"),
            ("Integration Settings", "GET", "settings/integrations")
        ]
        
        all_passed = True
        for name, method, endpoint in endpoints:
            success, response = self.run_test(
                f"RBAC - {name} with Bearer token",
                method,
                endpoint,
                200,
                headers={"Authorization": f"Bearer {self.admin_token}"},
                ignore_response_body=True
            )
            all_passed = all_passed and success
        
        return all_passed

    def test_automation_status(self):
        """Test automation status endpoint"""
        if not self.admin_token:
            print("❌ Skipping - no admin token")
            return False
            
        print("\n🤖 AUTOMATION SERVICE TESTS")
        
        success, response = self.run_test(
            "Automation Status",
            "GET",
            "automation/status",
            200,
            headers={"Authorization": f"Bearer {self.admin_token}"}
        )
        
        if success:
            automation = response.get('automation', {})
            print(f"   Running: {automation.get('running', False)}")
            
            inbox = automation.get('inbox_poller', {})
            print(f"   Inbox Poller Active: {inbox.get('active', False)}")
            print(f"   Gmail Connected: {inbox.get('gmail_connected', False)}")
            print(f"   Outlook Connected: {inbox.get('outlook_connected', False)}")
            
            sequence = automation.get('sequence_runner', {})
            print(f"   Sequence Runner Active: {sequence.get('active', False)}")
            print(f"   Active Sequences: {sequence.get('active_sequences', 0)}")
        
        return success

    def test_manual_automation_triggers(self):
        """Test manual automation trigger endpoints"""
        if not self.admin_token:
            print("❌ Skipping - no admin token")
            return False
        
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        
        # Test inbox processing trigger
        success1, response1 = self.run_test(
            "Manual Inbox Processing Trigger",
            "POST",
            "automation/trigger-inbox",
            200,
            headers=headers
        )
        
        # Test sequence runner trigger  
        success2, response2 = self.run_test(
            "Manual Sequence Runner Trigger", 
            "POST",
            "automation/trigger-sequences",
            200,
            headers=headers
        )
        
        return success1 and success2

    def test_existing_features_still_work(self):
        """Test that existing core features still work"""
        if not self.admin_token:
            print("❌ Skipping - no admin token")
            return False
            
        print("\n🔄 EXISTING FEATURES COMPATIBILITY")
        
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        
        # Test core endpoints
        endpoints = [
            ("Get Brands", "GET", "brands"),
            ("Get Leads", "GET", "leads"),
            ("Dashboard Stats", "GET", "dashboard/stats"),
            ("Get Templates", "GET", "templates"),
            ("Get Sequences", "GET", "sequences"),
            ("Pipeline Report", "GET", "reports/pipeline"),
            ("Activity Report", "GET", "reports/activity"),
            ("Notifications", "GET", "notifications")
        ]
        
        all_passed = True
        for name, method, endpoint in endpoints:
            success, _ = self.run_test(
                f"Legacy - {name}",
                method,
                endpoint,
                200,
                headers=headers,
                ignore_response_body=True
            )
            all_passed = all_passed and success
        
        return all_passed

    def test_ai_features_work(self):
        """Test that AI features still work with admin auth"""
        if not self.admin_token:
            print("❌ Skipping - no admin token")
            return False
            
        print("\n🧠 AI FEATURES WITH AUTH")
        
        headers = {"Authorization": f"Bearer {self.admin_token}"}
        
        # Test AI email analysis
        print("   ⏳ Testing AI email analysis (may take 10-15 seconds)...")
        success, response = self.run_test(
            "AI Email Analysis with Auth",
            "POST",
            "ai/analyze-email",
            200,
            data={
                "from_email": "test@franchise.com",
                "subject": "Franchise Inquiry",
                "body": "I'm interested in your franchise opportunity. I have restaurant experience and $200k to invest.",
                "brand_name": "TestBrand"
            },
            headers=headers,
            ignore_response_body=True
        )
        
        return success

def main():
    print("🚀 Production Hardening Tests for HyperLead CRM")
    print("=" * 80)
    print("Testing RBAC, Bearer Auth, Rate Limiting, Automation & Compatibility")
    print("=" * 80)
    
    tester = ProductionHardeningTester()
    
    # Test suite focusing on production hardening requirements
    test_functions = [
        # Core authentication & Bearer tokens
        tester.test_admin_login,
        tester.test_bearer_token_auth_me,
        
        # Security features
        tester.test_login_rate_limiting,
        tester.test_password_validation,
        
        # RBAC enforcement
        tester.test_rbac_admin_endpoints_without_auth,
        tester.test_rbac_admin_endpoints_with_auth,
        
        # Automation service
        tester.test_automation_status,
        tester.test_manual_automation_triggers,
        
        # Compatibility with existing features
        tester.test_existing_features_still_work,
        tester.test_ai_features_work,
    ]
    
    # Execute all tests
    for test_func in test_functions:
        try:
            test_func()
            time.sleep(0.5)  # Brief pause between tests
        except Exception as e:
            print(f"❌ Test {test_func.__name__} failed with exception: {str(e)}")
    
    # Final results
    print("\n" + "=" * 80)
    print("📊 PRODUCTION HARDENING TEST RESULTS")
    print("=" * 80)
    print(f"Tests Passed: {tester.tests_passed}/{tester.tests_run}")
    
    success_rate = (tester.tests_passed / tester.tests_run * 100) if tester.tests_run > 0 else 0
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 ALL PRODUCTION HARDENING TESTS PASSED!")
        print("✅ System ready for production deployment")
        return 0
    else:
        failed = tester.tests_run - tester.tests_passed
        print(f"⚠️  {failed} tests failed (Success rate: {success_rate:.1f}%)")
        if success_rate >= 80:
            print("✅ Most features working - minor issues to address")
        else:
            print("❌ Major issues found - needs attention before production")
        return 1

if __name__ == "__main__":
    sys.exit(main())