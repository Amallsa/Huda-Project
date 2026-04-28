"""
معالجة بيانات OSM GeoJSON - النسخة المُصلحة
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
    """حساب المسافة بالمتر"""
    R = 6371000
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi/2)**2 + math.cos(phi1)*math.cos(phi2)*math.sin(dlambda/2)**2
    return 2 * R * math.atan2(math.sqrt(a), math.sqrt(1-a))

def extract_coordinates(geometry):
    """استخراج الإحداثيات من أي نوع geometry"""
    geom_type = geometry.get('type', '')
    coords = geometry.get('coordinates', [])
    
    if geom_type == 'Point':
        return [coords]  # [lon, lat]
    elif geom_type == 'LineString':
        return coords  # [[lon, lat], ...]
    elif geom_type == 'Polygon':
        # Polygon = [[outer ring], [inner ring1], ...]
        return coords[0] if coords else []  # نأخذ outer ring فقط
    elif geom_type == 'MultiPolygon':
        # نأخذ أول polygon فقط
        return coords[0][0] if coords and coords[0] else []
    return []

def load_geojson(filepath):
    """تحميل GeoJSON"""
    with open(filepath, 'r', encoding='utf-8') as f:
        return json.load(f)

def process_footways(data):
    """معالجة ممرات المشاة"""
    print("🚶 معالجة ممرات المشاة...")
    nodes = []
    edges = []
    
    for feature in data.get('features', []):
        props = feature.get('properties', {})
        geom = feature.get('geometry', {})
        
        coords = extract_coordinates(geom)
        if len(coords) < 2:
            continue
        
        # إنشاء nodes
        way_nodes = []
        way_id = props.get('@id', f"way_{len(nodes)}")
        name = props.get('name', '')
        name_ar = props.get('name:ar', '')
        name_en = props.get('name:en', '')
        
        for i, coord in enumerate(coords):
            node_id = f"{way_id}_pt{i}"
            node = Node(
                id=node_id,
                name_ar=name_ar if i == len(coords)//2 else '',  # نحط الاسم في النقطة الوسطى فقط
                name_en=name_en if i == len(coords)//2 else '',
                lat=coord[1],
                lng=coord[0],
                floor=0,
                node_type='waypoint',
                category='footway',
                tags=props
            )
            nodes.append(node)
            way_nodes.append(node_id)
        
        # إنشاء edges
        for i in range(len(way_nodes) - 1):
            n1 = nodes[-len(way_nodes) + i]
            n2 = nodes[-len(way_nodes) + i + 1]
            dist = haversine(n1.lat, n1.lng, n2.lat, n2.lng)
            
            edges.append(Edge(
                from_id=way_nodes[i],
                to_id=way_nodes[i+1],
                distance_m=dist,
                floor_delta=0,
                edge_type='walk'
            ))
    
    print(f"  ✅ {len(nodes)} nodes, {len(edges)} edges")
    return nodes, edges

def process_gates(data):
    """معالجة البوابات والنقاط"""
    print("🚪 معالجة البوابات...")
    nodes = []
    
    gate_mapping = {
        'King Abdulaziz': ('باب الملك عبدالعزيز', 'GATE_01'),
        'King Fahd': ('باب الملك فهد', 'GATE_79'),
        'Umrah Gate': ('باب العمرة', 'GATE_UMRA'),
        'Al Fath': ('باب الفتح', 'GATE_45'),
        'Safa Gate': ('باب الصفا', 'GATE_SAFA'),
    }
    
    for feature in data.get('features', []):
        props = feature.get('properties', {})
        geom = feature.get('geometry', {})
        
        coords = extract_coordinates(geom)
        if not coords:
            continue
        
        coord = coords[0]  # أول نقطة للـ Point
        
        # تحديد النوع والاسم
        name = props.get('name', '')
        entrance = props.get('entrance', '')
        
        node_id = f"gate_{len(nodes)}"
        name_ar = name
        name_en = name
        node_type = 'gate'
        
        # البحث عن تطابق
        for key, (ar, fixed_id) in gate_mapping.items():
            if key in name:
                name_ar = ar
                node_id = fixed_id
                break
        
        # تحديد الاسم العربي/الإنجليزي
        if any('\u0600' <= c <= '\u06FF' for c in name):
            name_ar = name
            name_en = props.get('name:en', name)
        else:
            name_en = name
            name_ar = props.get('name:ar', name)
        
        node = Node(
            id=node_id,
            name_ar=name_ar,
            name_en=name_en,
            lat=coord[1],
            lng=coord[0],
            floor=0,
            node_type=node_type,
            category='entrance',
            tags=props
        )
        nodes.append(node)
    
    print(f"  ✅ {len(nodes)} gates/entrances")
    return nodes

def process_buildings(data):
    """معالجة المباني"""
    print("🏛️ معالجة المباني...")
    nodes = []
    
    for feature in data.get('features', []):
        props = feature.get('properties', {})
        geom = feature.get('geometry', {})
        
        coords = extract_coordinates(geom)
        if not coords:
            continue
        
        # نحسب مركز المبنى (متوسط الإحداثيات)
        avg_lat = sum(c[1] for c in coords) / len(coords)
        avg_lon = sum(c[0] for c in coords) / len(coords)
        
        name = props.get('name', '')
        name_ar = props.get('name:ar', '')
        name_en = props.get('name:en', '')
        
        if not name_ar and any('\u0600' <= c <= '\u06FF' for c in name):
            name_ar = name
        elif not name_en:
            name_en = name
        
        node = Node(
            id=f"building_{len(nodes)}",
            name_ar=name_ar or 'مبنى',
            name_en=name_en or 'Building',
            lat=avg_lat,
            lng=avg_lon,
            floor=0,
            node_type='poi',
            category='building',
            tags=props
        )
        nodes.append(node)
    
    print(f"  ✅ {len(nodes)} buildings")
    return nodes

def save_results(all_nodes, all_edges, output_dir):
    """حفظ النتائج"""
    print("\n💾 حفظ النتائج...")
    os.makedirs(output_dir, exist_ok=True)
    
    nodes_dict = {
        "nodes": [{"id": n.id, "name_ar": n.name_ar, "name_en": n.name_en, 
                  "lat": n.lat, "lng": n.lng, "floor": n.floor, 
                  "type": n.node_type, "category": n.category} for n in all_nodes]
    }
    edges_dict = {
        "edges": [{"from": e.from_id, "to": e.to_id, 
                  "distance_m": e.distance_m, "type": e.edge_type} for e in all_edges]
    }
    
    # JSON
    with open(os.path.join(output_dir, 'nodes.json'), 'w', encoding='utf-8') as f:
        json.dump(nodes_dict, f, ensure_ascii=False, indent=2)
    
    with open(os.path.join(output_dir, 'edges.json'), 'w', encoding='utf-8') as f:
        json.dump(edges_dict, f, ensure_ascii=False, indent=2)
    
    # Python code
    lines = [
        '"""قاعدة بيانات المسجد الحرام - مولدة من OSM"""',
        'from dataclasses import dataclass, field',
        'from typing import List, Dict, Tuple',
        '',
        '@dataclass',
        'class Node:',
        '    id: str; name_ar: str; name_en: str; lat: float; lng: float; floor: int = 0; node_type: str = "waypoint"; category: str = ""',
        '',
        '@dataclass',
        'class Edge:',
        '    from_id: str; to_id: str; distance_m: float; floor_delta: int = 0; edge_type: str = "walk"; via: List[Tuple[float,float]] = field(default_factory=list)',
        '',
        f'NODES: List[Node] = [',
    ]
    
    for n in all_nodes:
        lines.append(f'    Node("{n.id}", "{n.name_ar}", "{n.name_en}", {n.lat:.6f}, {n.lng:.6f}, {n.floor}, "{n.node_type}", "{n.category}"),')
    
    lines.extend([']', '', 'EDGES: List[Edge] = ['])
    
    for e in all_edges:
        lines.append(f'    Edge("{e.from_id}", "{e.to_id}", {e.distance_m:.1f}, {e.floor_delta}, "{e.edge_type}"),')
    
    lines.extend([']', '', 'print(f"Loaded {len(NODES)} nodes and {len(EDGES)} edges")'])
    
    with open('osm_processed/haram_graph_data.py', 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines))
    
    print(f"  ✅ nodes.json ({len(all_nodes)} nodes)")
    print(f"  ✅ edges.json ({len(all_edges)} edges)")
    print(f"  ✅ haram_graph_data.py")

def main():
    print("=" * 60)
    print("معالجة بيانات OSM للحرم - v2")
    print("=" * 60)
    
    # المسارات المطلقة
    script_dir = os.path.dirname(os.path.abspath(__file__))
    data_dir = os.path.join(script_dir, 'osm_data')
    output_dir = os.path.join(script_dir, 'osm_processed')
    
    print(f"📁 مجلد البيانات: {data_dir}")
    print(f"📁 مجلد النتائج: {output_dir}")
    
    # إنشاء مجلد النتائج
    os.makedirs(output_dir, exist_ok=True)
    
    all_nodes = []
    all_edges = []
    
    # معالجة كل ملف
    files = {
        'footway.geojson': process_footways,
        'gates.geojson': process_gates,
        'points.geojson': process_gates,  # نعالجه كـ gates أيضاً
        '04_important_nodes_full.geojson': process_gates,
        '05_buildings_full.geojson': process_buildings,
    }
    
    for filename, processor in files.items():
        filepath = f'{data_dir}/{filename}'
        if os.path.exists(filepath):
            try:
                data = load_geojson(filepath)
                if processor == process_footways:
                    nodes, edges = processor(data)
                    all_nodes.extend(nodes)
                    all_edges.extend(edges)
                else:
                    nodes = processor(data)
                    all_nodes.extend(nodes)
            except Exception as e:
                print(f"  ❌ خطأ في {filename}: {e}")
    
    # حفظ النتائج
    save_results(all_nodes, all_edges, output_dir)
    
    print("\n" + "=" * 60)
    print("✅ اكتملت المعالجة!")
    print(f"📊 المجموع: {len(all_nodes)} nodes, {len(all_edges)} edges")
    print("=" * 60)

if __name__ == "__main__":
    main()
