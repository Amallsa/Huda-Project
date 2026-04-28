import json
import os

print("Debug: Starting processing...")

# Check if files exist
script_dir = os.path.dirname(os.path.abspath(__file__))
data_dir = os.path.join(script_dir, 'osm_data')

print(f"Looking in: {data_dir}")

if os.path.exists(data_dir):
    files = os.listdir(data_dir)
    print(f"Files found: {files}")
    
    for fname in files:
        if fname.endswith('.geojson'):
            filepath = os.path.join(data_dir, fname)
            print(f"\nProcessing {fname}...")
            
            try:
                with open(filepath, 'r', encoding='utf-8') as f:
                    data = json.load(f)
                    features = data.get('features', [])
                    print(f"  Features: {len(features)}")
                    
                    if features:
                        f0 = features[0]
                        print(f"  First geometry: {f0.get('geometry', {}).get('type')}")
                        
            except Exception as e:
                print(f"  Error: {e}")
else:
    print("Directory not found!")
    print(f"Current dir: {os.getcwd()}")
