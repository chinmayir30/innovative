"""
ENRICH T&M AND SOFTWARE JSON
Matches product names to existing assets in frontend/public using fuzzy logic.
Enriches image, datasheet, and document paths.
"""
import json
import os
import re

BASE_DIR = "/mnt/GameSpace/prth.old.files/codebase/innovate_electronics"
PUBLIC_DIR = os.path.join(BASE_DIR, "frontend/public")

def get_public_files():
    files = []
    for root, dirs, filenames in os.walk(PUBLIC_DIR):
        for f in filenames:
            rel_path = os.path.relpath(os.path.join(root, f), PUBLIC_DIR)
            files.append(rel_path)
    return files

public_files = get_public_files()

def find_best_match(name, files, ext_list):
    # Clean name
    clean_name = re.sub(r'[^a-zA-Z0-9]', ' ', name).lower().strip()
    words = clean_name.split()
    if not words: return None
    
    best_file = None
    max_matches = 0
    
    for f in files:
        f_lower = f.lower()
        if not any(f_lower.endswith(ext) for ext in ext_list):
            continue
            
        f_clean = re.sub(r'[^a-zA-Z0-9]', ' ', f_lower)
        matches = sum(1 for word in words if word in f_clean)
        
        if matches > max_matches:
            max_matches = matches
            best_file = f
        elif matches == max_matches and matches > 0:
            # Prefer shorter filename if matches are equal
            if len(f) < len(best_file or f):
                best_file = f
                
    if max_matches >= min(len(words), 2): # At least 2 words match or entire name
        return best_file
    return None

def enrich_json(file_path):
    with open(file_path, 'r') as f:
        data = json.load(f)
        
    for cat in data:
        for item in cat.get('items', []):
            for prod in item.get('products', []):
                # Match Image
                if not prod.get('image'):
                    match = find_best_match(prod['name'], public_files, ['.jpg', '.png', '.jpeg', '.webp'])
                    if match:
                        prod['image'] = match
                        print(f"Matched Image: {prod['name']} -> {match}")
                
                # Match Datasheet
                lib = prod.get('library', {})
                if not lib.get('datasheet'):
                    match = find_best_match(prod['name'], public_files, ['.pdf'])
                    if match:
                        lib['datasheet'] = match
                        print(f"Matched Datasheet: {prod['name']} -> {match}")
                
                # Also check documents array
                if not lib.get('documents'):
                    # Look for other related PDFs
                    related = [f for f in public_files if f.endswith('.pdf') and any(w in f.lower() for w in prod['name'].lower().split() if len(w) > 3)]
                    if related:
                        lib['documents'] = list(set(related[:3]))
                
                prod['library'] = lib
                
    return data

print("Enriching Test and Measurement...")
tnm_enriched = enrich_json(os.path.join(BASE_DIR, "WebsiteData/tnm.json"))
with open(os.path.join(BASE_DIR, "WebsiteData/tnm_enriched.json"), 'w') as f:
    json.dump(tnm_enriched, f, indent=2)

print("\nEnriching Software...")
sw_enriched = enrich_json(os.path.join(BASE_DIR, "WebsiteData/Software.json"))
with open(os.path.join(BASE_DIR, "WebsiteData/Software_enriched.json"), 'w') as f:
    json.dump(sw_enriched, f, indent=2)

print("\nDone!")
