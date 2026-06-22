import os
import json

BASE_DIR = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics"
DATA_DIR = os.path.join(BASE_DIR, "backend/data")

PRODUCT_OVERRIDES = {
    "Robotics & Humanoids": "tnm_assets/Robotics/Robotics___humanoid.jpg",
    "AMPLIFIER Products": "rf_assets/headers/Amplifier.png",
    "FILTER Products": "rf_assets/FILTER_Products/Filter_Group_Product_Image.jpg",
    "Isolators and Circulators": "rf_assets/Isolators_and_Circulators/RADIC.jpg",
    "RF Switches": "rf_assets/RF_Switches/ELECTRO_MACHNICAL_COAXIAL_RF_SWITCHES.jpg"
}

def patch_json(filename):
    path = os.path.join(DATA_DIR, filename)
    if not os.path.exists(path): return
    
    with open(path, 'r') as f:
        data = json.load(f)
        
    updated_count = 0
    for cat in data:
        for item in cat.get('items', []):
            if item['name'] in PRODUCT_OVERRIDES:
                item['image'] = PRODUCT_OVERRIDES[item['name']]
                updated_count += 1
            
            for prod in item.get('products', []):
                if prod['name'] in PRODUCT_OVERRIDES:
                    prod['image'] = PRODUCT_OVERRIDES[prod['name']]
                    updated_count += 1
                
                for subprod in prod.get('products', []):
                    if subprod['name'] in PRODUCT_OVERRIDES:
                        subprod['image'] = PRODUCT_OVERRIDES[subprod['name']]
                        updated_count += 1
    
    with open(path, 'w') as f:
        json.dump(data, f, indent=2)
    print(f"Patched {filename}: {updated_count} subcat/prod overrides applied.")

def main():
    patch_json("rfnmc copy.json")
    patch_json("tnm_enriched.json")
    patch_json("Software_enriched.json")

if __name__ == "__main__":
    main()
