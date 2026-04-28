#!/usr/bin/env python3
"""Test graph_data imports"""
import sys
sys.path.insert(0, 'backend')

try:
    from routing.graph_data import NODES, EDGES
    print(f"✅ Success!")
    print(f"   Nodes: {len(NODES)}")
    print(f"   Edges: {len(EDGES)}")
    
    # Find gates
    gates = [n for n in NODES if 'GATE' in n.id]
    print(f"\n🚪 Gates ({len(gates)}):")
    for g in gates[:5]:
        print(f"   - {g.id}: {g.name_ar}")
    
    # Find Kaaba
    kaaba = [n for n in NODES if n.id == 'KAABA']
    if kaaba:
        print(f"\n🕋 Kaaba:")
        print(f"   - {kaaba[0].lat}, {kaaba[0].lng}")
    
except Exception as e:
    print(f"❌ Error: {e}")
    import traceback
    traceback.print_exc()
