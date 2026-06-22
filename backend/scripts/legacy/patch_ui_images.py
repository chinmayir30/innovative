import json
import os

BASE_DIR = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics"
DATA_DIR = os.path.join(BASE_DIR, "backend/data")

def patch_json(filename, category_name, subcat_mappings, header_image=None):
    file_path = os.path.join(DATA_DIR, filename)
    if not os.path.exists(file_path):
        print(f"File not found: {filename}")
        return
        
    with open(file_path, 'r') as f:
        data = json.load(f)
        
    for cat in data:
        if cat['title'].lower().strip() == category_name.lower().strip():
            if header_image:
                cat['headerImage'] = header_image
                print(f"Updated header for {category_name} -> {header_image}")
            
            for item in cat.get('items', []):
                name = item['name'].strip()
                if name in subcat_mappings:
                    item['image'] = subcat_mappings[name]
                    print(f"Updated item {name} -> {subcat_mappings[name]}")
                    
    with open(file_path, 'w') as f:
        json.dump(data, f, indent=2)

# 1. Test and Measurement
patch_json("tnm_enriched.json", "Test and Measurement", {
    "Environmental Test Chambers": "Walk_in_Chamber.jpg",
    "Vibration Test Systems": "Vibration_Shaker.jpg",
    "EMI/EMC Solutions": "EMC_Chamber.jpg"
}, header_image="vibration-test-chamber.jpg")

# 2. RF & Microwave
patch_json("rfnmc copy.json", "RF & Microwave", {
    "FILTER Products": "Filter-Group-Product-Image.jpg",
    "Isolators and Circulators": "rf_assets/Isolators/images/RADIC.jpg"
}, header_image="rf_assets/Filters/images/Filter_Group.png") # (Wait, let me check if this exists)

# 3. Software
patch_json("Software_enriched.json", "Software", {}, header_image="Fluid Flow &Heat Transfer Modules.png")

print("Patching complete.")
