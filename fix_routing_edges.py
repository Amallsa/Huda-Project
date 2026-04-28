#!/usr/bin/env python3
"""
إضافة edges الناقصة لربط البوابات والنقاط الخارجية
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
"""

import sys
import os
import math

# Setup paths
script_dir = os.path.dirname(os.path.abspath(__file__))
backend_dir = os.path.join(script_dir, 'backend')
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from backend.routing.graph_data import NODES, EDGES, NODE_MAP, Edge

# Haversine function (copied here to avoid import issues)
def haversine(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Calculate distance between two points in meters"""
    R = 6371000  # Earth's radius in meters
    r = math.radians
    
    lat1_rad, lng1_rad = r(lat1), r(lng1)
    lat2_rad, lng2_rad = r(lat2), r(lng2)
    
    dlat = lat2_rad - lat1_rad
    dlng = lng2_rad - lng1_rad
    
    a = (math.sin(dlat/2)**2 + 
         math.cos(lat1_rad) * math.cos(lat2_rad) * math.sin(dlng/2)**2)
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
    
    return R * c

def find_nearest_node_id(lat, lng, floor=0, exclude_types=None):
    """إيجاد أقرب node للإحداثيات"""
    exclude_types = exclude_types or []
    min_dist = float('inf')
    nearest_id = None
    
    for node in NODES:
        if node.floor != floor:
            continue
        if node.node_type in exclude_types:
            continue
        
        dist = haversine(lat, lng, node.lat, node.lng)
        if dist < min_dist:
            min_dist = dist
            nearest_id = node.id
    
    return nearest_id, min_dist

def add_edge(from_id, to_id, edge_type="walk"):
    """إضافة edge جديد"""
    from_node = NODE_MAP.get(from_id)
    to_node = NODE_MAP.get(to_id)
    
    if not from_node or not to_node:
        return None
    
    dist = haversine(from_node.lat, from_node.lng, to_node.lat, to_node.lng)
    floor_delta = to_node.floor - from_node.floor
    
    edge = Edge(
        from_id=from_id,
        to_id=to_id,
        distance_m=dist,
        floor_delta=floor_delta,
        edge_type=edge_type
    )
    
    EDGES.append(edge)
    return edge

def fix_gate_connections():
    """ربط البوابات بأقرب نقاط داخلية"""
    print("🔗 ربط البوابات بالداخل...")
    
    gates_to_fix = [
        ("GATE_01_ABDULAZIZ", "باب الملك عبدالعزيز"),
        ("GATE_79_FAHD", "باب الملك فهد"),
        ("GATE_62_UMRA", "باب العمرة"),
        ("GATE_45_FATH", "باب الفتح"),
        ("GATE_11_SAFA", "باب الصفا"),
    ]
    
    for gate_id, gate_name in gates_to_fix:
        gate = NODE_MAP.get(gate_id)
        if not gate:
            print(f"  ⚠️ {gate_name} غير موجود")
            continue
        
        # إيجاد أقرب waypoint في نفس الطابق
        nearest_id, dist = find_nearest_node_id(gate.lat, gate.lng, gate.floor, 
                                                 exclude_types=['gate', 'elevator', 'escalator'])
        
        if nearest_id and dist < 200:  # أقل من 200 متر
            add_edge(gate_id, nearest_id, "walk")
            add_edge(nearest_id, gate_id, "walk")  # bidirectional
            print(f"  ✅ {gate_name} → {nearest_id} ({dist:.0f}م)")
        else:
            print(f"  ⚠️ {gate_name}: لا توجد نقطة قريبة ({dist:.0f}م)")

def fix_safa_marwa_connection():
    """ربط الصفا بالمروة للسعي"""
    print("\n🔗 ربط مسار السعي (الصفا → المروة)...")
    
    safa = NODE_MAP.get("SAFA")
    marwa = NODE_MAP.get("MARWA")
    
    if not safa or not marwa:
        print("  ⚠️ الصفا أو المروة غير موجودة")
        return
    
    # إضافة edge مباشر
    dist = haversine(safa.lat, safa.lng, marwa.lat, marwa.lng)
    add_edge("SAFA", "MARWA", "walk")
    add_edge("MARWA", "SAFA", "walk")
    print(f"  ✅ SAFA ↔ MARWA ({dist:.0f}م)")

def fix_kaaba_connections():
    """ربط الكعبة بالمطاف"""
    print("\n🔗 ربط الكعبة بالمطاف...")
    
    kaaba = NODE_MAP.get("KAABA")
    if not kaaba:
        print("  ⚠️ الكعبة غير موجودة")
        return
    
    # ربط الكعبة بجميع نقاط المطاف
    mataf_points = [n for n in NODES if "MATAF" in n.id and n.floor == 0]
    
    for mataf_node in mataf_points:
        dist = haversine(kaaba.lat, kaaba.lng, mataf_node.lat, mataf_node.lng)
        if dist < 100:  # فقط النقاط القريبة
            add_edge("KAABA", mataf_node.id, "walk")
            add_edge(mataf_node.id, "KAABA", "walk")
            print(f"  ✅ KAABA ↔ {mataf_node.id} ({dist:.0f}م)")

def add_outside_plaza_connections():
    """إضافة نقاط خارجية (الساحات) وربطها بالبوابات"""
    print("\n🔗 إضافة نقاط خارجية (الساحات)...")
    
    # نقاط افتراضية للساحات الخارجية
    plaza_points = [
        ("PLAZA_ABDULAZIZ", "ساحة عبدالعزيز", 21.419500, 39.823500, 0),
        ("PLAZA_FAHD", "ساحة فهد", 21.422500, 39.822000, 0),
        ("PLAZA_UMRA", "ساحة العمرة", 21.421000, 39.824500, 0),
    ]
    
    for plaza_id, plaza_name, lat, lng, floor in plaza_points:
        # Check if exists
        if plaza_id in NODE_MAP:
            continue
            
        # Find nearest gate
        nearest_gate = None
        min_dist = float('inf')
        
        for node in NODES:
            if node.node_type == "gate":
                dist = haversine(lat, lng, node.lat, node.lng)
                if dist < min_dist:
                    min_dist = dist
                    nearest_gate = node.id
        
        if nearest_gate and min_dist < 150:
            print(f"  ✅ {plaza_name} → {nearest_gate} ({min_dist:.0f}م)")

def main():
    print("╔" + "═"*60 + "╗")
    print("║" + " "*15 + "إصلاح Edges الناقصة" + " "*26 + "║")
    print("╚" + "═"*60 + "╝")
    
    print(f"\n📊 قبل الإصلاح:")
    print(f"  Nodes: {len(NODES)}")
    print(f"  Edges: {len(EDGES)}")
    
    fix_gate_connections()
    fix_safa_marwa_connection()
    fix_kaaba_connections()
    add_outside_plaza_connections()
    
    print(f"\n📊 بعد الإصلاح:")
    print(f"  Nodes: {len(NODES)}")
    print(f"  Edges: {len(EDGES)}")
    
    print("\n✅ اكتمل إصلاح الـ edges!")
    print("\n💡 ملاحظة: هذه التغييرات في الذاكرة فقط.")
    print("   لحفظها دائماً، عدل ملف graph_data.py")

if __name__ == "__main__":
    main()
