import urllib.request
import urllib.parse

# استعلام بسيط جداً - كل العقد في مربع صغير
query = '[out:json];node(21.422,39.826,21.423,39.827);out 3;'
url = 'https://overpass-api.de/api/interpreter'

data = urllib.parse.urlencode({'data': query}).encode()
req = urllib.request.Request(url, data=data, method='POST')
req.add_header('User-Agent', 'Mozilla/5.0')
req.add_header('Accept', '*/*')
req.add_header('Content-Type', 'application/x-www-form-urlencoded')

try:
    r = urllib.request.urlopen(req, timeout=30)
    result = r.read().decode()
    print('✅ نجح!')
    print(result[:800])
except Exception as e:
    print(f'❌ فشل: {e}')
    code = getattr(e, 'code', 'N/A')
    reason = getattr(e, 'reason', 'N/A')
    print(f'كود الخطأ: {code}')
    print(f'السبب: {reason}')
    
    # نجرب معرفة هل الموقع يعمل
    try:
        test = urllib.request.urlopen('https://overpass-api.de/', timeout=10)
        print(f'الموقع يستجيب: {test.status}')
    except Exception as e2:
        print(f'الموقع لا يستجيب: {e2}')
