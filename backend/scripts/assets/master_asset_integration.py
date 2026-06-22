import os
import json
import shutil
import re

BASE_DIR = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics"
DATA_DIR = os.path.join(BASE_DIR, "backend/data")
PUBLIC_DIR = os.path.join(BASE_DIR, "frontend/public")

# Define mappings from user request
MAPPINGS = {
    "RF & Microwave": {
        "header": "WebsiteData/RF & Microwave-20260424T101027Z-3-001/RF & Microwave/Main catagory Images  of RF components",
        "subcats": {
            "AMPLIFIER Products": "WebsiteData/RF & Microwave-20260424T101027Z-3-001/RF & Microwave/AMPLIFIER Products/Images",
            "FILTER Products": "WebsiteData/RF & Microwave-20260424T101027Z-3-001/RF & Microwave/FILTER Products/Images",
            "RF Switches": "WebsiteData/RF & Microwave-20260424T101027Z-3-001/RF & Microwave/RF Switches/Images",
            "Isolators and Circulators": "WebsiteData/RF & Microwave-20260424T101027Z-3-001/RF & Microwave/Isolators and circulators -Products/images",
            "Waveguide Components": "WebsiteData/RF & Microwave-20260424T101027Z-3-001/RF & Microwave/Main catagory Images  of RF components/Waveguide.jpg"
        }
    },
    "Software": {
        "header": "WebsiteData/Software  - Design and Simulation modules/CADENCE FIDELITY CFD SOFTWARE/CadenceCFD.png",
        "subcats": {
            "COMSOL Multiphysics": "WebsiteData/Software  - Design and Simulation modules/Cosmol/resources",
            "Cadence Fidelity CFD Software": "WebsiteData/Software  - Design and Simulation modules/CADENCE FIDELITY CFD SOFTWARE"
        }
    },
    "Test and Measurement": {
        "header": "WebsiteData/Test & Measurement (2)/Images-20260424T125342Z-3-001/Images/ENV Chamber/vibration-test-chamber.jpg",
        "subcats": {
            "Environmental Test Chambers": "WebsiteData/Test & Measurement (2)/Images-20260424T125342Z-3-001/Images/ENV Chamber",
            "Vibration Test Systems": "WebsiteData/Test & Measurement (2)/Images-20260424T125342Z-3-001/Images/ENV Chamber",
            "EMI/EMC Solutions": "WebsiteData/Test & Measurement (2)/Images-20260424T125342Z-3-001/Images/EMC & Anachoic",
            "Robotics": "WebsiteData/Test & Measurement (2)/Images-20260424T125342Z-3-001/Images/Robotics"
        }
    }
}

def clean_name(name):
    return re.sub(r'[^a-zA-Z0-9]', '_', name).strip('_')

def copy_and_match(cat_name, subcat_name, source_path, target_folder):
    target_dir = os.path.join(PUBLIC_DIR, target_folder)
    os.makedirs(target_dir, exist_ok=True)
    
    copied_files = []
    if os.path.isfile(source_path):
        fname = os.path.basename(source_path)
        safe_fname = clean_name(os.path.splitext(fname)[0]) + os.path.splitext(fname)[1]
        dest = os.path.join(target_dir, safe_fname)
        shutil.copy2(source_path, dest)
        return [os.path.join(target_folder, safe_fname)]
        
    if os.path.isdir(source_path):
        for f in os.listdir(source_path):
            if f.lower().endswith(('.png', '.jpg', '.jpeg', '.webp')):
                safe_fname = clean_name(os.path.splitext(f)[0]) + os.path.splitext(f)[1]
                dest = os.path.join(target_dir, safe_fname)
                shutil.copy2(os.path.join(source_path, f), dest)
                copied_files.append(os.path.join(target_folder, safe_fname))
                
    return copied_files

def fuzzy_match_file(name, file_list):
    name_norm = clean_name(name).lower()
    for f in file_list:
        f_norm = clean_name(os.path.basename(f)).lower()
        if name_norm in f_norm or f_norm in name_norm:
            return f
    return None

