import os
import hashlib
import json
import re
import shutil
import argparse
from collections import defaultdict
from urllib.parse import urlparse, unquote

def get_file_content_hash(filepath):
    hasher = hashlib.sha256()
    with open(filepath, 'rb') as f:
        buf = f.read(65536)
        while len(buf) > 0:
            hasher.update(buf)
            buf = f.read(65536)
    return hasher.hexdigest()

def normalize_path(path):
    # Remove query params
    path = path.split('?')[0].split('#')[0]
    # URL decode
    path = unquote(path)
    # Convert to lowercase for case-insensitive matching
    return path.lower()

def get_asset_files(directory, extensions):
    assets = []
    for root, _, files in os.walk(directory):
        for file in files:
            ext = os.path.splitext(file)[1].lower()
            if ext in extensions:
                assets.append(os.path.join(root, file))
    return assets

def scan_text_for_references(filepaths, asset_basenames):
    # This will hold all normalized string literals that look like our filenames
    found_references = set()
    
    # Compile regex to match any of the basenames (case insensitive)
    # Using a set of basenames is faster if we just search for them as substrings
    # But files can be large, so we process line by line
    
    # We will just read each file and check for occurrences
    for filepath in filepaths:
        try:
            with open(filepath, 'r', encoding='utf-8', errors='ignore') as f:
                content = f.read().lower()
                for basename in asset_basenames:
                    if basename in content:
                        found_references.add(basename)
        except Exception as e:
            pass
            
    return found_references

