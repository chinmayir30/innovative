import json
import os
import re

# Paths
BASE_DIR = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics"
JSON_PATH = os.path.join(BASE_DIR, "backend/rfnmcOG copy.json")
CONVERTED_DIR = os.path.join(BASE_DIR, "WebsiteData/RF & Microwave-20260424T101027Z-3-001/converted")

MAPPING = {
    "AMPLIFIER Products": "Amplifier_readable.json",
    "FILTER Products": "Filter_readable.json",
    "Isolators and Circulators": "Isolator_Circulator_readable.json",
    "Switches": "Switch_readable.json",
    "Waveguide Components": "Waveguide_readable.json"
}

def clean_text(text):
    if not text: return ""
    if not isinstance(text, str): text = str(text)
    return text.strip()

def extract_from_vertical_structure(rows):
    products = {}
    current_pname = None
    current_data = {'overview': '', 'description': '', 'features': [], 'applications': [], 'electrical': [], 'mechanical': []}
    current_section = None
    
    for row in rows:
        if not row: continue
        line = " ".join([clean_text(c) for c in row if c]).strip()
        if not line: continue
        
        match = re.match(r'^\d+[\)\.]\s*(.*)', line)
        if match:
            if current_pname:
                products[current_pname] = dict(current_data)
            current_pname = match.group(1).strip()
            current_pname = current_pname.split("DataSheet")[0].strip()
            current_data = {'overview': '', 'description': '', 'features': [], 'applications': [], 'electrical': [], 'mechanical': []}
            current_section = None
            continue
            
        l_line = line.lower()
        if l_line == "overview": current_section = "overview"
        elif l_line == "description": current_section = "description"
        elif l_line == "features": current_section = "features"
        elif l_line == "applications": current_section = "applications"
        elif "electrical specifications" in l_line: current_section = "electrical"
        elif "mechanical specifications" in l_line: current_section = "mechanical"
        elif current_section:
            if current_section in ['overview', 'description']:
                current_data[current_section] += line + " "
            elif current_section in ['features', 'applications']:
                current_data[current_section].append(line)
            elif current_section in ['electrical', 'mechanical']:
                p_text = " : ".join([clean_text(c) for c in row if c])
                current_data[current_section].append(p_text)
                
    if current_pname:
        products[current_pname] = dict(current_data)
    return products

def extract_overview_and_specs(source_json_path, cat_key):
    if not os.path.exists(source_json_path): return {}, {}

    with open(source_json_path, 'r') as f: data = json.load(f)
    sheets = data.get('sheets', {})
    cat_overview = {'features': [], 'description': '', 'applications': []}
    product_data = {}

    if cat_key == "Switches":
        all_rows = []
        for s in sheets.values(): all_rows.extend(s.get('rows', []))
        return cat_overview, extract_from_vertical_structure(all_rows)

    # Overview
    for s_name, sheet in sheets.items():
        if "Overview" in s_name:
            cur = None
            for row in sheet.get('rows', []):
                if not row or len(row) < 2: continue
                val = clean_text(row[1])
                if not val: continue
                lval = val.lower()
                if "general overview" in lval or "description" in lval: cur = "description"
                elif "features" in lval: cur = "features"
                elif "applications" in lval: cur = "applications"
                elif cur:
                    if cur == "description" and len(val) > 20: cat_overview['description'] += val + " "
                    else: cat_overview[cur].extend([i.strip() for i in re.split(r'[\n•\-]', val) if i.strip()])

    # Product list
    for s_name, sheet in sheets.items():
        rows = sheet.get('rows', [])
        name_col, spec_col = -1, -1
        
        # Hardcoded overrides for known files
        if "Isolator" in cat_key: name_col, spec_col = 0, 1
        elif "Waveguide" in cat_key: name_col, spec_col = 1, 2
        elif "Amplifier" in cat_key: name_col, spec_col = 1, 2
        elif "Filter" in cat_key: name_col, spec_col = 1, 2
        
        # Automatic detection (if not already set or as a double check)
        for row in rows[:100]:
            rv = [clean_text(c).upper() for c in row if c]
            if any(h in rv for h in ["MODEL NUMBER", "PART NUMBER", "PART NUMBER / PRODUCT NAME"]):
                for ci, c in enumerate(row):
                    v = clean_text(c).upper()
                    if "MODEL" in v or "PART" in v: name_col = ci
                    elif "DESCRIPTION" in v or "SPEC" in v: spec_col = ci
                break

        if name_col == -1: name_col, spec_col = 1, 2 # absolute fallback

        for row in rows:
            if not row or len(row) <= name_col: continue
            name = clean_text(row[name_col])
            if not name or len(name) < 3 or any(w in name.upper() for w in ["MODEL NUMBER", "PART NUMBER", "PRODUCT NAME", "DESCRIPTION"]): continue
            
            spec = ""
            if spec_col != -1 and len(row) > spec_col:
                spec = clean_text(row[spec_col])
            
            if not spec: # Heuristic: any other non-empty col
                for ci, cell in enumerate(row):
                    if ci != name_col and clean_text(cell):
                        spec = clean_text(cell); break
            
            if spec:
                clean_name = re.sub(r'^\d+[\)\.]\s*', '', name).strip()
                product_data[clean_name] = spec

    return cat_overview, product_data

def update_product_recursive(products, cat_overview, product_data, cat_key):
    u = 0
    for p in products:
        if p.get('products'): u += update_product_recursive(p['products'], cat_overview, product_data, cat_key)
        
        if 'overview' in p:
            pn = re.sub(r'[^A-Z0-9]', '', p.get('name', '').upper())
            found = None
            if pn:
                for sn, sd in product_data.items():
                    sn_norm = re.sub(r'[^A-Z0-9]', '', sn.upper())
                    if len(sn_norm) > 3 and (sn_norm in pn or pn in sn_norm):
                        found = sd; break
            
            ov = p['overview']
            if cat_key == "Switches" and isinstance(found, dict):
                if found['description']: ov['description'] = found['description'].strip()
                if found['features']: ov['features'] = found['features']
                if found['applications']: ov['applications'] = found['applications']
                if 'specifications' not in p: p['specifications'] = {'electrical': [], 'mechanical': []}
                p['specifications']['electrical'] = list(dict.fromkeys(p['specifications'].get('electrical', []) + found['electrical']))
                u += 1
            elif found and isinstance(found, str):
                if 'specifications' not in p: p['specifications'] = {'electrical': [], 'mechanical': []}
                if 'electrical' not in p['specifications']: p['specifications']['electrical'] = []
                if not any(found in s for s in p['specifications']['electrical']):
                    p['specifications']['electrical'].insert(0, f"Spec: {found}")
                u += 1
            
            if not ov.get('description'): ov['description'] = cat_overview['description']
            if not ov.get('features'): ov['features'] = cat_overview['features']
            if not ov.get('applications'): ov['applications'] = cat_overview['applications']
    return u

def main():
    print(f"Loading {JSON_PATH}")
    with open(JSON_PATH, 'r') as f: data = json.load(f)
    items = data[0].get('items', [])
    for item in items:
        name = item.get('name')
        if name in MAPPING:
            print(f"Processing {name}...")
            src = os.path.join(CONVERTED_DIR, MAPPING[name])
            cat_ov, p_data = extract_overview_and_specs(src, name)
            print(f"  Extracted {len(p_data)} items from source")
            if 'products' in item:
                count = update_product_recursive(item['products'], cat_ov, p_data, name)
                print(f"  Matched and updated {count} items")
    with open(JSON_PATH, 'w') as f: json.dump(data, f, indent=2)
    print("Done!")

if __name__ == "__main__": main()
