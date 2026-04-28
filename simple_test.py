import json

# تجربة قراءة gates
with open('osm_data/gates.geojson', 'r', encoding='utf-8') as f:
    data = json.load(f)

features = data.get('features', [])
print(f"Found {len(features)} features")

if features:
    f = features[0]
    print(f"\nFirst feature:")
    print(f"  ID: {f.get('@id', 'N/A')}")
    print(f"  Geometry type: {f.get('geometry', {}).get('type', 'N/A')}")
    print(f"  Coordinates: {f.get('geometry', {}).get('coordinates', 'N/A')}")
    print(f"  Name: {f.get('properties', {}).get('name', 'N/A')}")
