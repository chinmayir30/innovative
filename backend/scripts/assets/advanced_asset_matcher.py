import os
import json
import re
from bs4 import BeautifulSoup

BASE_DIR = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics"
DATA_DIR = os.path.join(BASE_DIR, "backend/data")
PUBLIC_DIR = os.path.join(BASE_DIR, "frontend/public")
COMSOL_DIR = os.path.join(BASE_DIR, "WebsiteData/Software  - Design and Simulation modules/Cosmol")

def clean_name(name):
    return re.sub(r'[^a-zA-Z0-9]', '_', name).strip('_').lower()

def get_comsol_mapping():
    mapping = {}
    html_files = [f for f in os.listdir(COMSOL_DIR) if f.endswith('.html')]
    for html_file in html_files:
        with open(os.path.join(COMSOL_DIR, html_file), 'r') as f:
            soup = BeautifulSoup(f, 'html.parser')
            rows = soup.find_all('tr')
            for row in rows:
                cols = row.find_all('td')
                if len(cols) >= 3:
                    name_cell = cols[0].get_text().strip()
                    img = row.find('img')
                    if img and img.get('src'):
                        mapping[clean_name(name_cell)] = os.path.join("software_assets/COMSOL_Multiphysics", os.path.basename(img['src']))
    return mapping

COMSOL_MAP = get_comsol_mapping()

# Specific T&M Overrides
TM_OVERRIDES = {
    "Environmental Test Chambers": "tnm_assets/Environmental_Test_Chambers/Walk_in_Chamber.jpg",
    "Vibration Test Systems": "tnm_assets/Vibration_Test_Systems/vibration_test_chamber.jpg",
    "EMI/EMC Solutions": "tnm_assets/EMI_EMC_Solutions/EMI_EMC_Chamber.jpg",
    "Robotics": "tnm_assets/Robotics/Robotics___humanoid.jpg"
}

# RF Specific Overrides
RF_OVERRIDES = {
    "RF & Microwave": "rf_assets/headers/Amplifier.png",
    "FILTER Products": "rf_assets/FILTER_Products/Filter_Group_Product_Image.jpg",
    "Isolators and Circulators": "rf_assets/Isolators_and_Circulators/RADIC.jpg",
    "RF Switches": "rf_assets/RF_Switches/ELECTRO_MACHNICAL_COAXIAL_RF_SWITCHES.jpg"
}

def main():
    # 1. Update Test and Measurement
    tnm_path = os.path.join(DATA_DIR, "tnm_enriched.json")
    with open(tnm_path, 'r') as f:
        data = json.load(f)
    for cat in data:
        cat['headerImage'] = "tnm_assets/headers/vibration_test_chamber.jpg"
        for item in cat['items']:
            if item['name'] in TM_OVERRIDES:
                item['image'] = TM_OVERRIDES[item['name']]
    with open(tnm_path, 'w') as f:
        json.dump(data, f, indent=2)

    # 2. Update RF & Microwave
    rf_path = os.path.join(DATA_DIR, "rfnmc copy.json")
    with open(rf_path, 'r') as f:
        data = json.load(f)
    for cat in data:
        cat['headerImage'] = RF_OVERRIDES["RF & Microwave"]
        for item in cat['items']:
            if item['name'] in RF_OVERRIDES:
                item['image'] = RF_OVERRIDES[item['name']]
    with open(rf_path, 'w') as f:
        json.dump(data, f, indent=2)

    # 3. Update Software (COMSOL specific mapping)
    sw_path = os.path.join(DATA_DIR, "Software_enriched.json")
    with open(sw_path, 'r') as f:
        data = json.load(f)
    for cat in data:
        for item in cat['items']:
            # Subcategory image mapping
            if "Cadence" in item['name']:
                item['image'] = "software_assets/Cadence_Fidelity_CFD_Software/CadenceCFD.png"
            elif "RCP" in item['name']:
                item['image'] = "software_assets/RCP___HIL/Software.png"
            
            # Product image mapping from COMSOL_MAP
            for prod in item.get('products', []):
                name_clean = clean_name(prod['name'])
                # Fuzzy match: check if name_clean starts with or is contained in map keys
                found = False
                for key in COMSOL_MAP:
                    if key in name_clean or name_clean in key:
                        prod['image'] = COMSOL_MAP[key]
                        print(f"Matched {prod['name']} -> {COMSOL_MAP[key]}")
                        found = True
                        break
                
                # Manual override for AC/DC specifically
                if not found and "ac/dc" in name_clean:
                    # Search specifically for cellImage_..._0.jpg
                    prod['image'] = "software_assets/COMSOL_Multiphysics/cellImage_614637157_0.jpg"

    with open(sw_path, 'w') as f:
        json.dump(data, f, indent=2)

if __name__ == "__main__":
    main()
