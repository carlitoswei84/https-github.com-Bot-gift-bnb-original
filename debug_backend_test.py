import requests
import json

def test_specific_endpoints():
    base_url = "https://live-rewards.preview.emergentagent.com"
    
    print("🔍 Testing specific failing endpoints...")
    
    # Test 1: GET /api/bot/config
    print("\n1. Testing GET /api/bot/config")
    try:
        response = requests.get(f"{base_url}/api/bot/config")
        print(f"Status: {response.status_code}")
        if response.status_code == 200:
            print(f"Response: {response.json()}")
        else:
            print(f"Error: {response.text}")
    except Exception as e:
        print(f"Exception: {e}")
    
    # Test 2: POST /api/rewards/claim
    print("\n2. Testing POST /api/rewards/claim")
    try:
        params = {
            "crypto_type": "BTC",
            "amount": 0.001,
            "host": "TestHost"
        }
        response = requests.post(f"{base_url}/api/rewards/claim", params=params)
        print(f"Status: {response.status_code}")
        if response.status_code == 200:
            print(f"Response: {response.json()}")
        else:
            print(f"Error: {response.text}")
    except Exception as e:
        print(f"Exception: {e}")
    
    # Test 3: POST /api/logs with proper data format
    print("\n3. Testing POST /api/logs")
    try:
        # Try with JSON body instead of params
        data = {
            "action": "test_action",
            "message": "Test log message",
            "crypto_type": "BTC",
            "amount": 0.001
        }
        response = requests.post(f"{base_url}/api/logs", json=data)
        print(f"Status: {response.status_code}")
        if response.status_code == 200:
            print(f"Response: {response.json()}")
        else:
            print(f"Error: {response.text}")
    except Exception as e:
        print(f"Exception: {e}")
    
    # Test 4: POST /api/logs with params (as in original test)
    print("\n4. Testing POST /api/logs with params")
    try:
        params = {
            "action": "test_action",
            "message": "Test log message",
            "crypto_type": "BTC",
            "amount": 0.001
        }
        response = requests.post(f"{base_url}/api/logs", params=params)
        print(f"Status: {response.status_code}")
        if response.status_code == 200:
            print(f"Response: {response.json()}")
        else:
            print(f"Error: {response.text}")
    except Exception as e:
        print(f"Exception: {e}")

if __name__ == "__main__":
    test_specific_endpoints()