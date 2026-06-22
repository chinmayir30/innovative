import os
import json
import re

BASE_DIR = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics"
DATA_DIR = os.path.join(BASE_DIR, "backend/data")
PUBLIC_DIR = os.path.join(BASE_DIR, "frontend/public")
ASSETS_DIR = os.path.join(BASE_DIR, "frontend/assets")

# 1. Discover all assets in public/ and assets/
all_assets = {}
for root_dir in [PUBLIC_DIR, ASSETS_DIR]:
    prefix = "public" if root_dir == PUBLIC_DIR else "assets"
    for root, dirs, files in os.walk(root_dir):
        for f in files:
            if f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')):
                rel = os.path.relpath(os.path.join(root, f), root_dir)
                # Some files might be in both, prioritize public if needed
                all_assets[rel.lower()] = rel if root_dir == PUBLIC_DIR else f"assets/{rel}"

def clean_name(name):
    name = re.sub(r'\(.*?\)', '', name)
    name = re.sub(r'[–—\-]', ' ', name)
    return re.sub(r'[^a-zA-Z0-9 ]', '', name).lower().strip()

def fuzzy_match(prod_name):
    c_name = clean_name(prod_name)
    if not c_name: return None
    
    parts = c_name.split()
    best_match = None
    max_hits = 0
    
    for rel_lower, rel_orig in all_assets.items():
        a_base = clean_name(os.path.splitext(os.path.basename(rel_orig))[0])
        hits = 0
        for p in parts:
            if p in a_base: hits += 1
        
        if hits > max_hits:
            max_hits = hits
            best_match = rel_orig
        elif hits == max_hits and hits > 0:
            if abs(len(a_base) - len(c_name)) < abs(len(clean_name(os.path.basename(best_match or ""))) - len(c_name)):
                best_match = rel_orig

    if max_hits >= (len(parts) // 2) + 1 or (len(parts) == 1 and max_hits == 1):
        if best_match.startswith("assets/"): return best_match
        return best_match
    return None

def check_file_exists(img_path):
    if not img_path: return False
    # Check absolute, then check relative to PUBLIC_DIR
    if os.path.exists(img_path): return True
    if os.path.exists(os.path.join(PUBLIC_DIR, img_path)): return True
    if os.path.exists(os.path.join(ASSETS_DIR, img_path)): return True
    return False

JSON_FILES = ["rfnmc copy.json", "tnm_enriched.json", "Software_enriched.json"]
results = []

for filename in JSON_FILES:
    path = os.path.join(DATA_DIR, filename)
    if not os.path.exists(path): continue
    
    with open(path, 'r') as f:
        data = json.load(f)
        
    for cat in data:
        for item in cat.get('items', []):
            # Check subcat
            img = item.get('image')
            if not check_file_exists(img):
                match = fuzzy_match(item['name'])
                if match:
                    results.append({"path": f"{cat['title']} > {item['name']}", "current": img, "proposed": match, "name": item['name']})
            
            for prod in item.get('products', []):
                img = prod.get('image')
                if not check_file_exists(img):
                    match = fuzzy_match(prod['name'])
                    if match:
                        results.append({"path": f"{cat['title']} > {item['name']} > {prod['name']}", "current": img, "proposed": match, "name": prod['name']})
                
                for sub in prod.get('products', []):
                    img = sub.get('image')
                    if not check_file_exists(img):
                        match = fuzzy_match(sub['name'])
                        if match:
                            results.append({"path": f"{cat['title']} > {item['name']} > {prod['name']} > {sub['name']}", "current": img, "proposed": match, "name": sub['name']})

print(json.dumps(results, indent=2))
