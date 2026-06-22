import os
import json
import re

BASE_DIR = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics"
DATA_DIR = os.path.join(BASE_DIR, "backend/data")

PRODUCT_OVERRIDES = {
    # RF
    "L-Band / UHF Radar Amplifiers": "rf_assets/AMPLIFIER_Products/Amplifier_GaN_RadarLineup_L_S_C_Band.png",
    "S-Band Radar Amplifiers": "rf_assets/AMPLIFIER_Products/Amplifier_GaN_RadarLineup_L_S_C_Band.png",
    "C-Band Radar Amplifiers": "rf_assets/AMPLIFIER_Products/Amplifier_GaN_RadarLineup_L_S_C_Band.png",
    "SSPA / GaN Amplifiers": "rf_assets/AMPLIFIER_Products/Amplifier_SSPA_Ku_Band.jpeg",
    "Wideband Amplifiers": "rf_assets/AMPLIFIER_Products/Amplifier_GaN_Wideband_Jamming.png",
    
    # TNM
    "10 m EMI/EMC Chamber (Full Compliance)": "tnm_assets/EMI_EMC_Solutions/EMI_EMC_Chamber_10_Mtr.jpg",
    "3 m EMI/EMC Chamber (Semi / Fully Anechoic)": "tnm_assets/EMI_EMC_Solutions/EMI_EMC_Chamber.jpg",
    "5 m EMI/EMC Chamber (Compliance)": "tnm_assets/EMI_EMC_Solutions/EMI_EMC_Chamber.jpg",
    "Walk-in Test Chambers": "tnm_assets/Environmental_Test_Chambers/Walk_in_Chamber.jpg",
    "Altitude & Pressure Chambers": "tnm_assets/Environmental_Test_Chambers/Combined_Altitude_Temparature_Humidity_.jpg",
    "Thermal Shock Chambers": "tnm_assets/Environmental_Test_Chambers/Tampered_Chamber.jpeg",
    "Electrodynamic Vibration Shakers": "tnm_assets/Vibration_Test_Systems/vibration_test_chamber.jpg",
    "Mechanical Shock Test Machines": "tnm_assets/Vibration_Test_Systems/vibration_test_chamber.jpg",
    "Bump Test Machines": "tnm_assets/Vibration_Test_Systems/vibration_test_chamber.jpg",
    "Acceleration Test Machines": "tnm_assets/Vibration_Test_Systems/vibration_test_chamber.jpg",
    
    # Software
    "AC/DC Module": "software_assets/COMSOL_Multiphysics/cellImage_614637157_0.jpg",
    "Plasma Module": "software_assets/COMSOL_Multiphysics/cellImage_614637157_1.jpg",
    "Semiconductor Module": "software_assets/COMSOL_Multiphysics/image_614637157_0.jpg",
    "RF Module": "software_assets/COMSOL_Multiphysics/image_614637157_4.jpg"
}

def patch_json(filename):
    path = os.path.join(DATA_DIR, filename)
    if not os.path.exists(path): return
    
    with open(path, 'r') as f:
        data = json.load(f)
        
    updated_count = 0
    for cat in data:
        for item in cat.get('items', []):
            for prod in item.get('products', []):
                # Check top level product
                if prod['name'] in PRODUCT_OVERRIDES:
                    prod['image'] = PRODUCT_OVERRIDES[prod['name']]
                    updated_count += 1
                
                # Check nested products
                for subprod in prod.get('products', []):
                    if subprod['name'] in PRODUCT_OVERRIDES:
                        subprod['image'] = PRODUCT_OVERRIDES[subprod['name']]
                        updated_count += 1
    
    with open(path, 'w') as f:
        json.dump(data, f, indent=2)
    print(f"Patched {filename}: {updated_count} overrides applied.")

def main():
    patch_json("rfnmc copy.json")
    patch_json("tnm_enriched.json")
    patch_json("Software_enriched.json")

if __name__ == "__main__":
    main()
