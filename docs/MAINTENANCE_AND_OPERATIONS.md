# Maintenance & Operations Guide

This guide covers routine maintenance, database operations, monitoring, and troubleshooting for the Innovate Electronics platform.

---

## Table of Contents

1. [NPM Scripts](#1-npm-scripts)
2. [Database Backup & Restore](#2-database-backup--restore)
3. [Product Data Management](#3-product-data-management)
4. [Asset Management](#4-asset-management)
5. [SEO Data Management](#5-seo-data-management)
6. [Email Service](#6-email-service)
7. [Monitoring & Logs](#7-monitoring--logs)
8. [Routine Maintenance Checklist](#8-routine-maintenance-checklist)
9. [Troubleshooting](#9-troubleshooting)

---

## 1. NPM Scripts

Available commands from the `backend/` directory:

| Command | Script | Purpose |
|---------|--------|---------|
| `npm start` | `node server.js` | Start the production server |
| `npm test` | `jest` | Run test suite |
| `npm run sync-all` | `node scripts/upload/unified_upload.js` | Push JSON product data to MongoDB |
| `npm run backup` | `node scripts/maintenance/backup.js` | Create a full database backup |

---

## 2. Database Backup & Restore

### 2.1 Create a Backup

```bash
cd backend
npm run backup
```

This creates a timestamped directory in `backend/backups/` containing one JSON file per collection:

```
backend/backups/backup-2026-05-15T14-30-00-000Z/
├── admins.json
├── blogs.json
├── events.json
├── eventregistrations.json
├── newsletters.json
├── subscribers.json
├── testimonials.json
└── unifiedproducts.json
```

> **💡 Best Practice**: Run backups before any bulk data changes or deployments.

### 2.2 Restore from Backup

```bash
cd backend
node scripts/maintenance/restore.js <path-to-backup-file>

# Example:
node scripts/maintenance/restore.js backups/backup-2026-05-15T14-30-00-000Z/unifiedproducts.json
```

> **⚠️ WARNING**: Restore **drops all existing data** in the collection before inserting the backup data. Always create a fresh backup first.

### 2.3 Backup Schedule Recommendations

| Environment | Frequency | Method |
|-------------|-----------|--------|
| Production | Daily | Cron job or MongoDB Atlas auto-backup |
| Before deployment | Every deployment | Manual `npm run backup` |
| Before bulk edits | As needed | Manual `npm run backup` |

**Cron job example (daily at 2 AM):**
```bash
0 2 * * * cd /path/to/innovate_electronics/backend && node scripts/maintenance/backup.js >> /var/log/ie-backup.log 2>&1
```

### 2.4 MongoDB Atlas Backups

If using MongoDB Atlas (recommended), enable **Cloud Backups**:
1. Go to your cluster → **Backup** tab.
2. Enable continuous backup or scheduled snapshots.
3. Atlas retains backups according to your plan tier.

---

## 3. Product Data Management

### 3.1 Data Flow

Product data follows this pipeline:

```
Source Files (Excel, PDFs, Images)
        │
        ▼
  Enrichment Scripts (Python)
  - extract_overview_data.py
  - populate_category_specs.py
  - attach_pdfs.py
        │
        ▼
  JSON Files (rfnmc.json, tnm.json, Software.json)
        │
        ▼
  Upload Script (Node.js)
  - unified_upload.js
        │
        ▼
  MongoDB (unifiedproducts collection)
        │
        ▼
  Express API → Frontend
```

### 3.2 Uploading Product Data

To push processed JSON data into MongoDB:

```bash
cd backend
npm run sync-all
```

This script reads JSON source files and inserts/updates the `unifiedproducts` collection.

### 3.3 Auditing Product Data

To verify data integrity in the live database:

```bash
cd backend
node scripts/maintenance/audit_products.js
```

This generates:
- `scripts/maintenance/audit_report.json` — Machine-readable audit data
- `scripts/maintenance/audit_report.md` — Human-readable audit report

### 3.4 Product Data Scripts Reference

| Script | Location | Purpose |
|--------|----------|---------|
| `unified_upload.js` | `scripts/upload/` | **Primary upload** — pushes all data to MongoDB |
| `audit_products.js` | `scripts/maintenance/` | Verify data integrity in live DB |
| `cleanup_assets.py` | `scripts/maintenance/` | Find unused/duplicate assets |
| `master_populate.py` | `scripts/enrichment/` | Extract RF & Microwave data from Excel |
| `enrich_tnm_software.py` | `scripts/enrichment/` | Map assets to T&M and Software categories |
| `omni_asset_matcher.py` | `scripts/assets/` | Fuzzy-match images to products |

---

## 4. Asset Management

### 4.1 Asset Locations

| Type | Directory | Served At |
|------|-----------|-----------|
| Logos, icons, videos | `frontend/assets/` | `/assets/` |
| Product images & PDFs | `frontend/public/` | `/public/` |
| CMS uploads (images) | `frontend/public/uploads/images/` | `/public/uploads/images/` |
| CMS uploads (PDFs) | `frontend/public/uploads/pdfs/` | `/public/uploads/pdfs/` |

### 4.2 Cleaning Unused Assets

To identify and clean up unused assets:

```bash
cd backend
python3 scripts/maintenance/cleanup_assets.py          # Dry run (report only)
python3 scripts/maintenance/cleanup_assets.py --cleanup  # Move unused assets to backup
```

This generates `asset_report.json` with details on:
- Referenced vs unreferenced assets
- Duplicate files
- Missing references

### 4.3 Asset Caching

Static assets are served with 1-day cache headers:
```javascript
app.use('/public', express.static(..., { maxAge: '1d' }));
app.use('/assets', express.static(..., { maxAge: '1d' }));
```

To force-refresh assets after updates, clients can hard-refresh (Ctrl+F5) or you can change the cache duration in `server.js`.

---

## 5. SEO Data Management

### 5.1 How It Works

SEO metadata is stored in `backend/config/seoData.js` and injected server-side into HTML pages before they're served to browsers/crawlers.

### 5.2 Adding/Updating SEO Data

1. Open `backend/config/seoData.js`
2. Add or edit entries:

```javascript
// Key must be lowercase, spaces normalized
"your product name": {
    "title": "Your Product - Innovate Electronics",
    "description": "Description for search engine results (max ~160 chars)"
}
```

3. Restart the server for changes to take effect.

### 5.3 Verification

```bash
# Check SEO tags are injected correctly
curl -s "http://localhost:5000/subcategory.html?category=RF%20Components" | grep "<title>"
```

Or view page source in the browser and verify `<title>` and `<meta name="description">` tags.

---

## 6. Email Service

### 6.1 Configuration

Email is sent via Gmail SMTP using Nodemailer. Configuration is in `backend/.env`:

```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your-email@gmail.com
SMTP_PASS=xxxx xxxx xxxx xxxx
```

### 6.2 Email Triggers

| Trigger | Recipient | Content |
|---------|-----------|---------|
| Contact form submission | Admin (`SMTP_USER`) | Contact details and message |
| Event registration | Registrant + Admin | Confirmation + notification |
| Newsletter publish | All active subscribers | Newsletter content |

### 6.3 Troubleshooting Email

| Issue | Solution |
|-------|----------|
| Emails not sending | Verify `SMTP_PASS` is a Gmail App Password (not your login password) |
| "Invalid credentials" error | Ensure 2FA is enabled on Gmail, regenerate App Password |
| Emails going to spam | Use a custom domain email instead of Gmail, add SPF/DKIM records |
| High bounce rate | Regularly clean subscriber list, remove invalid emails |

### 6.4 Verify SMTP Connection

```bash
cd backend
node -e "
  require('dotenv').config();
  const emailService = require('./services/emailService');
  emailService.verifyConnection().then(r => console.log(r));
"
```

---

## 7. Monitoring & Logs

### 7.1 Server Logs

The application logs to `stdout`. In production, capture these with PM2 or your hosting platform:

```bash
# PM2 logs
pm2 logs innovate-electronics

# Follow logs in real-time
pm2 logs innovate-electronics --lines 50
```

### 7.2 Key Log Messages

| Log Message | Meaning |
|-------------|---------|
| `Server running on http://localhost:5000` | Server started successfully |
| `MongoDB Connected: <host>` | Database connected |
| `MongoDB connection error: ...` | Database connection failed |
| `CORS blocked origin: ...` | Request from unauthorized origin |
| `[Registration] Confirmation email failed: ...` | Email delivery issue |

### 7.3 Health Check

A quick way to verify the server is healthy:

```bash
curl -s http://localhost:5000/api/stats | python3 -m json.tool
```

---

## 8. Routine Maintenance Checklist

### Weekly
- [ ] Check server logs for errors
- [ ] Verify email delivery is working
- [ ] Review new subscriber sign-ups

### Monthly
- [ ] Run a database backup (`npm run backup`)
- [ ] Review and clean up draft/archived content
- [ ] Check disk space for uploaded assets
- [ ] Review MongoDB Atlas metrics (connections, storage)

### Quarterly
- [ ] Update Node.js dependencies (`npm audit`, `npm update`)
- [ ] Review and rotate admin passwords
- [ ] Audit admin user accounts — deactivate unused accounts
- [ ] Run asset cleanup (`cleanup_assets.py`)
- [ ] Test the backup/restore process end-to-end

### Annually
- [ ] Renew SSL certificates (auto-renewed if using Let's Encrypt)
- [ ] Review and update SEO data for new products/categories
- [ ] Archive old events and blogs
- [ ] Review MongoDB Atlas backup retention policy

---

## 9. Troubleshooting

### Server Won't Start

| Symptom | Likely Cause | Fix |
|---------|-------------|-----|
| `Cannot find module '...'` | Missing dependencies | Run `npm install` in `backend/` |
| `EADDRINUSE: port 5000` | Port already in use | Kill the existing process or change `PORT` in `.env` |
| `MongoDB connection error` | Wrong connection string or network issue | Check `MONGO_URI` in `.env`, verify Atlas network access |

### Frontend Issues

| Symptom | Likely Cause | Fix |
|---------|-------------|-----|
| Pages load but no data | API not reachable | Check browser console for CORS or network errors |
| Images not loading | Wrong asset paths | Verify files exist in `frontend/public/` or `frontend/assets/` |
| CMS changes not appearing | Browser cache | Hard refresh (Ctrl+F5) or clear cache |

### Database Issues

| Symptom | Likely Cause | Fix |
|---------|-------------|-----|
| "Authentication failed" | Wrong credentials in `MONGO_URI` | Update username/password in Atlas and `.env` |
| "Network timeout" | IP not whitelisted | Add server IP to Atlas Network Access |
| Collections empty | Data not imported | Run `npm run sync-all` |
| Duplicate key error | Product name conflict | Rename the product or delete the duplicate |

### Email Issues

| Symptom | Likely Cause | Fix |
|---------|-------------|-----|
| "Invalid login" SMTP error | Wrong App Password | Regenerate in Google Account settings |
| Emails not delivered | Gmail sending limits | Gmail limits ~500 emails/day, consider a transactional email service |
| Images broken in emails | Relative paths | Ensure `APP_URL` is set correctly in `.env` |
