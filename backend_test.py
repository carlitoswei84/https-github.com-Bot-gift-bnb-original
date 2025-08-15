import requests
import sys
import json
from datetime import datetime

class BinanceRewardsAPITester:
    def __init__(self, base_url="https://live-rewards.preview.emergentagent.com"):
        self.base_url = base_url
        self.tests_run = 0
        self.tests_passed = 0

    def run_test(self, name, method, endpoint, expected_status, data=None, params=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}"
        headers = {'Content-Type': 'application/json'}

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=headers, params=params)
            elif method == 'POST':
                if data:
                    response = requests.post(url, json=data, headers=headers, params=params)
                else:
                    response = requests.post(url, headers=headers, params=params)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    print(f"   Response: {json.dumps(response_data, indent=2, default=str)[:200]}...")
                except:
                    print(f"   Response: {response.text[:200]}...")
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"   Response: {response.text[:200]}...")

            return success, response.json() if response.headers.get('content-type', '').startswith('application/json') else response.text

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_health_check(self):
        """Test health endpoint"""
        return self.run_test("Health Check", "GET", "api/health", 200)

    def test_get_bot_config(self):
        """Test getting bot configuration"""
        return self.run_test("Get Bot Config", "GET", "api/bot/config", 200)

    def test_update_bot_config(self):
        """Test updating bot configuration"""
        config_data = {
            "is_active": True,
            "detection_speed": 1500,
            "auto_close_delay": 4,
            "enabled_cryptos": ["BTC", "ETH", "BNB"]
        }
        return self.run_test("Update Bot Config", "POST", "api/bot/config", 200, data=config_data)

    def test_claim_reward(self):
        """Test claiming a reward"""
        params = {
            "crypto_type": "BTC",
            "amount": 0.001,
            "host": "TestHost"
        }
        return self.run_test("Claim Reward", "POST", "api/rewards/claim", 200, params=params)

    def test_get_rewards(self):
        """Test getting all rewards"""
        return self.run_test("Get Rewards", "GET", "api/rewards", 200)

    def test_get_rewards_stats(self):
        """Test getting reward statistics"""
        return self.run_test("Get Rewards Stats", "GET", "api/rewards/stats", 200)

    def test_add_log(self):
        """Test adding a log entry"""
        params = {
            "action": "test_action",
            "message": "Test log message",
            "crypto_type": "BTC",
            "amount": 0.001
        }
        return self.run_test("Add Log", "POST", "api/logs", 200, params=params)

    def test_get_logs(self):
        """Test getting logs"""
        return self.run_test("Get Logs", "GET", "api/logs", 200)

    def test_get_logs_with_limit(self):
        """Test getting logs with limit"""
        params = {"limit": 10}
        return self.run_test("Get Logs with Limit", "GET", "api/logs", 200, params=params)

def main():
    print("🚀 Starting Binance Rewards Auto Claimer API Tests")
    print("=" * 60)
    
    tester = BinanceRewardsAPITester()
    
    # Test sequence
    test_functions = [
        tester.test_health_check,
        tester.test_get_bot_config,
        tester.test_update_bot_config,
        tester.test_claim_reward,
        tester.test_get_rewards,
        tester.test_get_rewards_stats,
        tester.test_add_log,
        tester.test_get_logs,
        tester.test_get_logs_with_limit
    ]
    
    # Run all tests
    for test_func in test_functions:
        try:
            test_func()
        except Exception as e:
            print(f"❌ Test failed with exception: {str(e)}")
    
    # Print final results
    print("\n" + "=" * 60)
    print(f"📊 Final Results: {tester.tests_passed}/{tester.tests_run} tests passed")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 All tests passed!")
        return 0
    else:
        print("⚠️  Some tests failed. Check the output above for details.")
        return 1

if __name__ == "__main__":
    sys.exit(main())