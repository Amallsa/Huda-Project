"""
معالجة بيانات OSM وتحويلها إلى Nodes و Edges
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
"""

import json
import os
from dataclasses import dataclass, field
from typing import List, Dict, Tuple, Optional
import math

@dataclass
class Node:
    id: str
    name_ar: str
    name_en: str
    lat: float
    lng: float
    floor: int
    node_type: str
    category: str = ""
    tags: Dict = field(default_factory=dict)

@dataclass
class Edge:
    from_id: str
    to_id: str
    distance_m: float
    floor_delta: int
    edge_type: str
    via: List[Tuple[float, float]] = field(default_factory=list)

def haversine(lat1, lon1, lat2, lon2):
    """حساب المسافة بين نقطتين"""
    R = 6371000  # نصف قطر الأرض بالمتر
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)
    
    a = math.sin(delta_phi/2)**2 + math.cos(phi1)*math.cos(phi2)*math.sin(delta_lambda/2)**2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))
    return R * c

def load_geojson(filepath):
    """تحميل ملف GeoJSON"""
    with open(filepath, 'r', encoding='utf-8') as f:
        return json.load(f)

def extract_nodes_from_geojson(data, node_type="waypoint"):
    """استخراج Nodes من GeoJSON"""
    nodes = []
    
    for feature in data.get('features', []):
        geom = feature.get('geometry', {})
        props = feature.get('properties', {})
        
        if geom.get('type') == 'Point':
            coords = geom.get('coordinates', [0, 0])
            node_id = str(props.get('id', props.get('@id', f"node_{len(nodes)}")))
            
            # تحديد الاسم
            name = props.get('name', '')
            name_ar = name if any('\u0600' <= c <= '\u06FF' for c in name) else ''
            name_en = name if not name_ar else ''
            
            node = Node(
                id=node_id,
                name_ar=name_ar or name_en,
                name_en=name_en or name_ar,
                lat=coords[1],
                lng=coords[0],
                floor=0,
                node_type=node_type,
                category=props.get('amenity', props.get('highway', '')),
                tags=props
            )
            nodes.append(node)
            
        elif geom.get('type') == 'LineString':
            # للـ ways سنستخرج النقاط
            coords = geom.get('coordinates', [])
            for i, coord in enumerate(coords):
                node_id = f"way_{props.get('id', len(nodes))}_pt{i}"
                node = Node(
                    id=node_id,
                    name_ar='',
                    name_en='',
                    lat=coord[1],
                    lng=coord[0],
                    floor=0,
                    node_type='waypoint',
                    tags=props
                )
                nodes.append(node)
    
    return nodes

def process_footways(data):
    """معالجة ممرات المشاة"""
    print("🚶 معالجة ممرات المشاة...")
    nodes = []
    edges = []
    
    for feature in data.get('features', []):
        geom = feature.get('geometry', {})
        props = feature.get('properties', {})
        
        if geom.get('type') == 'LineString':
            coords = geom.get('coordinates', [])
            
            # إنشاء nodes للنقاط
            way_nodes = []
            for i, coord in enumerate(coords):
                node_id = f"fw_{props.get('id', len(nodes))}_{i}"
                node = Node(
                    id=node_id,
                    name_ar='',
                    name_en='',
                    lat=coord[1],
                    lng=coord[0],
                    floor=0,
                    node_type='waypoint',
                    category='footway',
                    tags=props
                )
                nodes.append(node)
                way_nodes.append(node_id)
            
            # إنشاء edges بين النقاط المتتالية
            for i in range(len(way_nodes) - 1):
                # نحتاج إيجاد الـ nodes لحساب المسافة
                node1 = next(n for n in nodes if n.id == way_nodes[i])
                node2 = next(n for n in nodes if n.id == way_nodes[i+1])
                
                dist = haversine(node1.lat, node1.lng, node2.lat, node2.lng)
                
                edge = Edge(
                    from_id=way_nodes[i],
                    to_id=way_nodes[i+1],
                    distance_m=dist,
                    floor_delta=0,
                    edge_type='walk'
                )
                edges.append(edge)
    
    print(f"  ✅ {len(nodes)} nodes, {len(edges)} edges")
    return nodes, edges

