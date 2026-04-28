import urllib.request
import json

# البحث عن بوابات الحرم في OSM
queries = [
    # King Abdulaziz Gate
    '[out:json];node["name"="King Abdulaziz Gate"](around:1000,21.4224,39.8262);out;',
    # Gate 1
    '[out:json];node["ref"="1"]["name"~"Abdulaziz"](around:1000,21.4224,39.8262);out;',
    # King Fahd Gate  
    '[out:json];node["name"="King Fahd Gate"](around:1000,21.4224,39.8262);out;',
    # Gate 79
    '[out:json];node["ref"="79"](around:1000,21.4224,39.8262);out;',
]

for q in queries:
    url = f'https://overpass-api.de/api/interpreter?data={urllib.parse.quote(q)}'
    try:
        req = urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0'})
        r = urllib.request.urlopen(req, timeout=15)
        d = json.load(r)
        for e in d.get('elements', []):
            tags = e.get('tags', {})
            name = tags.get('name', '')
            ref = tags.get('ref', '')
            if name or ref:
                print(f"ID {e.get('id')}: {e.get('lat')}, {e.get('lon')} | Name: {name} | Ref: {ref}")
    except Exception as ex:
        print(f'Error for {q[:50]}: {ex}')

print("\n--- All Gates Search ---")
# البحث عن أي node مع ref 1-100 في منطقة الحرم
q = '[out:json];node["ref"~"^(1|5|11|45|62|79)$"](21.419,39.822,21.427,39.830);out;'
url = f'https://overpass-api.de/api/interpreter?data={urllib.parse.quote(q)}'
try:
    req = urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0'})
    r = urllib.request.urlopen(req, timeout=15)
    d = json.load(r)
    for e in d.get('elements', []):
        tags = e.get('tags', {})
        name = tags.get('name', '')
        ref = tags.get('ref', '')
        print(f"Gate {ref}: {e.get('lat')}, {e.get('lon')} | {name}")
except Exception as ex:
    print(f'Error: {ex}')
