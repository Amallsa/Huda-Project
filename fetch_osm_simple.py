"""
جلب بيانات الحرم من Overpass API - النسخة المبسطة
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
"""

import urllib.request
import json
import urllib.parse

BOUNDS = "21.419,39.822,21.427,39.830"

def fetch(query_name, query_body):
    """تنفيذ استعلام"""
    print(f"📥 {query_name}...")
    
    # ترميز الاستعلام
    encoded = urllib.parse.quote(query_body)
    url = f"https://overpass-api.de/api/interpreter?data={encoded}"
    
    try:
        req = urllib.request.Request(url)
        req.add_header('User-Agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36')
        req.add_header('Accept', 'application/json')
        
        with urllib.request.urlopen(req, timeout=120) as resp:
            data = json.loads(resp.read().decode('utf-8'))
            count = len(data.get('elements', []))
            print(f"  ✅ تم جلب {count} عنصر")
            return data
    except Exception as e:
        print(f"  ❌ خطأ: {e}")
        return None

# ───────────────────────────────────────────────────────────────
# 1. ممرات المشاة (الأهم للملاحة)
# ───────────────────────────────────────────────────────────────
query_pedestrian = """[out:json][timeout:120];(
way["highway"="footway"](""" + BOUNDS + """);
way["highway"="pedestrian"](""" + BOUNDS + """);
way["highway"="corridor"](""" + BOUNDS + """);
way["highway"="steps"](""" + BOUNDS + """);
);out body geom;>;out skel qt;"""

data_pedestrian = fetch("ممرات المشاة", query_pedestrian)
if data_pedestrian:
    with open('haram_footways.json', 'w', encoding='utf-8') as f:
        json.dump(data_pedestrian, f, ensure_ascii=False, indent=2)
    print("  💾 حفظ: haram_footways.json\n")

# ───────────────────────────────────────────────────────────────
# 2. البوابات
# ───────────────────────────────────────────────────────────────
query_gates = """[out:json][timeout:60];(
node["entrance"](""" + BOUNDS + """);
node["barrier"="gate"](""" + BOUNDS + """);
node["name"~"Bab|باب|Gate|Entrance"](""" + BOUNDS + """);
);out body;>;out skel qt;"""

data_gates = fetch("البوابات", query_gates)
if data_gates:
    with open('haram_gates_osm.json', 'w', encoding='utf-8') as f:
        json.dump(data_gates, f, ensure_ascii=False, indent=2)
    print("  💾 حفظ: haram_gates_osm.json\n")

# ───────────────────────────────────────────────────────────────
# 3. المرافق (دورات مياه، مياه)
# ───────────────────────────────────────────────────────────────
query_amenities = """[out:json][timeout:60];(
node["amenity"="toilets"](""" + BOUNDS + """);
way["amenity"="toilets"](""" + BOUNDS + """);
node["amenity"="drinking_water"](""" + BOUNDS + """);
node["amenity"="fountain"](""" + BOUNDS + """);
);out body;>;out skel qt;"""

data_amenities = fetch("المرافق", query_amenities)
if data_amenities:
    with open('haram_amenities_osm.json', 'w', encoding='utf-8') as f:
        json.dump(data_amenities, f, ensure_ascii=False, indent=2)
    print("  💾 حفظ: haram_amenities_osm.json\n")

# ───────────────────────────────────────────────────────────────
# 4. النقاط المهمة
# ───────────────────────────────────────────────────────────────
query_points = """[out:json][timeout:60];(
node["name"~"Kaaba|كعبة"](""" + BOUNDS + """);
node["name"~"Safa|صفا"](""" + BOUNDS + """);
node["name"~"Marwa|مروة"](""" + BOUNDS + """);
node["name"~"Mataf|مطاف"](""" + BOUNDS + """);
node["name"~"Zamzam|زمزم"](""" + BOUNDS + """);
node["name"~"Hijr|حجر"](""" + BOUNDS + """);
node["name"~"Ibrahim|إبراهيم"](""" + BOUNDS + """);
);out body;>;out skel qt;"""

data_points = fetch("النقاط المهمة", query_points)
if data_points:
    with open('haram_points_osm.json', 'w', encoding='utf-8') as f:
        json.dump(data_points, f, ensure_ascii=False, indent=2)
    print("  💾 حفظ: haram_points_osm.json\n")

print("=" * 50)
print("✅ اكتمل!")
print("📁 الملفات:")
print("  • haram_footways.json - ممرات المشاة مع geometry كامل")
print("  • haram_gates_osm.json - البوابات")
print("  • haram_amenities_osm.json - المرافق")
print("  • haram_points_osm.json - النقاط المهمة")
print("=" * 50)
