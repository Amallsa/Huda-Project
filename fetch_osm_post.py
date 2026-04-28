"""
جلب بيانات الحرم من Overpass API باستخدام POST
"""

import urllib.request
import json
import urllib.parse

BOUNDS = "21.419,39.822,21.427,39.830"

def fetch_post(query_name, query_body):
    """تنفيذ استعلام باستخدام POST"""
    print(f"📥 {query_name}...")
    
    url = "https://overpass-api.de/api/interpreter"
    data = urllib.parse.urlencode({'data': query_body}).encode('utf-8')
    
    try:
        req = urllib.request.Request(url, data=data, method='POST')
        req.add_header('User-Agent', 'Mozilla/5.0 (HudaApp/1.0)')
        req.add_header('Accept', 'application/json')
        req.add_header('Content-Type', 'application/x-www-form-urlencoded')
        
        with urllib.request.urlopen(req, timeout=120) as resp:
            result = json.loads(resp.read().decode('utf-8'))
            count = len(result.get('elements', []))
            print(f"  ✅ تم جلب {count} عنصر")
            return result
    except Exception as e:
        print(f"  ❌ خطأ: {e}")
        return None

# ───────────────────────────────────────────────────────────────
# استعلام ممرات المشاة (الأهم)
# ───────────────────────────────────────────────────────────────
query1 = f"""[out:json][timeout:120];
(
  way["highway"="footway"]({BOUNDS});
  way["highway"="pedestrian"]({BOUNDS});
);
out body geom;
>;
out skel qt;"""

data1 = fetch_post("ممرات المشاة", query1)
if data1:
    with open('osm_footways.json', 'w', encoding='utf-8') as f:
        json.dump(data1, f, ensure_ascii=False, indent=2)
    print("  💾 osm_footways.json\n")

# ───────────────────────────────────────────────────────────────
# استعلام البوابات
# ───────────────────────────────────────────────────────────────
query2 = f"""[out:json][timeout:60];
(
  node["name"~"King Abdulaziz Gate|King Fahd Gate|Umrah Gate|Bab"]({BOUNDS});
  node["entrance"]({BOUNDS});
);
out body;
>;
out skel qt;"""

data2 = fetch_post("البوابات", query2)
if data2:
    with open('osm_gates.json', 'w', encoding='utf-8') as f:
        json.dump(data2, f, ensure_ascii=False, indent=2)
    print("  💾 osm_gates.json\n")

# ───────────────────────────────────────────────────────────────
# استعلام المرافق
# ───────────────────────────────────────────────────────────────
query3 = f"""[out:json][timeout:60];
(
  node["amenity"="toilets"]({BOUNDS});
  node["amenity"="drinking_water"]({BOUNDS});
  node["amenity"="fountain"]({BOUNDS});
);
out body;
>;
out skel qt;"""

data3 = fetch_post("المرافق", query3)
if data3:
    with open('osm_amenities.json', 'w', encoding='utf-8') as f:
        json.dump(data3, f, ensure_ascii=False, indent=2)
    print("  💾 osm_amenities.json\n")

print("✅ اكتمل!")
