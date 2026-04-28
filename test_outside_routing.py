#!/usr/bin/env python3
"""
اختبار الملاحة من خارج الحرم إلى داخله
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
"""

import sys
import os

# Setup paths
script_dir = os.path.dirname(os.path.abspath(__file__))
backend_dir = os.path.join(script_dir, 'backend')
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from backend.routing.graph_data import NODES, EDGES, NODE_MAP, POI_ALIAS
from backend.routing.engine import engine

def print_header(title):
    print(f"\n{'='*70}")
    print(f"  {title}")
    print(f"{'='*70}")

def test_outside_to_inside():
    """اختبار مسارات من خارج الحرم إلى داخله"""
    print_header("🚪 اختبار: من خارج الحرم → إلى داخل الحرم")
    
    # نقاط خارج الحرم (مواقع افتراضية للفنادق/الشوارع القريبة)
    outside_points = [
        ("موقف حافلات العمرة", 21.419000, 39.821500, 0),
        ("فندق مكة هيلتون", 21.419500, 39.822000, 0),
        ("شارع أجياد", 21.419800, 39.827500, 0),
        ("ساحة الكعبة الخارجية", 21.421000, 39.823000, 0),
        ("جهة الحفائر", 21.418500, 39.824000, 0),
    ]
    
    destinations = [
        ("الكعبة", "KAABA"),
        ("المطاف الأرضي", "MATAF_N"),
        ("باب الملك فهد", "GATE_79_FAHD"),
        ("الصفا", "SAFA"),  # Will be resolved via POI_ALIAS
    ]
    
    for dest_name, dest_id in destinations:
        print(f"\n📍 الوجهة: {dest_name}")
        print(f"{'─'*50}")
        
        # Resolve alias to node_id
        node_id = POI_ALIAS.get(dest_id, dest_id)
        dest_node = NODE_MAP.get(node_id)
        if not dest_node:
            print(f"  ❌ الوجهة غير موجودة: {dest_id} (resolved: {node_id})")
            continue
        
        for point_name, lat, lng, floor in outside_points:
            # Calculate route from outside point to destination
            result = engine.route(lat, lng, floor, dest_id)
            
            if result and result.steps:
                dist = result.total_dist_m
                time_min = result.total_time_s / 60
                steps_count = len(result.steps)
                
                # Determine if route is realistic
                if dist > 500:
                    status = "⚠️ بعيد (يفوق 500م)"
                elif dist > 100:
                    status = "✅ مسار واقعي"
                elif dist > 0:
                    status = "✅ قريب جداً"
                else:
                    status = "❌ لا يوجد مسار"
                
                print(f"  من {point_name}:")
                print(f"    المسافة: {dist:.0f}م | الوقت: {time_min:.1f}د | الخطوات: {steps_count} | {status}")
                
                # Show first 2 steps
                if result.steps:
                    print(f"    الخطوة 1: {result.steps[0].instruction[:50]}...")
            else:
                print(f"  ❌ من {point_name}: لا يوجد مسار")

def test_gate_to_kaaba_walking():
    """اختبار المشي من كل باب إلى الكعبة"""
    print_header("🚶 اختبار: مشي من الأبواب إلى الكعبة")
    
    gates = [
        ("GATE_01_ABDULAZIZ", "باب الملك عبدالعزيز"),
        ("GATE_79_FAHD", "باب الملك فهد"),
        ("GATE_62_UMRA", "باب العمرة"),
        ("GATE_45_FATH", "باب الفتح"),
        ("GATE_11_SAFA", "باب الصفا"),
    ]
    
    print(f"\n📊 مقارنة المسافات من الأبواب إلى الكعبة:")
    print(f"{'─'*70}")
    print(f"{'الباب':<25} {'المسافة':<15} {'الوقت':<15} {'تقييم':<15}")
    print(f"{'─'*70}")
    
    for gate_id, gate_name in gates:
        result = engine.route_nodes(gate_id, "KAABA")
        
        if result and result.steps:
            dist = result.total_dist_m
            time_min = result.total_time_s / 60
            
            # Realistic distance check
            if 50 <= dist <= 300:
                rating = "✅ واقعي"
            elif dist < 50:
                rating = "⚠️ قريب جداً"
            elif dist > 500:
                rating = "❌ بعيد جداً"
            else:
                rating = "⚠️ غير مأكد"
            
            print(f"{gate_name:<25} {dist:>6.0f}م{'':<8} {time_min:>5.1f}د{'':<8} {rating}")
        else:
            print(f"{gate_name:<25} {'❌ لا يوجد مسار':<50}")

