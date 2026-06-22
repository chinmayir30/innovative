# Database Schema Documentation

This document describes all MongoDB collections, their schemas, field definitions, indexes, and data relationships used by the Innovate Electronics platform.

**Database name:** `innovatelectronics`
**ORM:** Mongoose 8.x

---

## Collections Overview

| Collection | Model | Purpose | Records (typical) |
|-----------|-------|---------|-------------------|
| `unifiedproducts` | UnifiedProduct | Product catalog hierarchy | ~3–5 categories |
| `admins` | Admin | Admin user accounts | 1–10 |
| `blogs` | Blog | Blog posts | Variable |
| `events` | Event | Event listings | Variable |
| `eventregistrations` | EventRegistration | Event attendee sign-ups | Variable |
| `newsletters` | Newsletter | Newsletter content | Variable |
| `subscribers` | Subscriber | Newsletter subscribers | Variable |
| `testimonials` | Testimonial | Customer testimonials | Variable |

---

## Entity Relationship Diagram

```mermaid
erDiagram
    UnifiedProduct ||--o{ Item : "has many"
    Item ||--o{ Product : "has many"
    Product ||--o{ SubProduct : "can nest"

    Admin ||--o{ Newsletter : "sentBy"

    Event ||--o{ EventRegistration : "registered for"

    Subscriber ||--o{ Newsletter : "receives"

    UnifiedProduct {
        ObjectId _id
        String title UK
        String headerImage
        String description
        Array items
        Date createdAt
        Date updatedAt
    }

    Admin {
        ObjectId _id
        String username UK
        String email UK
        String password
        String role
        Boolean isActive
        Date lastLogin
        Number loginAttempts
        Date lockUntil
    }

    Blog {
        ObjectId _id
        String title
        Date date
        String body
        String author
        String status
        String excerpt
        Array tags
        String featuredImage
        String metaTitle
        String metaDescription
    }

    Event {
        ObjectId _id
        String title
        String date
        String time
        String location
        String body
        String featuredImage
        String status
    }

    EventRegistration {
        ObjectId _id
        String event_title
        String full_name
        String email
        String phone
        String company
        String designation
        Array interests
        String questions
    }

    Newsletter {
        ObjectId _id
        String subject
        String htmlBody
        String status
        String audience
        Array recipients
        ObjectId sentBy FK
        String imageData
        String featuredImage
    }

    Subscriber {
        ObjectId _id
        String email UK
        String firstName
        String lastName
        Object preferences
        Boolean isActive
        Date subscribedAt
        Date lastEmailSent
        String unsubscribeToken UK
    }

    Testimonial {
        ObjectId _id
        String name
        String title
        String text
        Number rating
        String image
        String status
    }
```

---

## Detailed Schema Definitions

### 1. UnifiedProduct

**File:** `backend/models/UnifiedProduct.js`
**Collection:** `unifiedproducts`

This is the **core data model** of the application. Each document represents a top-level product **category** (e.g., "RF & Microwave", "Test and Measurement", "Software"). Within each category, `items` contains the subcategories, and each subcategory contains an array of `products`.

```javascript
{
  title:       { type: String, required: true, unique: true },  // Category name
  headerImage: { type: String },                                 // Category banner image
  description: { type: String },                                 // Category description
  items: [{
    name:        { type: String, required: true },               // Subcategory name
    image:       { type: String },                               // Subcategory image
    description: { type: String },                               // Subcategory description
    overview:    { type: Mixed },                                // Optional overview data
    products:    [{ type: Mixed }]                               // Array of product objects
  }],
  createdAt:   { type: Date },                                   // Auto-generated
  updatedAt:   { type: Date }                                    // Auto-generated
}
```

**Product Object (within `items[].products[]`):**
```javascript
{
  name:          "IE-2-18-2.0.1-FE",
  partNumber:    "IE-2-18-2.0.1-FE",
  image:         "/public/products/amplifier-1.jpg",
  overview: {
    description: "Low noise amplifier for...",
    features:    ["Low noise figure", "High gain"],
    applications: ["Radar systems", "Communications"]
  },
  specifications: {
    electrical: [
      { parameter: "Frequency Range", value: "2-18 GHz" },
      { parameter: "Gain", value: "20 dB" }
    ],
    mechanical: [
      { parameter: "Weight", value: "50g" }
    ]
  },
  library: {
    datasheet:      "/public/pdfs/datasheet.pdf",
    documents:      ["/public/pdfs/manual.pdf"],
    executionFiles: []
  },
  // Products can also contain nested sub-products
  products: [ ... ]
}
```

**Indexes:**
- Text index on `items.products.name` and `items.name` for product search

---

### 2. Admin

**File:** `backend/models/Admin.js`
**Collection:** `admins`

