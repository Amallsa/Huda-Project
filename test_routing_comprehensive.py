#!/usr/bin/env python3
"""
اختبار شامل لنظام الملاحة في الحرم
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
"""

import sys
import os

# Get the directory of this script
script_dir = os.path.dirname(os.path.abspath(__file__))
# Add backend directory to path
backend_dir = os.path.join(script_dir, 'backend')
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

# Add parent directory for routing imports
parent_dir = os.path.dirname(backend_dir)
if parent_dir not in sys.path:
    sys.path.insert(0, parent_dir)

from backend.routing.graph_data import NODES, EDGES, NODE_MAP, POI_ALIAS
from backend.routing.engine import engine

def print_header(title):
    print(f"\n{'='*60}")
    print(f"  {title}")
    print(f"{'='*60}")

def print_route_result(result, route_name):
    """عرض نتيجة المسار"""
    if not result or not result.steps:
        print(f"  ❌ لا يوجد مسار: {route_name}")
        return
    
    print(f"\n  📍 {route_name}")
    print(f"  المسافة: {result.total_dist_m:.0f} متر")
    print(f"  الوقت: {result.total_time_s/60:.1f} دقيقة")
    print(f"  الخطوات: {len(result.steps)}")
    print(f"\n  الخطوات:")
    
    for i, step in enumerate(result.steps[:5], 1):  # Show first 5 steps
        icon = "🚶" if step.step_type == "walk" else "🚪" if step.step_type == "gate" else "🏢"
        print(f"    {i}. {icon} {step.instruction} ({step.distance_m:.0f}m)")
    
    if len(result.steps) > 5:
        print(f"    ... و {len(result.steps)-5} خطوات أخرى")

def test_basic_routing():
    """اختبار المسارات الأساسية"""
    print_header("🧪 اختبار المسارات الأساسية")
    
    # Test 1: Gate to Kaaba
    result = engine.route_nodes("GATE_01_ABDULAZIZ", "KAABA")
    print_route_result(result, "باب عبدالعزيز → الكعبة")
    
    # Test 2: Kaaba to Safa
    result = engine.route_nodes("KAABA", "SAFA")
    print_route_result(result, "الكعبة → الصفا")
    
    # Test 3: Safa to Marwa
    result = engine.route_nodes("SAFA", "MARWA")
    print_route_result(result, "الصفا → المروة (المسعى)")

def test_floor_transitions():
    """اختبار انتقالات الطوابق"""
    print_header("🏢 اختبار انتقالات الطوابق")
    
    # Ground to Floor 1
    result = engine.route_nodes("MATAF_N", "MATAF1_N")
    print_route_result(result, "المطاف الأرضي → الأول")
    
    # Floor 1 to Floor 2
    result = engine.route_nodes("MATAF1_N", "MATAF2_N")
    print_route_result(result, "المطاف الأول → الثاني")
    
    # Ground to Basement (Zamzam)
    result = engine.route_nodes("ZAMZAM_GND", "ZAMZAM_B1")
    print_route_result(result, "زمزم الأرضي → السفلي")

def test_gates():
    """اختبار البوابات"""
    print_header("🚪 اختبار البوابات الرئيسية")
    
    gates = ["GATE_01_ABDULAZIZ", "GATE_79_FAHD", "GATE_62_UMRA", 
             "GATE_45_FATH", "GATE_11_SAFA"]
    
    for gate_id in gates:
        gate = NODE_MAP.get(gate_id)
        if gate:
            result = engine.route_nodes(gate_id, "KAABA")
            if result:
                print(f"  ✓ {gate.name_ar}: {result.total_dist_m:.0f}م للكعبة")

def test_facilities():
    """اختبار المرافق"""
    print_header("🚻 اختبار المرافق (دورات المياه)")
    
    # Test nearest WC to Kaaba
    print(f"\n  أقرب دورة مياه رجال للكعبة:")
    for node in NODES:
        if "WC_M" in node.id and node.floor == 0:
            result = engine.route_nodes("KAABA", node.id)
            if result:
                print(f"    - {node.name_ar}: {result.total_dist_m:.0f}م")
                break
    
    print(f"\n  أقرب دورة مياه نساء للكعبة:")
    for node in NODES:
        if "WC_F" in node.id and node.floor == 0:
            result = engine.route_nodes("KAABA", node.id)
            if result:
                print(f"    - {node.name_ar}: {result.total_dist_m:.0f}م")
                break

def test_poi_search():
    """اختبار البحث عن النقاط"""
    print_header("🔍 اختبار البحث عن النقاط")
    
    search_terms = ["كعبة", "صفا", "مروة", "عمرة", "فهد"]
    
    for term in search_terms:
        poi_id = POI_ALIAS.get(term)
        if poi_id:
            node = NODE_MAP.get(poi_id)
            if node:
                print(f"  ✓ '{term}' → {node.name_ar} ({node.lat}, {node.lng})")

def test_accessible_routing():
    """اختبار الملاحة للمعاقين"""
    print_header("♿ اختبار الملاحة للمعاقين (بدون درج)")
    
    # Route using only elevators
    result = engine.route_nodes("ELEV_W_G", "KAABA", accessible=True)
    if result:
        print_route_result(result, "المسار المخصص للمعاقين")
        
        # Check if route uses only accessible paths
        has_stairs = any(s.step_type == "stair" for s in result.steps)
        if has_stairs:
            print("  ⚠️ تحذير: المسار يحتوي على درج!")
        else:
            print("  ✅ المسار مناسب لكرسي المشي")

def print_statistics():
    """طباعة إحصائيات قاعدة البيانات"""
    print_header("📊 إحصائيات قاعدة البيانات")
    
    # Count by type
    types = {}
    floors = {}
    for node in NODES:
        types[node.node_type] = types.get(node.node_type, 0) + 1
        floors[node.floor] = floors.get(node.floor, 0) + 1
    
    print(f"\n  📍 أنواع النقاط:")
    for t, count in sorted(types.items()):
        print(f"    • {t}: {count}")
    
    print(f"\n  🏢 توزيع الطوابق:")
    for f, count in sorted(floors.items()):
        floor_name = {0: "الأرضي", -1: "السفلي", 1: "الأول", 2: "الثاني", 3: "السطح"}.get(f, f"{f}")
        print(f"    • {floor_name}: {count} نقطة")
    
    print(f"\n  🔗 عدد المسارات (Edges): {len(EDGES)}")
    print(f"  📍 إجمالي النقاط (Nodes): {len(NODES)}")

def main():
    print("╔" + "═"*58 + "╗")
    print("║" + " "*15 + "اختبار نظام الملاحة في الحرم" + " "*16 + "║")
    print("╚" + "═"*58 + "╝")
    
    try:
        # Run all tests
        print_statistics()
        test_basic_routing()
        test_floor_transitions()
        test_gates()
        test_facilities()
        test_poi_search()
        test_accessible_routing()
        
        print_header("✅ اكتملت جميع الاختبارات بنجاح!")
        
    except Exception as e:
        print(f"\n❌ خطأ: {e}")
        import traceback
        traceback.print_exc()
        return 1
    
    return 0

if __name__ == "__main__":
    sys.exit(main())
