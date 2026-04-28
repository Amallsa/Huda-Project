import urllib.request
import urllib.parse

# نجرب استعلام أبسط بصيغة مختلفة
query = '[out:json][timeout:25];node(21.42,39.82,21.43,39.83)[name="King Abdulaziz Gate"];out;'

url = 'https://lz4.overpass-api.de/api/interpreter'  # endpoint بديل
data = urllib.parse.urlencode({'data': query}).encode()

req = urllib.request.Request(url, data=data, method='POST')
req.add_header('User-Agent', 'Mozilla/5.0 (compatible; HudaApp/1.0)')
req.add_header('Accept', 'application/json')

try:
    r = urllib.request.urlopen(req, timeout=30)
    result = r.read().decode()
    print("✅ lz4 نجح!")
    print(result[:500])
except Exception as e:
    print(f"❌ lz4 فشل: {e}")
    
    # نجرب endpoint ثالث
    url2 = 'https://z.overpass-api.de/api/interpreter'
    req2 = urllib.request.Request(url2, data=data, method='POST')
    req2.add_header('User-Agent', 'Mozilla/5.0')
    req2.add_header('Accept', 'application/json')
    
    try:
        r2 = urllib.request.urlopen(req2, timeout=30)
        result2 = r2.read().decode()
        print("✅ z نجح!")
        print(result2[:500])
    except Exception as e2:
        print(f"❌ z فشل: {e2}")