```javascript
{
  username:      { type: String, required: true, unique: true, min: 3, max: 30 },
  email:         { type: String, required: true, unique: true, lowercase: true },
  password:      { type: String, required: true, min: 6 },    // bcrypt hashed (salt rounds: 12)
  role:          { type: String, enum: ['admin', 'super_admin'], default: 'admin' },
  isActive:      { type: Boolean, default: true },
  lastLogin:     { type: Date },
  loginAttempts: { type: Number, default: 0 },
  lockUntil:     { type: Date }                                // Account lockout timestamp
}
```

**Security features:**
- Passwords are hashed with bcrypt (12 salt rounds) before saving
- Account locks after **5 failed attempts** for **2 hours**
- Password is excluded from JSON serialization

---

### 3. Blog

**File:** `backend/models/Blog.js`
**Collection:** `blogs`

```javascript
{
  title:           { type: String, required: true },
  date:            { type: Date, required: true },
  body:            { type: String, required: true },           // HTML content
  author:          { type: String, required: true },
  status:          { type: String, enum: ['draft', 'published', 'archived'], default: 'draft' },
  excerpt:         { type: String },
  tags:            [{ type: String }],                          // Array of tag strings
  featuredImage:   { type: String },                           // Image URL
  metaTitle:       { type: String },                           // SEO title override
  metaDescription: { type: String }                            // SEO description override
}
```

---

### 4. Event

**File:** `backend/models/Event.js`
**Collection:** `events`

```javascript
{
  title:         { type: String, required: true },
  date:          { type: String, required: true },             // Note: stored as String, not Date
  time:          { type: String },
  location:      { type: String },                             // Can be a physical address or URL
  body:          { type: String, required: true },             // HTML content
  featuredImage: { type: String },
  status:        { type: String, enum: ['upcoming', 'archived', 'cancelled'], default: 'upcoming' }
}
```

---

### 5. EventRegistration

**File:** `backend/models/EventRegistration.js`
**Collection:** `eventregistrations`

```javascript
{
  event_title: { type: String, required: true },
  full_name:   { type: String, required: true },
  email:       { type: String, required: true },
  phone:       { type: String, required: true },
  company:     { type: String, default: '' },
  designation: { type: String, default: '' },
  interests:   { type: [String], required: true },
  questions:   { type: String, default: '' }
}
```

---

### 6. Newsletter

**File:** `backend/models/Newsletter.js`
**Collection:** `newsletters`

```javascript
{
  subject:       { type: String, required: true, max: 200 },
  htmlBody:      { type: String, required: true },             // HTML email content
  status:        { type: String, enum: ['draft', 'published'], default: 'draft' },
  audience:      { type: String, enum: ['all-subscribers'], default: 'custom' },
  recipients:    { type: [String], default: [] },              // Email list (unused, always all-subscribers)
  sentBy:        { type: ObjectId, ref: 'Admin' },             // Admin who created it
  imageData:     { type: String, default: '' },                // Base64 image data
  featuredImage: { type: String, default: '' }                 // Featured image URL
}
```

**Indexes:**
- Compound index on `{ status: 1, createdAt: -1 }`

---

### 7. Subscriber

**File:** `backend/models/Subscriber.js`
**Collection:** `subscribers`

```javascript
{
  email:            { type: String, required: true, unique: true, lowercase: true },
  firstName:        { type: String, max: 50 },
  lastName:         { type: String, max: 50 },
  preferences: {
    categories:     [{ type: String, enum: ['electronics', 'tech-news', 'promotions', 'events', 'blog'] }],
    frequency:      { type: String, enum: ['weekly', 'monthly', 'quarterly'], default: 'monthly' }
  },
  isActive:         { type: Boolean, default: true },
  subscribedAt:     { type: Date, default: Date.now },
  lastEmailSent:    { type: Date },
  unsubscribeToken: { type: String, unique: true, sparse: true } // Random 32-byte hex token
}
```

**Indexes:**
- `{ isActive: 1 }` — for querying active subscribers
- `{ subscribedAt: -1 }` — for sorting by subscription date

---

### 8. Testimonial

**File:** `backend/models/Testimonial.js`
**Collection:** `testimonials`

```javascript
{
  name:   { type: String, required: true },                    // Client name
  title:  { type: String },                                    // Client title (e.g., "CTO")
  text:   { type: String, required: true },                    // Testimonial content
  rating: { type: Number, required: true, min: 1, max: 5 },   // Star rating
  image:  { type: String },                                    // Client photo URL
  status: { type: String, enum: ['draft', 'published'], default: 'published' }
}
```

---

## Data Migration & Seeding

### Seed Admin User
```bash
cd backend
node scripts/maintenance/seedAdmin.js
```

### Import Product Data from JSON
```bash
cd backend
npm run sync-all
# or directly:
node scripts/upload/unified_upload.js
```

### Backup All Collections
```bash
cd backend
npm run backup
```
Creates timestamped JSON exports of every collection in `backend/backups/`.

### Restore from Backup
```bash
cd backend
node scripts/maintenance/restore.js <path-to-backup-json>
# Example:
node scripts/maintenance/restore.js backups/backup-2026-05-15/unifiedproducts.json
```
> ⚠️ Restore **drops all existing data** in the collection before inserting. Always backup first.
