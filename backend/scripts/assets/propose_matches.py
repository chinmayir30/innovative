import os
import json
import re

BASE_DIR = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics"
DATA_DIR = os.path.join(BASE_DIR, "backend/data")
PUBLIC_DIR = os.path.join(BASE_DIR, "frontend/public")

# 1. Discover all assets in public/
all_assets = []
for root, dirs, files in os.walk(PUBLIC_DIR):
    for f in files:
        if f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')):
            all_assets.append(os.path.relpath(os.path.join(root, f), PUBLIC_DIR))

def clean_name(name):
    # Remove noise like (TAC), - etc
    name = re.sub(r'\(.*?\)', '', name)
    name = re.sub(r'[–—\-]', ' ', name)
    item = re.sub(r'[^a-zA-Z0-9 ]', '', name).lower().strip()
    return item

def fuzzy_match(prod_name, asset_list):
    c_name = clean_name(prod_name)
    if not c_name or len(c_name) < 4: return None
    
    parts = c_name.split()
    
    best_match = None
    max_hits = 0
    
    for asset in asset_list:
        a_base = clean_name(os.path.splitext(os.path.basename(asset))[0])
        hits = 0
        for p in parts:
            if p in a_base: hits += 1
        
        if hits > max_hits:
            max_hits = hits
            best_match = asset
        elif hits == max_hits and hits > 0:
            # Tie breaker: length similarity
            if abs(len(a_base) - len(c_name)) < abs(len(clean_name(os.path.basename(best_match or ""))) - len(c_name)):
                best_match = asset

    if max_hits >= (len(parts) // 2) + 1 or (len(parts) == 1 and max_hits == 1):
        return best_match
    return None

JSON_FILES = ["rfnmc copy.json", "tnm_enriched.json", "Software_enriched.json"]
proposals = []

for filename in JSON_FILES:
    path = os.path.join(DATA_DIR, filename)
    if not os.path.exists(path): continue
    
    with open(path, 'r') as f:
        data = json.load(f)
        
    for cat in data:
        for item in cat.get('items', []):
            # Check subcat
            if not item.get('image'):
                match = fuzzy_match(item['name'], all_assets)
                if match:
                    proposals.append({
                        "type": "Subcategory",
                        "path": f"{cat['title']} > {item['name']}",
                        "name": item['name'],
                        "proposed": match
                    })
            
            for prod in item.get('products', []):
                if not prod.get('image'):
                    match = fuzzy_match(prod['name'], all_assets)
                    if match:
                        proposals.append({
                            "type": "Product",
                            "path": f"{cat['title']} > {item['name']} > {prod['name']}",
                            "name": prod['name'],
                            "proposed": match
                        })
                
                # Nested
                for sub in prod.get('products', []):
                    if not sub.get('image'):
                        match = fuzzy_match(sub['name'], all_assets)
                        if match:
                            proposals.append({
                                "type": "Sub-product",
                                "path": f"{cat['title']} > {item['name']} > {prod['name']} > {sub['name']}",
                                "name": sub['name'],
                                "proposed": match
                            })

# Special check for user's requested items
special_items = [
    "Fully Anechoic Chamber (FAC) for Antenna Far-Field Measurements",
    "EMC Software Suite",
    "Tapered Anechoic Chamber (TAC) – Compact Far-Field EMC Chamber"
]
for item_name in special_items:
    match = fuzzy_match(item_name, all_assets)
    if match:
        proposals.append({
            "type": "SPECIAL REQUEST",
            "path": f"Manual Check > {item_name}",
            "name": item_name,
            "proposed": match
        })

print(json.dumps(proposals, indent=2))