def process_gates(data):
    """معالجة البوابات"""
    print("🚪 معالجة البوابات...")
    nodes = []
    
    gate_name_mapping = {
        'King Abdulaziz Gate': ('باب الملك عبدالعزيز', 'GATE_01'),
        'King Fahd Gate': ('باب الملك فهد', 'GATE_79'),
        'Umrah Gate': ('باب العمرة', 'GATE_62'),
        'Al-Fath Gate': ('باب الفتح', 'GATE_45'),
        'Safa Gate': ('باب الصفا', 'GATE_11'),
    }
    
    for feature in data.get('features', []):
        geom = feature.get('geometry', {})
        props = feature.get('properties', {})
        
        if geom.get('type') == 'Point':
            coords = geom.get('coordinates', [0, 0])
            name = props.get('name', '')
            
            # تحديد المعرف والاسم العربي
            name_ar, node_id = gate_name_mapping.get(name, (name, f"gate_{len(nodes)}"))
            
            node = Node(
                id=node_id,
                name_ar=name_ar,
                name_en=name,
                lat=coords[1],
                lng=coords[0],
                floor=0,
                node_type='gate',
                category='entrance',
                tags=props
            )
            nodes.append(node)
    
    print(f"  ✅ {len(nodes)} gates")
    return nodes

def process_amenities(data):
    """معالجة المرافق"""
    print("🚻 معالجة المرافق...")
    nodes = []
    
    for feature in data.get('features', []):
        geom = feature.get('geometry', {})
        props = feature.get('properties', {})
        
        if geom.get('type') == 'Point':
            coords = geom.get('coordinates', [0, 0])
            amenity = props.get('amenity', '')
            
            if amenity == 'toilets':
                name_ar = 'دورة مياه'
                node_type = 'wc'
            elif amenity in ['drinking_water', 'fountain']:
                name_ar = 'موزع مياه'
                node_type = 'facility'
            elif amenity == 'clinic':
                name_ar = 'عيادة'
                node_type = 'facility'
            else:
                name_ar = props.get('name', '')
                node_type = 'facility'
            
            node = Node(
                id=f"{amenity}_{len(nodes)}",
                name_ar=name_ar,
                name_en=props.get('name', amenity),
                lat=coords[1],
                lng=coords[0],
                floor=0,
                node_type=node_type,
                category=amenity,
                tags=props
            )
            nodes.append(node)
    
    print(f"  ✅ {len(nodes)} amenities")
    return nodes

def process_important_nodes(data):
    """معالجة النقاط المهمة"""
    print("⭐ معالجة النقاط المهمة...")
    nodes = []
    
    important_mapping = {
        'Kaaba': ('الكعبة المشرفة', 'KAABA'),
        'Safa': ('الصفا', 'SAFA'),
        'Marwa': ('المروة', 'MARWA'),
        'Mataf': ('المطاف', 'MATAF'),
        'Zamzam': ('زمزم', 'ZAMZAM'),
    }
    
    for feature in data.get('features', []):
        geom = feature.get('geometry', {})
        props = feature.get('properties', {})
        
        if geom.get('type') == 'Point':
            coords = geom.get('coordinates', [0, 0])
            name = props.get('name', '')
            
            # البحث عن التطابق
            node_id = f"poi_{len(nodes)}"
            name_ar = name
            for key, (ar_name, fixed_id) in important_mapping.items():
                if key in name:
                    name_ar = ar_name
                    node_id = fixed_id
                    break
            
            node = Node(
                id=node_id,
                name_ar=name_ar,
                name_en=name,
                lat=coords[1],
                lng=coords[0],
                floor=0,
                node_type='poi',
                category='worship' if 'Kaaba' in name else 'site',
                tags=props
            )
            nodes.append(node)
    
    print(f"  ✅ {len(nodes)} important nodes")
    return nodes

