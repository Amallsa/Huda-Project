"""
جلب بيانات المسجد الحرام من OpenStreetMap (Overpass API)
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
هذا السكريبت يجلب:
• جميع المباني داخل الحرم
• ممرات المشاة (footways, pedestrian ways)
• البوابات والمداخل
• المرافق (دورات مياه، مياه، إسعاف)
• النقاط المهمة
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
"""

import urllib.request
import urllib.parse
import json
import sys

# حدود منطقة الحرم (مربع المحيط بالحرم)
BOUNDS = {
    'south': 21.4190,
    'west': 39.8220,
    'north': 21.4275,
    'east': 39.8300
}

def fetch_overpass(query):
    """تنفيذ استعلام Overpass"""
    encoded_query = urllib.parse.quote(query)
    url = f"https://overpass-api.de/api/interpreter?data={encoded_query}"
    
    try:
        req = urllib.request.Request(
            url,
            headers={'User-Agent': 'Mozilla/5.0 (HudaApp/1.0)'}
        )
        with urllib.request.urlopen(req, timeout=60) as response:
            return json.loads(response.read().decode('utf-8'))
    except Exception as e:
        print(f"❌ خطأ: {e}")
        return None

def fetch_buildings():
    """جلب المباني داخل الحرم"""
    print("🏛️ جلب المباني...")
    query = f"""
[out:json][timeout:60];
(
  way["building"]["name"~"Masjid|Haram|Kaaba|م.|حرم"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  relation["building"]["name"~"Masjid|Haram|Kaaba"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
);
out body;
>;
out skel qt;
"""
    return fetch_overpass(query)

def fetch_pedestrian_ways():
    """جلب ممرات المشاة (الأهم للملاحة)"""
    print("🚶 جلب ممرات المشاة...")
    query = f"""
[out:json][timeout:60];
(
  way["highway"="footway"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  way["highway"="pedestrian"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  way["highway"="corridor"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  way["highway"="path"]["foot"="yes"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  way["highway"="steps"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
);
out body;
>;
out skel qt;
"""
    return fetch_overpass(query)

def fetch_gates():
    """جلب البوابات والمداخل"""
    print("🚪 جلب البوابات...")
    query = f"""
[out:json][timeout:60];
(
  node["entrance"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  node["barrier"="gate"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  way["entrance"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  node["name"~"Gate|Bab|باب"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
);
out body;
>;
out skel qt;
"""
    return fetch_overpass(query)

def fetch_amenities():
    """جلب المرافق (دورات مياه، مياه، إسعاف)"""
    print("🚻 جلب المرافق...")
    query = f"""
[out:json][timeout:60];
(
  node["amenity"="toilets"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  way["amenity"="toilets"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  node["amenity"="drinking_water"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  node["natural"="water"]["name"~"Zamzam|زمزم"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  node["amenity"="clinic"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  node["amenity"="hospital"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  node["emergency"="defibrillator"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
);
out body;
>;
out skel qt;
"""
    return fetch_overpass(query)

def fetch_important_points():
    """جلب النقاط المهمة (الكعبة، مقام إبراهيم، etc)"""
    print("⭐ جلب النقاط المهمة...")
    query = f"""
[out:json][timeout:60];
(
  node["name"~"Kaaba|Ka'ba|Kabah|الكعبة"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  node["name"~"Maqam Ibrahim|مقام إبراهيم"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  node["name"~"Safa|الصفا"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  node["name"~"Marwa|المروة"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  node["name"~"Mataf|المطاف"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  node["name"~"Masa'a|المسعى"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  node["name"~"Zamzam|زمزم"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
  node["name"~"Hijr|Hateem|الحجر|حجر"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
);
out body;
>;
out skel qt;
"""
    return fetch_overpass(query)

def fetch_all_roads():
    """جلب جميع الطرق والشوارع"""
    print("🛣️ جلب الطرق...")
    query = f"""
[out:json][timeout:60];
(
  way["highway"]({BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']});
);
out body;
>;
out skel qt;
"""
    return fetch_overpass(query)

def fetch_detailed_pedestrian():
    """جلب تفاصيل دقيقة للمشاة"""
    print("🚶‍♂️ جلب تفاصيل ممرات المشاة...")
    query = f"""
[out:json][timeout:60][bbox:{BOUNDS['south']},{BOUNDS['west']},{BOUNDS['north']},{BOUNDS['east']}];
(
  way["highway"="footway"];
  way["highway"="pedestrian"];
  way["highway"="corridor"];
  way["highway"="steps"];
);
out body geom;
>;
out skel qt;
"""
    return fetch_overpass(query)

def save_data(data, filename):
    """حفظ البيانات في ملف JSON"""
    with open(filename, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    print(f"✅ حفظ: {filename} ({len(data.get('elements', []))} عنصر)")

def main():
    print("=" * 60)
    print("جلب بيانات المسجد الحرام من OpenStreetMap")
    print("=" * 60)
    
    # جلب جميع البيانات
    datasets = {
        'haram_pedestrian.json': fetch_pedestrian_ways,
        'haram_gates.json': fetch_gates,
        'haram_amenities.json': fetch_amenities,
        'haram_points.json': fetch_important_points,
        'haram_buildings.json': fetch_buildings,
        'haram_roads.json': fetch_all_roads,
    }
    
    for filename, fetch_func in datasets.items():
        data = fetch_func()
        if data:
            save_data(data, filename)
        print()
    
    # جلب التفاصيل الدقيقة للمشاة (مع geometry كامل)
    print("🎯 جلب البيانات التفصيلية (قد تستغرق وقتًا)...")
    detailed = fetch_detailed_pedestrian()
    if detailed:
        save_data(detailed, 'haram_pedestrian_detailed.json')
    
    print("=" * 60)
    print("✅ اكتمل جلب البيانات!")
    print("=" * 60)
    print("\n📁 الملفات المنشأة:")
    for fname in datasets.keys():
        print(f"  • {fname}")
    print("  • haram_pedestrian_detailed.json")
    print("\n💡 يمكنك الآن معالجة هذه البيانات وتحويلها إلى Nodes/Edges")

if __name__ == "__main__":
    main()
