import urllib.request
import urllib.parse

# استعلام بسيط
query = '[out:json];node[name="King Abdulaziz Gate"](21.42,39.82,21.43,39.83);out;'

url = 'https://overpass-api.de/api/interpreter'
data = urllib.parse.urlencode({'data': query}).encode()

req = urllib.request.Request(url, data=data, method='POST')
req.add_header('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36')
req.add_header('Accept', 'application/json')
req.add_header('Content-Type', 'application/x-www-form-urlencoded; charset=UTF-8')

try:
    r = urllib.request.urlopen(req, timeout=30)
    result = r.read().decode()
    print("✅ نجح!")
    print(result[:500])
except Exception as e:
    print(f"❌ خطأ: {e}")
    print(f"السبب: {getattr(e, 'reason', 'unknown')}")
    print(f"الكود: {getattr(e, 'code', 'unknown')}")
