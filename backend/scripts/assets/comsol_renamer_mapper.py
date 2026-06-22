import os
import json
import re

BASE_DIR = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics"
DATA_DIR = os.path.join(BASE_DIR, "backend/data")
COMSOL_DIR = os.path.join(BASE_DIR, "WebsiteData/Software  - Design and Simulation modules/Cosmol")

RENAME_MAP = {
    "COMSOL Multiphysics Electromagnetics Modules": "Electromagnetics Modules",
    "COMSOL Multiphysics Structural Mechanics & Acoustics Modules": "Structural Mechanics & Acoustics Modules",
    "COMSOL Multiphysics Fluid Flow & Heat Transfer Modules in COMSOL Multiphysics": "Fluid Flow & Heat Transfer Modules"
}

def clean_name(name):
    return re.sub(r'[^a-zA-Z0-9]', '', name).lower().strip()

def get_mappings():
    mapping = {}
    html_files = [f for f in os.listdir(COMSOL_DIR) if f.endswith('.html')]
    for html_file in html_files:
        with open(os.path.join(COMSOL_DIR, html_file), 'r') as f:
            content = f.read()
            # Simple regex to find rows
            rows = re.findall(r'<tr.*?>.*?</tr>', content, re.DOTALL | re.IGNORECASE)
            for row in rows:
                cols = re.findall(r'<td.*?>\s*(.*?)\s*</td>', row, re.DOTALL | re.IGNORECASE)
                if len(cols) >= 2:
                    # Remove HTML tags from the name
                    potential_name = re.sub(r'<.*?>', '', cols[0]).strip()
                    img_match = re.search(r'<img.*?src=["\'](.*?)["\']', row, re.IGNORECASE)
                    if img_match:
                        img_name = os.path.basename(img_match.group(1))
                        mapping[clean_name(potential_name)] = os.path.join("software_assets/COMSOL_Multiphysics", img_name)
    return mapping


def main():
    mappings = get_mappings()
    sw_path = os.path.join(DATA_DIR, "Software_enriched.json")
    
    with open(sw_path, 'r') as f:
        data = json.load(f)
        
    for cat in data:
        for item in cat.get('items', []):
            # Rename item
            original_item_name = item['name']
            if original_item_name in RENAME_MAP:
                item['name'] = RENAME_MAP[original_item_name]
                print(f"Renamed Item: {original_item_name} -> {item['name']}")
            
            # Map item image
            item_clean = clean_name(original_item_name) # Match using original name too
            if item_clean in mappings:
                item['image'] = mappings[item_clean]
            
            # Match using NEW name too
            new_item_clean = clean_name(item['name'])
            if new_item_clean in mappings:
                item['image'] = mappings[new_item_clean]

            for prod in item.get('products', []):
                prod_clean = clean_name(prod['name'])
                if prod_clean in mappings:
                    prod['image'] = mappings[prod_clean]
                
                for sub in prod.get('products', []):
                    sub_clean = clean_name(sub['name'])
                    if sub_clean in mappings:
                        sub['image'] = mappings[sub_clean]

    with open(sw_path, 'w') as f:
        json.dump(data, f, indent=2)
    print("Software items renamed and images mapped.")

if __name__ == "__main__":
    main()
