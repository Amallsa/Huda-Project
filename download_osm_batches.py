"""
جلب بيانات OSM للحرم على دفعات صغيرة - تحميل مباشر
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
هذا السكربت يقسم المنطقة لمربعات صغيرة ويجلب البيانات تدريجياً
"""

import urllib.request
import urllib.parse
import json
import time
import os

# إنشاء مجلد للبيانات
DATA_DIR = "osm_data"
os.makedirs(DATA_DIR, exist_ok=True)

# تقسيم منطقة الحرم لمربعات صغيرة (شبكة 2x2)
BOUNDS_BATCHES = [
    # المربع 1: الجنوب الغربي (باب عبدالعزيز، باب فهد)
    {"name": "sw", "south": 21.420, "west": 39.823, "north": 21.423, "east": 39.825},
    # المربع 2: الجنوب الشرقي
    {"name": "se", "south": 21.420, "west": 39.825, "north": 21.423, "east": 39.827},
    # المربع 3: الشمال الغربي (الكعبة، المطاف)
    {"name": "nw", "south": 21.423, "west": 39.823, "north": 21.426, "east": 39.825},
    # المربع 4: الشمال الشرقي (المسعى، الصفا، المروة)
    {"name": "ne", "south": 21.423, "west": 39.825, "north": 21.427, "east": 39.829},
]

ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://lz4.overpass-api.de/api/interpreter",
    "https://z.overpass-api.de/api/interpreter",
]

def fetch_with_retry(query, max_retries=3):
    """محاولة الجلب من endpoints مختلفة"""
    for endpoint in ENDPOINTS:
        for attempt in range(max_retries):
            try:
                data = urllib.parse.urlencode({'data': query}).encode()
                req = urllib.request.Request(endpoint, data=data, method='POST')
                req.add_header('User-Agent', 'Mozilla/5.0 (HudaApp/1.0)')
                req.add_header('Accept', 'application/json')
                
                with urllib.request.urlopen(req, timeout=60) as resp:
                    return json.loads(resp.read().decode('utf-8'))
                    
            except Exception as e:
                print(f"  ⚠️ {endpoint} محاولة {attempt+1}: {e}")
                time.sleep(2)
    
    return None

def fetch_footways_batch(batch):
    """جلب ممرات المشاة لمربع واحد"""
    b = batch
    query = f"""[out:json][timeout:60];
(
  way["highway"="footway"]({b['south']},{b['west']},{b['north']},{b['east']});
  way["highway"="pedestrian"]({b['south']},{b['west']},{b['north']},{b['east']});
);
out body geom;
>;
out skel qt;"""
    
    print(f"🚶 جلب ممرات المشاة - {b['name']}...")
    return fetch_with_retry(query)

def fetch_gates_batch(batch):
    """جلب البوابات لمربع واحد"""
    b = batch
    query = f"""[out:json][timeout:60];
(
  node["entrance"]({b['south']},{b['west']},{b['north']},{b['east']});
);
out body;
>;
out skel qt;"""
    
    print(f"🚪 جلب البوابات - {b['name']}...")
    return fetch_with_retry(query)

def fetch_amenities_batch(batch):
    """جلب المرافق لمربع واحد"""
    b = batch
    query = f"""[out:json][timeout:60];
(
  node["amenity"="toilets"]({b['south']},{b['west']},{b['north']},{b['east']});
  node["amenity"="drinking_water"]({b['south']},{b['west']},{b['north']},{b['east']});
);
out body;
>;
out skel qt;"""
    
    print(f"🚻 جلب المرافق - {b['name']}...")
    return fetch_with_retry(query)

def fetch_important_nodes():
    """جلب النقاط المهمة الرئيسية (منطقة الكعبة فقط)"""
    query = """[out:json][timeout:60];
(
  node["name"~"Kaaba|كعبة"](21.422,39.826,21.423,39.827);
  node["name"~"Safa|صفا"](21.424,39.826,21.425,39.827);
  node["name"~"Marwa|مروة"](21.425,39.826,21.427,39.827);
);
out body;
>;
out skel qt;"""
    
    print(f"⭐ جلب النقاط المهمة...")
    return fetch_with_retry(query)

def main():
    print("=" * 60)
    print("جلب بيانات الحرم - نظام الدفعات الصغيرة")
    print("=" * 60)
    
    all_footways = {"elements": []}
    all_gates = {"elements": []}
    all_amenities = {"elements": []}
    
    # جلب البيانات من كل مربع
    for batch in BOUNDS_BATCHES:
        print(f"\n📦 معالجة المربع: {batch['name'].upper()}")
        print("-" * 40)
        
        # ممرات المشاة
        data = fetch_footways_batch(batch)
        if data and 'elements' in data:
            all_footways['elements'].extend(data['elements'])
            print(f"  ✅ {len(data['elements'])} عنصر")
        time.sleep(1)
        
        # البوابات
        data = fetch_gates_batch(batch)
        if data and 'elements' in data:
            all_gates['elements'].extend(data['elements'])
            print(f"  ✅ {len(data['elements'])} عنصر")
        time.sleep(1)
        
        # المرافق
        data = fetch_amenities_batch(batch)
        if data and 'elements' in data:
            all_amenities['elements'].extend(data['elements'])
            print(f"  ✅ {len(data['elements'])} عنصر")
        time.sleep(1)
    
    # جلب النقاط المهمة
    print(f"\n⭐ النقاط المهمة الرئيسية:")
    important = fetch_important_nodes()
    if important and 'elements' in important:
        print(f"  ✅ {len(important['elements'])} نقطة")
    
    # حفظ البيانات
    print("\n" + "=" * 60)
    print("💾 حفظ البيانات...")
    
    with open(f"{DATA_DIR}/footways_all.json", 'w', encoding='utf-8') as f:
        json.dump(all_footways, f, ensure_ascii=False, indent=2)
    print(f"  ✅ footways_all.json: {len(all_footways['elements'])} عنصر")
    
    with open(f"{DATA_DIR}/gates_all.json", 'w', encoding='utf-8') as f:
        json.dump(all_gates, f, ensure_ascii=False, indent=2)
    print(f"  ✅ gates_all.json: {len(all_gates['elements'])} عنصر")
    
    with open(f"{DATA_DIR}/amenities_all.json", 'w', encoding='utf-8') as f:
        json.dump(all_amenities, f, ensure_ascii=False, indent=2)
    print(f"  ✅ amenities_all.json: {len(all_amenities['elements'])} عنصر")
    
    if important:
        with open(f"{DATA_DIR}/important_nodes.json", 'w', encoding='utf-8') as f:
            json.dump(important, f, ensure_ascii=False, indent=2)
        print(f"  ✅ important_nodes.json: {len(important.get('elements', []))} عنصر")
    
    print("\n" + "=" * 60)
    print("✅ اكتمل التحميل!")
    print(f"📁 البيانات في: ./{DATA_DIR}/")
    print("=" * 60)

if __name__ == "__main__":
    main()