def main():
    parser = argparse.ArgumentParser(description="Clean up unused and duplicate assets.")
    parser.add_argument('--public-dir', default='./frontend/public', help='Path to the public directory')
    parser.add_argument('--scan-dirs', nargs='+', default=['./frontend', './backend', './WebsiteData'], help='Paths to scan for references')
    parser.add_argument('--backup-dir', default='./backup_unused_assets', help='Path to move unused assets')
    parser.add_argument('--cleanup', action='store_true', help='Execute cleanup (move unused/duplicates). If not set, performs a dry run.')
    
    args = parser.parse_args()
    
    public_dir = os.path.abspath(args.public_dir)
    backup_dir = os.path.abspath(args.backup_dir)
    
    if not os.path.exists(public_dir):
        print(f"Error: Public directory does not exist: {public_dir}")
        return
        
    extensions = {'.png', '.jpg', '.jpeg', '.webp', '.pdf'}
    
    print(f"Scanning target assets in {public_dir}...")
    all_assets = get_asset_files(public_dir, extensions)
    print(f"Found {len(all_assets)} files matching target extensions.")
    
    # Group by hash
    hash_to_files = defaultdict(list)
    for asset in all_assets:
        file_hash = get_file_content_hash(asset)
        hash_to_files[file_hash].append(asset)
        
    print("Hashing completed.")
    
    # Gather codebase files to scan
    ignore_dirs = {'node_modules', '.git', '__pycache__', 'dist', 'build', '.next', 'backups', 'backup_unused_assets'}
    scan_filepaths = []
    for d in args.scan_dirs:
        abs_d = os.path.abspath(d)
        if not os.path.exists(abs_d):
            continue
        for root, dirs, files in os.walk(abs_d):
            dirs[:] = [d for d in dirs if d not in ignore_dirs]
            for file in files:
                # We skip scanning images/pdfs themselves because they are binary
                ext = os.path.splitext(file)[1].lower()
                if ext not in {'.png', '.jpg', '.jpeg', '.webp', '.pdf', '.zip', '.tar', '.gz'}:
                    scan_filepaths.append(os.path.join(root, file))
                    
    print(f"Found {len(scan_filepaths)} source files to scan for references.")
    
    # Prepare basenames to look for
    asset_basenames = set(normalize_path(os.path.basename(f)) for f in all_assets)
    # Also include url-encoded versions of basenames with spaces
    for f in all_assets:
        asset_basenames.add(normalize_path(os.path.basename(f).replace(' ', '%20')))
        
    # Find all references
    print("Scanning codebase for references...")
    found_basenames = scan_text_for_references(scan_filepaths, asset_basenames)
    
    used_assets = []
    unused_assets = []
    duplicate_groups = []
    
    print("Classifying assets...")
    for file_hash, files in hash_to_files.items():
        # Check if any file in this group is actively referenced
        referenced_files = []
        unreferenced_files = []
        
        for f in files:
            norm_base = normalize_path(os.path.basename(f))
            norm_base_encoded = normalize_path(os.path.basename(f).replace(' ', '%20'))
            
            # Explicit placeholders from instructions or common ones like "placeholder-product.png"
            is_fallback = "placeholder" in norm_base or "default" in norm_base
            
            if norm_base in found_basenames or norm_base_encoded in found_basenames or is_fallback:
                referenced_files.append(f)
            else:
                unreferenced_files.append(f)
                
        if len(files) > 1:
            if not referenced_files:
                # None are referenced. We consider them all unused, but technically they are also duplicates
                group_info = {"referenced": [], "unreferenced": unreferenced_files}
                duplicate_groups.append(group_info)
                unused_assets.extend(unreferenced_files)
            else:
                # At least one is referenced. 
                # Pick the first referenced one to keep as USED, the rest as DUPLICATE/UNUSED
                keeper = referenced_files[0]
                used_assets.append(keeper)
                
                # If there are other referenced files with same content, maybe they are both legitimately used?
                # The user says "preserve the one that is actively referenced". Both are!
                # We'll just mark them all used if they are referenced.
                for rf in referenced_files[1:]:
                    used_assets.append(rf)
                
                unused_assets.extend(unreferenced_files)
                
                group_info = {"referenced": referenced_files, "unreferenced": unreferenced_files}
                duplicate_groups.append(group_info)
        else:
            # Single file
            if referenced_files:
                used_assets.append(referenced_files[0])
            else:
                unused_assets.append(unreferenced_files[0])

    # De-duplicate just in case
    used_assets = list(set(used_assets))
    unused_assets = list(set(unused_assets))
    
    # Calculate duplicate groups safely
    num_duplicate_groups = len([g for g in duplicate_groups if len(g['referenced']) + len(g['unreferenced']) > 1])

    report = {
        "total_assets": len(all_assets),
        "used_assets": len(used_assets),
        "unused_assets": len(unused_assets),
        "duplicate_groups_count": num_duplicate_groups,
    }

    # Optional: ensure no overlap
    overlap = set(used_assets).intersection(set(unused_assets))
    if overlap:
        print("WARNING: overlap between used and unused", overlap)

    print("\n========== SUMMARY ==========")
    print(json.dumps(report, indent=2))
    print("=============================\n")
    
    # Output detailed JSON logic
    with open('asset_report.json', 'w') as f:
        json.dump({
            "metrics": report,
            "used_assets": used_assets,
            "unused_assets": unused_assets,
            "duplicate_groups": duplicate_groups,
            "recommended_deletions": unused_assets
        }, f, indent=2)
        
    print("Detailed report written to asset_report.json")
    
    if args.cleanup:
        print(f"\n--- CLEANUP MODE ---")
        if not os.path.exists(backup_dir):
            os.makedirs(backup_dir)
            
        for asset in unused_assets:
            rel_path = os.path.relpath(asset, public_dir)
            dest_path = os.path.join(backup_dir, rel_path)
            dest_dir = os.path.dirname(dest_path)
            if not os.path.exists(dest_dir):
                os.makedirs(dest_dir)
            
            print(f"Moving: {asset} -> {dest_path}")
            shutil.move(asset, dest_path)
            
        print("Cleanup completed.")
    else:
        print(f"\n--- DRY RUN ---")
        print("No files were moved. Run with --cleanup to move unused assets.")

if __name__ == '__main__':
    main()