def save_results(all_nodes, all_edges):
    """حفظ النتائج"""
    print("\n💾 حفظ النتائج...")
    
    # تحويل Nodes لـ dict
    nodes_dict = {
        "nodes": [
            {
                "id": n.id,
                "name_ar": n.name_ar,
                "name_en": n.name_en,
                "lat": n.lat,
                "lng": n.lng,
                "floor": n.floor,
                "type": n.node_type,
                "category": n.category
            }
            for n in all_nodes
        ]
    }
    
    # تحويل Edges لـ dict
    edges_dict = {
        "edges": [
            {
                "from": e.from_id,
                "to": e.to_id,
                "distance_m": e.distance_m,
                "type": e.edge_type
            }
            for e in all_edges
        ]
    }
    
    # حفظ الملفات
    with open('osm_processed/nodes.json', 'w', encoding='utf-8') as f:
        json.dump(nodes_dict, f, ensure_ascii=False, indent=2)
    
    with open('osm_processed/edges.json', 'w', encoding='utf-8') as f:
        json.dump(edges_dict, f, ensure_ascii=False, indent=2)
    
    # حفظ ملف Python جاهز
    python_output = generate_python_code(all_nodes, all_edges)
    with open('osm_processed/haram_graph_data.py', 'w', encoding='utf-8') as f:
        f.write(python_output)
    
    print(f"  ✅ nodes.json: {len(all_nodes)} nodes")
    print(f"  ✅ edges.json: {len(all_edges)} edges")
    print(f"  ✅ haram_graph_data.py (جاهز للاستيراد)")

def generate_python_code(nodes, edges):
    """توليد كود Python"""
    lines = [
        '"""',
        'قاعدة بيانات المسجد الحرام - مولدة تلقائياً من OSM',
        '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━',
        '"""',
        '',
        'from dataclasses import dataclass',
        'from typing import List, Dict, Optional, Tuple',
        '',
        '@dataclass',
        'class Node:',
        '    id: str',
        '    name_ar: str',
        '    name_en: str',
        '    lat: float',
        '    lng: float',
        '    floor: int = 0',
        '    node_type: str = "waypoint"',
        '    category: str = ""',
        '',
        '@dataclass',
        'class Edge:',
        '    from_id: str',
        '    to_id: str',
        '    distance_m: float',
        '    floor_delta: int = 0',
        '    edge_type: str = "walk"',
        '    via: List[Tuple[float, float]] = None',
        '',
        '# ═══════════════════════════════════════════════════════════════',
        '# NODES',
        '# ═══════════════════════════════════════════════════════════════',
        'NODES: List[Node] = [',
    ]
    
    for n in nodes:
        lines.append(f'    Node("{n.id}", "{n.name_ar}", "{n.name_en}", {n.lat}, {n.lng}, {n.floor}, "{n.node_type}", "{n.category}"),')
    
    lines.extend([
        ']',
        '',
        '# ═══════════════════════════════════════════════════════════════',
        '# EDGES',
        '# ═══════════════════════════════════════════════════════════════',
        'EDGES: List[Edge] = [',
    ])
    
    for e in edges:
        lines.append(f'    Edge("{e.from_id}", "{e.to_id}", {e.distance_m:.1f}, {e.floor_delta}, "{e.edge_type}"),')
    
    lines.extend([
        ']',
        '',
        'print(f"✓ تم تحميل {{len(NODES)}} node و {{len(EDGES)}} edge")',
    ])
    
    return '\n'.join(lines)

def main():
    print("=" * 60)
    print("معالجة بيانات OSM للحرم")
    print("=" * 60)
    
    # إنشاء مجلد للنتائج
    os.makedirs('osm_processed', exist_ok=True)
    
    data_dir = 'osm_data'
    all_nodes = []
    all_edges = []
    
    # معالجة ممرات المشاة
    if os.path.exists(f'{data_dir}/footway.geojson'):
        data = load_geojson(f'{data_dir}/footway.geojson')
        nodes, edges = process_footways(data)
        all_nodes.extend(nodes)
        all_edges.extend(edges)
    
    # معالجة البوابات
    if os.path.exists(f'{data_dir}/gates.geojson'):
        data = load_geojson(f'{data_dir}/gates.geojson')
        nodes = process_gates(data)
        all_nodes.extend(nodes)
    
    # معالجة المرافق
    if os.path.exists(f'{data_dir}/points.geojson'):
        data = load_geojson(f'{data_dir}/points.geojson')
        # نقاط قد تحتوي على مرافق
        nodes = process_amenities(data)
        all_nodes.extend(nodes)
    
    # معالجة النقاط المهمة
    if os.path.exists(f'{data_dir}/04_important_nodes_full.geojson'):
        data = load_geojson(f'{data_dir}/04_important_nodes_full.geojson')
        nodes = process_important_nodes(data)
        all_nodes.extend(nodes)
    
    # حفظ النتائج
    save_results(all_nodes, all_edges)
    
    print("\n" + "=" * 60)
    print("✅ اكتملت المعالجة!")
    print("📁 النتائج في: osm_processed/")
    print("=" * 60)

if __name__ == "__main__":
    main()
