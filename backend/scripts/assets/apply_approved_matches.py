import os
import json

BASE_DIR = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics"
DATA_DIR = os.path.join(BASE_DIR, "backend/data")

# APPROVED MAPPINGS
APPROVED = {
    "Tapered Anechoic Chamber (TAC) \u2013 Compact Far-Field EMC Chamber": "tnm_assets/EMI_EMC_Solutions/Tampered_Chamber.jpeg",
    "EMC Software Suite": "SoftwareNew.jpg",
    "Fully Anechoic Chamber (FAC) for Antenna Far-Field Measurements": "EMI_EMC_Chamber.jpg",
    "Reverberation Chamber (RVC)": "tnm_assets/EMI_EMC_Solutions/Reverberation_chamber_1024x683.jpg",
    "Shielded Enclosures & Chambers": "tnm_assets/EMI_EMC_Solutions/Shielding_Room.jpg",
    "Salt Spray Chamber": "Salt_Chamber_no_bg.png",
    "IE-SPDT-0910-XX-DataSheet": "rf_assets/Switches/images/IE-HPS-0910-SPDT-XX.png",
    "Ku-Band 1 kW SSPA": "Amplifiers/SSPA Ku Band_no_bg.png"
}

def patch_json(filename):
    path = os.path.join(DATA_DIR, filename)
    if not os.path.exists(path): return
    
    with open(path, 'r') as f:
        data = json.load(f)
        
    updated_count = 0
    for cat in data:
        for item in cat.get('items', []):
            if item['name'] in APPROVED:
                item['image'] = APPROVED[item['name']]
                updated_count += 1
            
            for prod in item.get('products', []):
                # Clean name comparison for unicode issues
                p_name = prod['name'].replace('\u2013', '-').replace('\u2014', '-')
                found = False
                for key in APPROVED:
                    if key.replace('\u2013', '-').replace('\u2014', '-') == p_name:
                        prod['image'] = APPROVED[key]
                        updated_count += 1
                        found = True
                        break
                
                for subprod in prod.get('products', []):
                    s_name = subprod['name'].replace('\u2013', '-').replace('\u2014', '-')
                    for key in APPROVED:
                        if key.replace('\u2013', '-').replace('\u2014', '-') == s_name:
                            subprod['image'] = APPROVED[key]
                            updated_count += 1
                            break
    
    with open(path, 'w') as f:
        json.dump(data, f, indent=2)
    print(f"Patched {filename}: {updated_count} approved overrides applied.")

if __name__ == "__main__":
    patch_json("tnm_enriched.json")
    patch_json("rfnmc copy.json")
    patch_json("Software_enriched.json")