def test_tawaf_paths():
    """اختبار مسارات الطواف الكاملة"""
    print_header("🕋 اختبار: مسارات الطواف حول الكعبة")
    
    # Tawaf path: Start at Black Stone (Hajar Aswad area)
    # Walk around the Kaaba counter-clockwise
    
    print("\n🔄 مسار الطواف (عكس عقارب الساعة):")
    print(f"{'─'*50}")
    
    tawaf_points = [
        ("MATAF_NE", "شمال شرق (بداية)"),
        ("MATAF_E", "شرق"),
        ("MATAF_SE", "جنوب شرق"),
        ("MATAF_S", "جنوب"),
        ("MATAF_SW", "جنوب غرب"),
        ("MATAF_W", "غرب"),
        ("MATAF_NW", "شمال غرب"),
        ("MATAF_N", "شمال"),
    ]
    
    total_tawaf_dist = 0
    for i in range(len(tawaf_points) - 1):
        from_id, from_name = tawaf_points[i]
        to_id, to_name = tawaf_points[i + 1]
        
        result = engine.route_nodes(from_id, to_id)
        if result and result.steps:
            dist = result.total_dist_m
            total_tawaf_dist += dist
            print(f"  {from_name} → {to_name}: {dist:.0f}م")
    
    print(f"\n📊 إجمالي محيط الطواف: {total_tawaf_dist:.0f} متر")
    
    # Realistic Tawaf circumference should be around 200-250 meters
    if 150 <= total_tawaf_dist <= 300:
        print(f"✅ المسافة واقعية (الطواف الحقيقي ~200-250م)")
    else:
        print(f"⚠️ المسافة قد تحتاج مراجعة")

def test_sai_path():
    """اختبار مسار السعي (الصفا → المروة)"""
    print_header("🏃 اختبار: مسار السعي (الصفا → المروة)")
    
    # Sa'i path: Safa -> Marwa
    result = engine.route_nodes("SAFA", "MARWA")
    
    if result and result.steps:
        dist = result.total_dist_m
        time_min = result.total_time_s / 60
        
        print(f"\n📍 الصفا → المروة:")
        print(f"  المسافة: {dist:.0f} متر")
        print(f"  الوقت المتوقع: {time_min:.1f} دقيقة")
        print(f"  عدد الخطوات: {len(result.steps)}")
        
        # Realistic Sa'i distance should be around 400-450 meters one way
        if 350 <= dist <= 500:
            print(f"✅ المسافة واقعية (المسعى ~420م)")
        else:
            print(f"⚠️ المسافة قد تحتاج مراجعة")
    else:
        print("❌ لا يوجد مسار من الصفا إلى المروة")

def main():
    print("╔" + "═"*68 + "╗")
    print("║" + " "*12 + "اختبار الملاحة من خارج الحرم" + " "*25 + "║")
    print("╚" + "═"*68 + "╝")
    
    try:
        test_outside_to_inside()
        test_gate_to_kaaba_walking()
        test_tawaf_paths()
        test_sai_path()
        
        print_header("✅ اكتملت جميع اختبارات الملاحة الخارجية!")
        
    except Exception as e:
        print(f"\n❌ خطأ: {e}")
        import traceback
        traceback.print_exc()
        return 1
    
    return 0

if __name__ == "__main__":
    sys.exit(main())
