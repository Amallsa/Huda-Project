import json
import os

print("Checking osm_data files...")
files = os.listdir('osm_data')

for f in files:
    path = f'osm_data/{f}'
    size = os.path.getsize(path)
    print(f'\n📁 {f}: {size} bytes')
    
    try:
        with open(path, 'r', encoding='utf-8') as file:
            data = json.load(file)
            features = data.get('features', [])
            print(f'   Features: {len(features)}')
            
            if features:
                geom_type = features[0].get('geometry', {}).get('type', 'N/A')
                props = features[0].get('properties', {})
                name = props.get('name', 'N/A')
                print(f'   First geom type: {geom_type}')
                print(f'   First name: {name}')
    except Exception as e:
        print(f'   Error: {e}')
