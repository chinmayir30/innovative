import json
import os
import re
from pathlib import Path

# Paths
TNM_JSON = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics/backend/data/tnm_enriched.json"
RF_JSON = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics/backend/data/rfnmc copy.json"
CONVERTED_DIR = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics/WebsiteData/RF & Microwave-20260424T101027Z-3-001/converted"

def normalize(name):
    if not name: return ""
    # Normalize dashes and whitespace
    name = name.lower()
    name = re.sub(r'[‑–—]', '-', name)
    name = re.sub(r'\s+', ' ', name)
    return name.strip()

def sync_vibration_image():
    print("Syncing Vibration Test Systems image...")
    with open(TNM_JSON, 'r', encoding='utf-8') as f:
        data = json.load(f)
    
    updated = False
    for category in data:
        for item in category.get('items', []):
            if item.get('name') == "Vibration Test Systems":
                item['image'] = "tnm_assets/Vibration_Test_Systems/Vibration_Shaker.jpg"
                updated = True
                print(f"Updated Vibration Test Systems image to {item['image']}")
    
    if updated:
        with open(TNM_JSON, 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
    else:
        print("Vibration Test Systems not found in TNM JSON.")

def load_rf_descriptions():
    print("Loading RF descriptions from converted files...")
    desc_map = {}
    if not os.path.exists(CONVERTED_DIR):
        print(f"Converted directory not found: {CONVERTED_DIR}")
        return desc_map
    
    for filename in os.listdir(CONVERTED_DIR):
        if filename.endswith(".json") and "readable" in filename.lower():
            filepath = os.path.join(CONVERTED_DIR, filename)
            try:
                with open(filepath, 'r', encoding='utf-8') as f:
                    content = json.load(f)
                    
                sheets = content.get('sheets', {})
                for sheet_name, sheet_data in sheets.items():
                    rows = sheet_data.get('rows', [])
                    for row in rows:
                        if len(row) >= 3:
                            name = normalize(row[1])
                            desc = row[2].strip() if row[2] else ""
                            if name and desc and len(name) > 3:
                                # Prioritize longer descriptions if duplicates exist
                                if name not in desc_map or len(desc) > len(desc_map[name]):
                                    desc_map[name] = desc
            except Exception as e:
                print(f"Error reading {filename}: {e}")
                
    print(f"Loaded {len(desc_map)} unique product descriptions.")
    return desc_map

def sync_rf_assets_and_descriptions():
    print("Syncing RF assets and descriptions...")
    desc_map = load_rf_descriptions()
    
    with open(RF_JSON, 'r', encoding='utf-8') as f:
        data = json.load(f)
    
    stats = {"images_updated": 0, "descriptions_updated": 0}
    
    GENERIC_DESC_START = "The product family includes compact, high-efficiency"

    def process_node(node, parent_image=None):
        name = node.get("name", "")
        current_image = node.get("image", "")
        
        # Determine effective image for propagation
        effective_image = current_image if current_image and not current_image.endswith("fallback.png") else parent_image
        
        # Check if it's a leaf product
        has_products = "products" in node and isinstance(node["products"], list) and len(node["products"]) > 0
        
        if not has_products or "tableSpecs" in node:
            # It's a leaf product
            # 1. Update image if missing
            if not current_image or current_image == "":
                if parent_image:
                    node["image"] = parent_image
                    stats["images_updated"] += 1
            
            # 2. Update description if generic or empty
            overview = node.get("overview", {})
            if isinstance(overview, dict):
                current_desc = overview.get("description", "")
                
                needs_desc = not current_desc or current_desc.strip().startswith(GENERIC_DESC_START) or len(current_desc) < 20
                
                if needs_desc:
                    norm_name = normalize(name)
                    if norm_name in desc_map:
                        if "overview" not in node: node["overview"] = {}
                        node["overview"]["description"] = desc_map[norm_name]
                        stats["descriptions_updated"] += 1
        
        # Recurse
        if "products" in node and isinstance(node["products"], list):
            for sub in node["products"]:
                process_node(sub, effective_image)
        
        # Special case for "items" at top level
        if "items" in node and isinstance(node["items"], list):
            for item in node["items"]:
                process_node(item, effective_image)

    # Start recursion from root
    if isinstance(data, list):
        for root_item in data:
            process_node(root_item)
    else:
        process_node(data)
    
    with open(RF_JSON, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    
    print(f"RF Sync complete: {stats}")

if __name__ == "__main__":
    sync_vibration_image()
    sync_rf_assets_and_descriptions()
