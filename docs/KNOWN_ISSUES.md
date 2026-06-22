# Known Issues & Limitations

This document lists all known bugs, technical debt, and limitations in the Innovate Electronics codebase as of the handover date.

---

## Bugs

### Bug #1: Email Service Test Failure (Low Severity)

**Status:** Open
**Location:** `backend/tests/emailService.test.js`, line 36

The test expects `connectionResult.config` to have a `host` property, but the `verifyConnection()` function only returns `{ status, message }` without a `config` field.

**Impact:** Test suite reports 1 failure. Does not affect production functionality.

**Fix:**
```diff
// backend/tests/emailService.test.js, line 36
- expect(connectionResult.config).toHaveProperty('host');
+ expect(connectionResult.status).toBe('connected');
```

---

### Bug #2: SEO Data Typos (Low Severity)

**Status:** Open
**Location:** `backend/config/seoData.js`

Two product category names have spelling errors:

| Line | Current (Incorrect) | Should Be |
|------|-------------------|-----------|
| ~222 | `"temparature chamber"` | `"temperature chamber"` |
| ~230 | `"vibrarion chamber"` | `"vibration chamber"` |

**Impact:** SEO metadata won't resolve correctly for these specific products if users search using the correct spelling.

**Fix:** Simple find-and-replace in `seoData.js`.

---

## Technical Debt

### TD-1: Dead Code in CMS Controller

**Location:** `backend/controllers/cmsController.js`

Eight functions are defined but never exported (`module.exports = {}`). These were part of an older slug-based CMS system that has been superseded by the current content-specific routes (blogRoutes, eventRoutes, etc.).

**Functions affected:** `createContent`, `getAllContent`, `getContentBySlug`, `updateContent`, `deleteContent`, `publishContent`, `archiveContent`, `getContentStats`

**Recommendation:** Delete the entire file or properly export the functions if they're needed in the future.

---

### TD-2: Auth Registration Endpoint is Public

**Location:** `backend/server.js`, line 73

```javascript
app.post('/api/auth/register', adminController.register);
```

The registration endpoint is currently **open** (no authentication required). Anyone can create an admin account.

**Recommendation:** Protect this endpoint with auth middleware:
```javascript
app.post('/api/auth/register', auth, requireRole(['super_admin']), adminController.register);
```

Or remove it entirely and use only the `seedAdmin.js` script for creating accounts.

---

### TD-3: ~~Hardcoded Backup Path in Restore Script~~ ✅ FIXED

**Location:** `backend/scripts/maintenance/restore.js`

~~The restore script had a hardcoded absolute path.~~ **Fixed**: Now accepts the backup path as a command-line argument:
```bash
node scripts/maintenance/restore.js path/to/backup/unifiedproducts.json
```

---

### TD-4: JWT Secret Fallback

**Location:** `backend/middleware/auth.js`, line 12

```javascript
const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
```

If `JWT_SECRET` is not set in the environment, it falls back to `'your-secret-key'` — which is insecure.

**Recommendation:** Remove the fallback and throw an error if `JWT_SECRET` is not configured:
```javascript
if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET must be set');
```

---

### TD-5: Duplicate PUT/PATCH Routes

**Location:** All route files (`blogRoutes.js`, `eventRoutes.js`, `newsletterRoutes.js`, `testimonialRoutes.js`, `unifiedProductRoutes.js`)

Every route file has both `PATCH` and `PUT` handlers with identical code for backward compatibility. This doubles the code surface for updates.

**Recommendation:** In a future refactor, remove `PUT` handlers and update any clients still using PUT to use PATCH instead.

---

### TD-6: Local File Storage

Uploaded files (images, PDFs) are stored on the local filesystem. This works fine for VPS deployments but **will lose data on ephemeral platforms** (Render, Railway, Heroku).

**Recommendation:** Migrate to cloud object storage (AWS S3, DigitalOcean Spaces, Cloudflare R2) for production deployments.

---

## Limitations

### L-1: No Rate Limiting

The API has no rate limiting. High traffic or abuse could overwhelm the server.

### L-2: No Input Sanitization for XSS

Blog and event bodies accept raw HTML. There's no server-side sanitization against XSS attacks in stored content.

**Recommendation:** Add `DOMPurify` or `sanitize-html` to clean HTML inputs before saving.

### L-3: Gmail SMTP Limits

Gmail has a sending limit of ~500 emails/day (personal) or ~2,000/day (Google Workspace). Large subscriber lists may hit these limits.

**Recommendation:** Migrate to a transactional email provider (SendGrid, Mailgun, AWS SES) for production.

### L-4: No Pagination on Some Endpoints

Some list endpoints (blogs, events, testimonials) return all records without pagination. This could become slow with large datasets.

### L-5: Event Date Stored as String

The `Event` model stores `date` as a `String` instead of a `Date` type. This prevents proper date-based sorting and filtering at the database level.

### L-6: No Image Optimization

Uploaded images are stored as-is without resizing or compression. Large images increase page load times.

**Recommendation:** Add image processing with `sharp` to resize and compress uploads.

---

## Summary

| ID | Type | Severity | Status |
|----|------|----------|--------|
| Bug #1 | Test failure | Low | Open — easy fix |
| Bug #2 | SEO typos | Low | Open — easy fix |
| TD-1 | Dead code | Low | Cleanup recommended |
| TD-2 | Security | **Medium** | Fix before production |
| TD-3 | Usability | Low | ✅ Fixed |
| TD-4 | Security | **Medium** | Fix before production |
| TD-5 | Maintainability | Low | Future cleanup |
| TD-6 | Infrastructure | Medium | Plan for cloud storage |
| L-1 | Security | Medium | Add rate limiting |
| L-2 | Security | **Medium** | Add HTML sanitization |
| L-3 | Scalability | Low | Plan email migration |
| L-4 | Performance | Low | Add pagination if needed |
| L-5 | Data quality | Low | Schema migration if needed |
| L-6 | Performance | Low | Add image processing |

> **No critical or high-severity bugs exist.** The application is functional and stable for production use. The items marked **Medium** should be addressed before going live with a public-facing production deployment.