def main():
    # 1. Update RF & Microwave JSON
    rf_json_path = os.path.join(DATA_DIR, "rfnmc copy.json")
    with open(rf_json_path, 'r') as f:
        rf_data = json.load(f)
        
    for cat in rf_data:
        if "RF" in cat['title']:
            # Header
            header_files = copy_and_match("RF", "Header", MAPPINGS["RF & Microwave"]["header"], "rf_assets/headers")
            if header_files: cat['headerImage'] = header_files[0]
            
            for item in cat['items']:
                name = item['name']
                source = MAPPINGS["RF & Microwave"]["subcats"].get(name)
                if not source:
                    # Try fuzzy matching subcat name
                    for key in MAPPINGS["RF & Microwave"]["subcats"]:
                        if key.lower() in name.lower():
                            source = MAPPINGS["RF & Microwave"]["subcats"][key]
                            break
                
                if source:
                    folder_name = clean_name(name)
                    files = copy_and_match("RF", name, source, f"rf_assets/{folder_name}")
                    if files:
                        item['image'] = files[0] # Subcat image
                        # Patch products
                        for prod in item.get('products', []):
                            match = fuzzy_match_file(prod['name'], files)
                            if match:
                                prod['image'] = match
                                print(f"Matched product: {prod['name']} -> {match}")
                            elif "AMPLIFIER" in name:
                                # For amplifiers, user said use this for products also
                                prod['image'] = files[0]

    with open(rf_json_path, 'w') as f:
        json.dump(rf_data, f, indent=2)

    # 2. Update T&M
    tnm_json_path = os.path.join(DATA_DIR, "tnm_enriched.json")
    with open(tnm_json_path, 'r') as f:
        tnm_data = json.load(f)
        
    for cat in tnm_data:
        # Header
        header_files = copy_and_match("TNM", "Header", MAPPINGS["Test and Measurement"]["header"], "tnm_assets/headers")
        if header_files: cat['headerImage'] = header_files[0]
        
        for item in cat['items']:
            name = item['name']
            source = MAPPINGS["Test and Measurement"]["subcats"].get(name)
            if not source:
                for key in MAPPINGS["Test and Measurement"]["subcats"]:
                    if key.lower() in name.lower():
                        source = MAPPINGS["Test and Measurement"]["subcats"][key]
                        break
            
            if source:
                folder_name = clean_name(name)
                files = copy_and_match("TNM", name, source, f"tnm_assets/{folder_name}")
                if files:
                    item['image'] = files[0]
                    for prod in item.get('products', []):
                        match = fuzzy_match_file(prod['name'], files)
                        if match: prod['image'] = match

    with open(tnm_json_path, 'w') as f:
        json.dump(tnm_data, f, indent=2)

    # 3. Update Software
    sw_json_path = os.path.join(DATA_DIR, "Software_enriched.json")
    with open(sw_json_path, 'r') as f:
        sw_data = json.load(f)
        
    for cat in sw_data:
        header_files = copy_and_match("SW", "Header", MAPPINGS["Software"]["header"], "software_assets/headers")
        if header_files: cat['headerImage'] = header_files[0]
        
        for item in cat['items']:
            name = item['name']
            source = MAPPINGS["Software"]["subcats"].get(name)
            if not source:
                for key in MAPPINGS["Software"]["subcats"]:
                    if key.lower() in name.lower():
                        source = MAPPINGS["Software"]["subcats"][key]
                        break
            
            if source:
                folder_name = clean_name(name)
                files = copy_and_match("SW", name, source, f"software_assets/{folder_name}")
                if files:
                    item['image'] = files[0]
                    for prod in item.get('products', []):
                        match = fuzzy_match_file(prod['name'], files)
                        if match: prod['image'] = match

    with open(sw_json_path, 'w') as f:
        json.dump(sw_data, f, indent=2)

if __name__ == "__main__":
    main()
