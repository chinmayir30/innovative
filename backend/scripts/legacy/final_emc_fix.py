import os
import json

BASE_DIR = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics"
DATA_DIR = os.path.join(BASE_DIR, "backend/data")

# FINAL MAPPINGS from user request
FINAL_OVERRIDES = {
    # EMI/EMC specific products
    "EMC Absorbers": "tnm_assets/EMI_EMC_Solutions/EMI_EMC__Absorber.png",
    "Robotics & Humanoids": "tnm_assets/EMI_EMC_Solutions/Robotics_&_humanoid.jpg",
    "Multi-Axis Positioners": "tnm_assets/EMI_EMC_Solutions/Multi_axis_antenna_positioner_i1.jpg",
    "Compact Antenna Test Range (CATR)": "tnm_assets/EMI_EMC_Solutions/CATR_Chamber.jpg",
    "EMC Scanner \u2013 Y.I.C. Technologies": "tnm_assets/EMI_EMC_Solutions/EMScanner.jpg",
    "10 m EMI/EMC Chamber (Full Compliance)": "EMI_EMC_Chamber_10_Mtr.jpg",
    "5 m EMI/EMC Chamber (Compliance)": "EMI_EMC_Chamber.jpg",
    "3 m EMI/EMC Chamber (Semi / Fully Anechoic)": "EMI_EMC_Chamber.jpg",
    
    # Ensuring subcategories are also covered
    "EMI/EMC Solutions": "tnm_assets/EMI_EMC_Solutions/EMI_EMC_Chamber.jpg",
}

def patch_json(filename):
    path = os.path.join(DATA_DIR, filename)
    if not os.path.exists(path): return
    
    with open(path, 'r') as f:
        data = json.load(f)
        
    updated_count = 0
    for cat in data:
        for item in cat.get('items', []):
            # Normalization since user used some raw unicode hyphens etc
            if item['name'] in FINAL_OVERRIDES:
                item['image'] = FINAL_OVERRIDES[item['name']]
                updated_count += 1
            
            for prod in item.get('products', []):
                p_name = prod['name'].replace('\u2013', '-').replace('\u2014', '-')
                found_match = None
                for key in FINAL_OVERRIDES:
                    if key.replace('\u2013', '-').replace('\u2014', '-') == p_name:
                        found_match = key
                        break
                
                if found_match:
                    prod['image'] = FINAL_OVERRIDES[found_match]
                    updated_count += 1
                
                for subprod in prod.get('products', []):
                    s_name = subprod['name'].replace('\u2013', '-').replace('\u2014', '-')
                    found_sub_match = None
                    for key in FINAL_OVERRIDES:
                        if key.replace('\u2013', '-').replace('\u2014', '-') == s_name:
                            found_sub_match = key
                            break
                    if found_sub_match:
                        subprod['image'] = FINAL_OVERRIDES[found_sub_match]
                        updated_count += 1
    
    with open(path, 'w') as f:
        json.dump(data, f, indent=2)
    print(f"Patched {filename}: {updated_count} final overrides applied.")

if __name__ == "__main__":
    patch_json("tnm_enriched.json")
    patch_json("rfnmc copy.json")
