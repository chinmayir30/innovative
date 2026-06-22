"""
MASTER RF & MICROWAVE POPULATOR
Extracts RF product data from source filesystem (Excel/Images/PDFs).
Robust header detection and technical spec mapping.
"""
import json
import os
import re
import shutil
import pandas as pd

# Paths
BASE_DIR = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics"
JSON_PATH = os.path.join(BASE_DIR, "backend/rfnmcOG copy.json")
SOURCE_ROOT = os.path.join(BASE_DIR, "WebsiteData/RF & Microwave-20260424T101027Z-3-001/RF & Microwave")
PUBLIC_ROOT = os.path.join(BASE_DIR, "frontend/public/rf_assets")

MAPPING = {
    "AMPLIFIER Products": {"dir": "AMPLIFIER Products", "excel": "Amplifier Components.xlsx", "asset_dir": "Amplifiers"},
    "FILTER Products": {"dir": "FILTER Products", "excel": "Filter Components.xlsx", "asset_dir": "Filters"},
    "Isolators and Circulators": {"dir": "Isolators and circulators -Products", "excel": "Product descriptions Isolator and circulator.xlsx", "asset_dir": "Isolators"},
    "Switches": {"dir": "RF Switches", "excel": "Switches.xlsx", "asset_dir": "Switches"},
    "Waveguide Components": {"dir": "Waveguide Components", "excel": "waveguide components.xlsx", "asset_dir": "Waveguides"}
}

def normalize(text):
    if not text: return ""
    text = re.sub(r'^\d+[\)\.]\s*', '', str(text)).strip()
    return re.sub(r'[^A-Z0-9]', '', text.upper())

def clean_text(text):
    if not text: return ""
    return str(text).strip()

def process_excel(category_name, config):
    print(f"--- Processing {category_name} ---")
    cat_dir = os.path.join(SOURCE_ROOT, config['dir'])
    excel_path = os.path.join(cat_dir, config['excel'])
    product_data = {}
    
    if os.path.exists(excel_path):
        xl = pd.ExcelFile(excel_path)
        for sname in xl.sheet_names:
            if "Overview" in sname or "description" in sname.lower(): continue
            df = pd.read_excel(xl, sheet_name=sname, header=None)
            print(f"  Reading sheet: {sname} ({len(df)} rows)")
            
            # Find name column (heuristic)
            name_col = -1
            for idx, row in df.iterrows():
                vals = [str(v).upper() for v in row.values if not pd.isna(v)]
                if any(k in v for v in vals for k in ["MODEL", "PART", "PART NUMBER"]):
                    for i, v in enumerate(row.values):
                        if any(k in str(v).upper() for k in ["MODEL", "PART", "PART NUMBER"]):
                            name_col = i; break
                    break
            
            if name_col == -1: name_col = 0 # fallback
            
            for idx, row in df.iterrows():
                pname = clean_text(row[name_col])
                if len(pname) > 3 and not any(k in pname.upper() for k in ["MODEL", "PART", "DESCRIPTION", "NUMBER", "ISOLATOR", "FILTER", "WAVEGUIDE"]):
                    p_norm = normalize(pname)
                    if p_norm not in product_data:
                        product_data[p_norm] = {"raw_name": pname, "spec": "", "image": None, "datasheet": None}
                        # Use other columns as potential spec
                        for v in row.values:
                            v_str = clean_text(v)
                            if len(v_str) > 10 and v_str != pname:
                                product_data[p_norm]["spec"] = v_str; break

    # Asset matching (simplified)
    for root, dirs, files in os.walk(cat_dir):
        for f in files:
            f_norm = normalize(f.split('.')[0])
            ext = f.split('.')[-1].lower()
            for pn in product_data.keys():
                if pn == f_norm or (len(pn) > 6 and (pn in f_norm or f_norm in pn)):
                    if ext in ['png', 'jpg', 'jpeg', 'webp']:
                        dest_dir = os.path.join(PUBLIC_ROOT, config['asset_dir'], "images")
                        os.makedirs(dest_dir, exist_ok=True)
                        dest_path = os.path.join(dest_dir, f)
                        shutil.copy2(os.path.join(root, f), dest_path)
                        product_data[pn]['image'] = f"rf_assets/{config['asset_dir']}/images/{f}"
                    elif ext == 'pdf':
                        dest_dir = os.path.join(PUBLIC_ROOT, config['asset_dir'], "datasheets")
                        os.makedirs(dest_dir, exist_ok=True)
                        dest_path = os.path.join(dest_dir, f)
                        shutil.copy2(os.path.join(root, f), dest_path)
                        product_data[pn]['datasheet'] = f"rf_assets/{config['asset_dir']}/datasheets/{f}"
    return product_data

def update_json_recursive(products, product_data):
    count = 0
    for p in products:
        if 'products' in p and p['products']: count += update_json_recursive(p['products'], product_data)
        p_norm = normalize(p.get('name', ''))
        if p_norm in product_data:
            match = product_data[p_norm]
            if match['image']: p['image'] = match['image']
            if match['datasheet']:
                if 'library' not in p: p['library'] = {}
                p['library']['datasheet'] = match['datasheet']
            if match['spec']:
                if 'specifications' not in p: p['specifications'] = {'electrical': [], 'mechanical': []}
                if 'electrical' not in p['specifications']: p['specifications']['electrical'] = []
                if not any(match['spec'][:20] in str(s) for s in p['specifications']['electrical']):
                    p['specifications']['electrical'].append(match['spec'])
            count += 1
    return count

def main():
    with open(JSON_PATH, 'r') as f: data = json.load(f)
    for item in data[0]['items']:
        name = item.get('name')
        if name in MAPPING:
            pdata = process_excel(name, MAPPING[name])
            print(f"  Extracted {len(pdata)} products.")
            u = update_json_recursive(item.get('products', []), pdata)
            print(f"  Updated {u} items in JSON.")
    with open(JSON_PATH, 'w') as f: json.dump(data, f, indent=2)
    print("FINISHED")

if __name__ == "__main__": main()
