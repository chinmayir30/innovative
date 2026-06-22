import os
import json

BASE_DIR = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics"
DATA_DIR = os.path.join(BASE_DIR, "backend/data")

PRODUCT_OVERRIDES = {
    # Vibration
    "Electrodynamic Vibration Shakers": "tnm_assets/Vibration_Test_Systems/Vibration_Shaker.jpg",
    "Mechanical Shock Test Machines": "tnm_assets/Vibration_Test_Systems/shock-test-machine-500x500.webp",
    "Bump Test Machines": "tnm_assets/Vibration_Test_Systems/bump-test-machine.png",
    "Acceleration Test Machines": "tnm_assets/Vibration_Test_Systems/centrifuze_Accelararion.jpg",
    
    # ENV
    "Walk-in Test Chambers": "tnm_assets/Environmental_Test_Chambers/Walk_in_Chamber.jpg",
    "Climatic Chambers": "tnm_assets/Environmental_Test_Chambers/Temparature_Chamber.jpg",
    "Thermal Shock Chambers": "tnm_assets/Environmental_Test_Chambers/vibration_test_chamber.jpg",
    "Solar Simulation Chambers": "tnm_assets/Environmental_Test_Chambers/Solar_Test_Chamber.jpeg",
    "Altitude & Pressure Chambers": "tnm_assets/Environmental_Test_Chambers/Combined_Altitude_Temparature_Humidity.jpg",
    "Rain Test Chambers": "tnm_assets/Environmental_Test_Chambers/Rain_Chamber.jpg",
    "Battery Test Chambers": "tnm_assets/Environmental_Test_Chambers/Batery_Test_Chamber.jpg",
    "Combined Environmental–Vibration Systems": "tnm_assets/Vibration_Test_Systems/vibration_test_chamber.jpg"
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
    print(f"Patched {filename}: {updated_count} T&M overrides applied.")

if __name__ == "__main__":
    patch_json("tnm_enriched.json")
