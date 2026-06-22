import os
import json
import re

BASE_DIR = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics"
DATA_DIR = os.path.join(BASE_DIR, "backend/data")
PUBLIC_DIR = os.path.join(BASE_DIR, "frontend/public")

# 1. Discover all assets
all_assets = []
for root, dirs, files in os.walk(PUBLIC_DIR):
    for f in files:
        if f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')):
            # Store relative path from PUBLIC_DIR
            all_assets.append(os.path.relpath(os.path.join(root, f), PUBLIC_DIR))

def clean_name(name):
    # Remove common technical suffixes/noise
    name = re.sub(r'\(.*?\)', '', name)
    name = re.sub(r' -.*', '', name)
    return re.sub(r'[^a-zA-Z0-9]', '', name).lower()

def fuzzy_match(prod_name, asset_list):
    c_name = clean_name(prod_name)
    if not c_name: return None
    
    # Try exact match first
    for asset in asset_list:
        a_base = clean_name(os.path.splitext(os.path.basename(asset))[0])
        if c_name == a_base:
            return asset
            
    # Try partial match (name in asset or vice versa)
    for asset in asset_list:
        a_base = clean_name(os.path.splitext(os.path.basename(asset))[0])
        if c_name in a_base or a_base in c_name:
            if len(a_base) > 3: # Avoid trivial matches
                return asset
    return None

JSON_FILES = ["rfnmc copy.json", "tnm_enriched.json", "Software_enriched.json"]
missing_report = []

for filename in JSON_FILES:
    path = os.path.join(DATA_DIR, filename)
    if not os.path.exists(path): continue
    
    with open(path, 'r') as f:
        data = json.load(f)
        
    updated = 0
    for cat in data:
        for item in cat.get('items', []):
            # Check subcat image
            if not item.get('image') or "image" not in item:
                match = fuzzy_match(item['name'], all_assets)
                if match:
                    item['image'] = match
                    updated += 1
            
            for prod in item.get('products', []):
                # Only update if image is missing or doesn't look like a real path
                if not prod.get('image') or prod['image'] == "":
                    match = fuzzy_match(prod['name'], all_assets)
                    if match:
                        prod['image'] = match
                        updated += 1
                        print(f"OMNI MATCH: {prod['name']} -> {match}")
                    else:
                        missing_report.append(f"{cat['title']} > {item['name']} > {prod['name']}")
                
                # Nested
                for sub in prod.get('products', []):
                    if not sub.get('image') or sub['image'] == "":
                        match = fuzzy_match(sub['name'], all_assets)
                        if match:
                            sub['image'] = match
                            updated += 1
                        else:
                            missing_report.append(f"{cat['title']} > {item['name']} > {prod['name']} > {sub['name']}")

    with open(path, 'w') as f:
        json.dump(data, f, indent=2)
    print(f"Omni Match {filename}: {updated} matches found.")

# Output missing
if missing_report:
    print("\n--- MISSING ASSETS (NO MATCH IN PUBLIC/) ---")
    for m in sorted(list(set(missing_report))):
        print(f"MISSING: {m}")
