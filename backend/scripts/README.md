# Backend Scripts Documentation

Tools for data enrichment, asset matching, maintenance, and database synchronization.

## 1. Asset Management & Matching (`backend/scripts/assets/`)
High-level tools for linking local images/PDFs to product data.

### `master_asset_integration.py`
- **Purpose**: High-level workflow for integrating multiple asset sources.
- **Logic**: Orchestrates matching and verification across RF, T&M, and Software.

### `omni_asset_matcher.py`
- **Purpose**: Universal fuzzy matcher for all categories.
- **Logic**: Scans `frontend/public/` and attempts to link missing images based on product names.

### `propose_matches.py` & `apply_approved_matches.py`
- **Purpose**: Two-step workflow for manual review of proposed image matches.
- **Output**: Generates a JSON of proposed matches; application script updates the database.

### `rf_tnm_image_sync.py`
- **Purpose**: Synchronize image metadata between RF and T&M categories where overlap exists.

---

## 2. Enrichment & Population (`backend/scripts/enrichment/`)

### `master_populate.py`
- **Purpose**: Main RF & Microwave data extraction tool.
- **Input**: `WebsiteData/RF & Microwave` (Excel, Images, PDFs).
- **Output**: `backend/rfnmc copy.json`.

### `enrich_tnm_software.py`
- **Purpose**: Map assets to Test & Measurement and Software categories using fuzzy name matching.

---

## 3. Maintenance & Auditing (`backend/scripts/maintenance/`)

### `cleanup_assets.py`
- **Purpose**: **Critical Cleanup tool**. Identifies and moves unused/duplicate assets to a backup folder.
- **Usage**: `python backend/scripts/maintenance/cleanup_assets.py --cleanup`
- **Reports**: Generates `asset_report.json`.

### `audit_products.js`
- **Purpose**: Verify data integrity in the live MongoDB database.
- **Reports**: Generates `audit_report.json` and `audit_report.md`.

### `backup.js`
- **Purpose**: Create localized database snapshots in `backend/backups/`.

---

## 4. Synchronization & Upload (`backend/scripts/upload/`)

### `unified_upload.js`
- **Purpose**: **Primary upload tool**. Pushes all processed JSON data to MongoDB.

---

## 5. Legacy & One-off Fixes (`backend/scripts/legacy/`)
Tools superseded by the above or created for specific historical data corrections.
- `patch_ui_images.py`, `precise_image_patch.py`, `tnm_precise_fix.py`
- `final_emc_fix.py`, `headless_diagnostic.py`
- `upload_rf.js`, `upload_software.js`, `upload_tnm.js` (Superseded by `unified_upload.js`)
