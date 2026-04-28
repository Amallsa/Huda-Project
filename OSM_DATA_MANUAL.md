# جلب بيانات OSM يدوياً - بديل عن API

## ❌ المشكلة: Overpass API لا يستجيب (HTTP 406)

يبدو أن هناك حظر IP أو مشكلة في الوصول إلى overpass-api.de من هذا الجهاز.

## ✅ البدائل:

### 1. التحميل اليدوي من Overpass Turbo (الأسهل)

1. افتح: https://overpass-turbo.eu/
2. انسخ هذا الاستعلام في المربع:

```overpassql
[out:json];

// حدود الحرم
{{bbox=21.419,39.822,21.427,39.830}}

// جلب ممرات المشاة
(
  way["highway"="footway"];
  way["highway"="pedestrian"];
  way["highway"="corridor"];
  way["highway"="steps"];
);

// جلب البوابات
node["entrance"];
node["name"~"Gate|Bab|باب"];

// جلب المرافق
node["amenity"="toilets"];
node["amenity"="drinking_water"];

out body geom;
>;
out skel qt;
```

3. اضغط "Run" ▶️
4. بعد ما يظهر النتيجة على الخريطة:
   - اضغط "Export" 📤
   - اختر "Download as JSON"
5. احفظ الملف باسم `haram_osm_data.json`
6. ضعه في مجلد المشروع

---

### 2. استخدام موقع بديل: overpass-turbo.eu

موقع overpass-turbo.eu يعمل بنفس API لكن واجهته أسهل.

**الخطوات:**
1. اذهب إلى: https://overpass-turbo.eu/
2. ابحث عن "Masjid al-Haram" في مربع البحث
3. اكتب هذا الاستعلام:

```overpassql
[out:json][timeout:60];

// ممرات المشاة
(
  way["highway"="footway"](21.419,39.822,21.427,39.830);
  way["highway"="pedestrian"](21.419,39.822,21.427,39.830);
);
out body geom;

// البوابات
node["entrance"](21.419,39.822,21.427,39.830);
out body;

// المرافق  
node["amenity"="toilets"](21.419,39.822,21.427,39.830);
node["amenity"="drinking_water"](21.419,39.822,21.427,39.830);
out body;
```

4. اضغط "Run"
5. اضغط "Export" → "Download as JSON"

---

### 3. استخدام `requests` بدل `urllib` (قد يعمل)

إذا تبي أجرب مكتبة `requests` بدل `urllib`:

```bash
pip install requests
```

```python
import requests

query = '[out:json];node(21.422,39.826,21.423,39.827);out;'
url = 'https://overpass-api.de/api/interpreter'

response = requests.post(url, data={'data': query}, timeout=30)
print(response.json())
```

---

### 4. تحميل بيانات HAR من خرائط Google

1. افتح Google Maps: https://maps.google.com
2. ابحث عن "Masjid al-Haram"
3. افتح DevTools (F12) → Network tab
4. شغّل الخريطة وحركها في منطقة الحرم
5. ابحث عن طلبات XHR/Fetch لملفات `.pb` أو `.json`
6. احفظ الـ Response (بيانات الخريطة)

---

## 📂 الهيكل المطلوب للبيانات

بعد جلب البيانات، نحتاج تحويلها لهذا الهيكل:

```json
{
  "nodes": [
    {
      "id": "GATE_01",
      "name_ar": "باب الملك عبدالعزيز",
      "name_en": "King Abdulaziz Gate",
      "lat": 21.420118,
      "lng": 39.823973,
      "floor": 0,
      "type": "gate"
    }
  ],
  "edges": [
    {
      "from": "GATE_01",
      "to": "PLAZA_WEST",
      "distance_m": 80,
      "via": [[39.8242, 21.4205], [39.8245, 21.4208]]
    }
  ]
}
```

---

## 🎯 الاقتراح العملي

بما أن الـ API لا يعمل، **الحل الأفضل** هو:

1. استخدم **Overpass Turbo** (الرابط أعلاه)
2. صدّر البيانات يدوياً
3. سأكتب لك سكربت يحول البيانات إلى Nodes/Edges

هل تبي تجرب Overpass Turbo الآن؟
