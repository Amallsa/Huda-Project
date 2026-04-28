#!/usr/bin/env python3
"""
مقارنة أسماء POIs: Database vs graph_data.py
==========================================
"""

import sys
import os

script_dir = os.path.dirname(os.path.abspath(__file__))
backend_dir = os.path.join(script_dir, '..')
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

sys.path.insert(0, os.path.join(backend_dir, '..'))

from backend.routing.graph_data import NODES, NODE_MAP

# Simulate database POIs (what we'd get from DB)
DB_POIS_SAMPLE = [
    # These are examples - actual data comes from DB
    {"id": "KAABA", "name_ar": "الكعبة", "name_en": "Kaaba"},  # Old name
    {"id": "SAFA_0", "name_ar": "جبل الصفا", "name_en": "Safa Mountain"},  # Different
    {"id": "GATE_01", "name_ar": "بوابة 1", "name_en": "Gate 1"},  # Generic
]

def compare_names():
    print("╔══════════════════════════════════════════════════════════════╗")
    print("║         مقارنة الأسماء: Database vs graph_data.py             ║")
    print("╚══════════════════════════════════════════════════════════════╝\n")
    
    print("📊 graph_data.py (أحدث بيانات من OSM):")
    print("─" * 60)
    
    important_nodes = [
        'KAABA', 'SAFA_0', 'MARWA_0', 'MATAF_N', 'MATAF_S',
        'GATE_01_ABDULAZIZ', 'GATE_79_FAHD', 'GATE_62_UMRA',
        'HIJR_ISMAIL', 'TOILET_S', 'TOILET_N',
    ]
    
    for node_id in important_nodes:
        node = NODE_MAP.get(node_id)
        if node:
            print(f"\n📍 {node_id}:")
            print(f"   AR: {node.name_ar}")
            print(f"   EN: {node.name_en}")
            print(f"   Location: ({node.lat:.6f}, {node.lng:.6f})")
            print(f"   Floor: {node.floor}")
            print(f"   Type: {node.node_type}")
    
    print(f"\n\n📈 الإحصائيات:")
    print("─" * 60)
    print(f"   إجمالي النقاط: {len(NODES)}")
    
    # Count by type
    type_counts = {}
    for node in NODES:
        type_counts[node.node_type] = type_counts.get(node.node_type, 0) + 1
    
    print(f"\n   حسب النوع:")
    for node_type, count in sorted(type_counts.items()):
        print(f"      • {node_type}: {count}")
    
    # Check for gates
    gates = [n for n in NODES if 'GATE' in n.id or n.node_type == 'gate']
    print(f"\n   البوابات: {len(gates)}")
    for gate in gates[:5]:  # Show first 5
        print(f"      • {gate.id}: {gate.name_ar}")
    if len(gates) > 5:
        print(f"      ... و {len(gates)-5} أخرى")


if __name__ == "__main__":
    compare_names()
    
    print(f"\n\n⚠️  تنبيه هام:")
    print("─" * 60)
    print("""
إذا كانت أسماء قاعدة البيانات مختلفة عن الأسماء أعلاه،
يجب تشغيل سكربت المزامنة:

    python backend/scripts/sync_pois_to_db.py

هذا يحدث:
   • الأسماء العربية والإنجليزية
   • الإحداثيات الدقيقة
   • أرقام الطوابق
   • التصنيفات (gates, pois, facilities)
""")
