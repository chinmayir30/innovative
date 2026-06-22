# API Reference

Complete REST API documentation for the Innovate Electronics backend. All endpoints are prefixed with the server base URL (default: `http://localhost:5000`).

---

## Authentication

Protected endpoints require a JWT token in the `Authorization` header:

```
Authorization: Bearer <jwt-token>
```

### Obtain a Token

```http
POST /api/auth/login
Content-Type: application/json

{
  "username": "admin",
  "password": "admin123"
}
```

**Response (200):**
```json
{
  "token": "eyJhbGciOiJIUzI1NiIs...",
  "admin": {
    "_id": "664...",
    "username": "admin",
    "email": "admin@example.com",
    "role": "super_admin"
  }
}
```

> **Note**: Account locks after **5 failed login attempts** for **2 hours**.

---

## 1. Unified Products (Product Catalog)

Base path: `/api/unifiedproducts`

### Data Structure

Products are organized in a 3-level hierarchy:
```
Category (e.g., "RF & Microwave")
  └── Subcategory / Item (e.g., "Amplifiers")
       └── Product (e.g., "IE-2-18-2.0.1-FE Amplifier")
            └── Sub-product (optional nesting)
```

---

### GET `/api/unifiedproducts`
**Get all categories and products.**

| Parameter | Type | Description |
|-----------|------|-------------|
| — | — | No parameters |

**Response (200):**
```json
[
  {
    "_id": "664...",
    "title": "RF & Microwave",
    "headerImage": "/public/uploads/images/rf-header.jpg",
    "description": "RF and Microwave Components",
    "items": [
      {
        "name": "Amplifiers",
        "image": "/public/uploads/images/amplifier.jpg",
        "description": "High-performance amplifiers",
        "products": [
          {
            "name": "IE-2-18-2.0.1-FE",
            "partNumber": "IE-2-18-2.0.1-FE",
            "image": "/public/products/amplifier-1.jpg",
            "overview": { "description": "..." },
            "specifications": { "electrical": [], "mechanical": [] },
            "library": { "datasheet": "", "documents": [] }
          }
        ]
      }
    ]
  }
]
```

---

### GET `/api/unifiedproducts/:categoryKey`
**Get a single category by normalized key.**

The `categoryKey` is the category title, lowercased, with spaces replaced and `&` converted:
- `RF & Microwave` → `rfandmicrowave`
- `Test and Measurement` → `testandmeasurement`
- `Software` → `software`

**Example:**
```http
GET /api/unifiedproducts/rfandmicrowave
```

**Response (200):**
```json
{
  "data": {
    "_id": "664...",
    "title": "RF & Microwave",
    "items": [ ... ]
  }
}
```

---

### GET `/api/unifiedproducts/:categoryKey/subcategory/:subcategory`
**Get products within a specific subcategory.**

**Example:**
```http
GET /api/unifiedproducts/rfandmicrowave/subcategory/amplifiers
```

---

### GET `/api/unifiedproducts/product/:productName`
**Search for a product by name across all categories.**

**Example:**
```http
GET /api/unifiedproducts/product/IE-2-18-2.0.1-FE
```

---

### POST `/api/unifiedproducts` 🔒
**Create a new product.**

Requires authentication. Accepts multipart/form-data for file uploads.

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `name` | string | ✅ | Product name |
| `category` | string | ✅ | Category title |
| `subcategory` | string | ❌ | Subcategory name |
| `description` | string | ❌ | Product description |
| `features` | string | ❌ | Features (one per line) |
| `applications` | string | ❌ | Applications (one per line) |
| `productImage` | file | ❌ | Product image (single) |
| `catalogue[]` | file[] | ❌ | Catalogue PDFs (up to 10) |
| `drawings[]` | file[] | ❌ | Drawing PDFs (up to 10) |
| `testReports[]` | file[] | ❌ | Test report PDFs (up to 10) |
| `datasheet` | file | ❌ | Product datasheet PDF |
| `documents[]` | file[] | ❌ | Other documents (up to 10) |

---

### PATCH `/api/unifiedproducts/:id` 🔒
**Update a product by its MongoDB ID.**

Same fields as POST. Only include fields you want to update.

---

### PATCH `/api/unifiedproducts/category/:id` 🔒
**Update a category (description, headerImage).**

| Field | Type | Description |
|-------|------|-------------|
| `description` | string | Category description |
| `headerImage` | file | Category header image |

---

### PATCH `/api/unifiedproducts/category/:categoryId/subcategory/:subcategoryId` 🔒
**Update a subcategory (description, image).**

---

### DELETE `/api/unifiedproducts/:id` 🔒
**Delete a product by its MongoDB ID.**

---

## 2. Blogs

Base path: `/api/blogs`

### GET `/api/blogs`
**Get all blogs.**

| Query Param | Default | Options | Description |
|-------------|---------|---------|-------------|
| `status` | `published` | `published`, `draft`, `archived`, `all` | Filter by status |

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "664...",
      "title": "New Product Launch",
      "date": "2026-01-15T00:00:00.000Z",
      "body": "<p>HTML content...</p>",
      "author": "Admin",
      "status": "published",
      "excerpt": "Brief summary...",
      "tags": ["launch", "products"],
      "featuredImage": "/public/uploads/images/blog-1.jpg",
      "metaTitle": "New Product Launch - Innovate Electronics",
      "metaDescription": "Read about our latest product launch..."
    }
  ]
}
```

### GET `/api/blogs/:id`
**Get a single blog by ID.**

### POST `/api/blogs` 🔒
**Create a new blog.**

| Field | Type | Required |
|-------|------|----------|
| `title` | string | ✅ |
| `date` | string (ISO date) | ✅ |
| `body` | string (HTML) | ✅ |
| `author` | string | ✅ |
| `status` | string | ❌ (`draft` default) |
| `excerpt` | string | ❌ |
| `tags` | string (comma-separated) or array | ❌ |
| `featuredImage` | file | ❌ |
| `metaTitle` | string | ❌ |
| `metaDescription` | string | ❌ |

### PATCH `/api/blogs/:id` 🔒
**Update a blog. Partial updates supported.**

### DELETE `/api/blogs/:id` 🔒
**Delete a blog.**

---

## 3. Events

Base path: `/api/events`

### GET `/api/events`
**Get all events (sorted by date, newest first).**

### GET `/api/events/:id`
**Get a single event.**

### POST `/api/events` 🔒
**Create an event.**

| Field | Type | Required |
|-------|------|----------|
| `title` | string | ✅ |
| `date` | string | ✅ |
| `body` | string (HTML) | ✅ |
| `time` | string | ❌ |
| `location` | string | ❌ |
| `status` | string | ❌ (`upcoming` default) |
| `featuredImage` | file | ❌ |

**Status values:** `upcoming`, `archived`, `cancelled`

### PATCH `/api/events/:id` 🔒
**Update an event.**

### DELETE `/api/events/:id` 🔒
**Delete an event.**

### POST `/api/events/register`
**Register for an event (public, no auth required).**

Sends confirmation email to registrant and notification to organizer.

| Field | Type | Required |
|-------|------|----------|
| `event_title` | string | ✅ |
| `full_name` | string | ✅ |
| `email` | string | ✅ |
| `phone` | string | ✅ |
| `interests` | string[] | ✅ |
| `company` | string | ❌ |
| `designation` | string | ❌ |
| `questions` | string | ❌ |
| `location` | string | ❌ |

### GET `/api/events/registrations` 🔒
**Get all event registrations (admin only).**

### POST `/api/events/send-email` 🔒
**Send a custom email (utility endpoint).**

| Field | Type | Required |
|-------|------|----------|
| `to` | string | ✅ |
| `subject` | string | ✅ |
| `htmlBody` | string | ✅ |

---

## 4. Newsletters

Base path: `/api/newsletters`

### GET `/api/newsletters`
**Get all newsletters.**

### GET `/api/newsletters/:id`
**Get a single newsletter.**

### POST `/api/newsletters` 🔒
**Create a newsletter. If status is `published`, automatically sends to all active subscribers.**

| Field | Type | Required |
|-------|------|----------|
| `subject` | string | ✅ |
| `htmlBody` | string (HTML) | ✅ |
| `status` | string | ❌ (`draft` default) |
| `featuredImage` | file | ❌ |

### PATCH `/api/newsletters/:id` 🔒
**Update a newsletter. If status is changed to `published`, sends to all subscribers.**

### DELETE `/api/newsletters/:id` 🔒
**Delete a newsletter.**

### POST `/api/newsletters/:id/send` 🔒
**Manually send a newsletter to all active subscribers.**

**Response:**
```json
{
  "success": true,
  "message": "Sent to all subscribers. 150 succeeded, 2 failed.",
  "data": { "sent": 150, "failed": 2, "total": 152 }
}
```

---

## 5. Newsletter Subscriptions

### POST `/api/newsletter/subscribe`
**Subscribe to the newsletter (public).**

| Field | Type | Required |
|-------|------|----------|
| `email` | string | ✅ |
| `firstName` | string | ❌ |
| `lastName` | string | ❌ |

---

## 6. Testimonials

Base path: `/api/testimonials`

### GET `/api/testimonials`
**Get all testimonials.**

### GET `/api/testimonials/:id`
**Get a single testimonial.**

### POST `/api/testimonials` 🔒
**Create a testimonial.**

| Field | Type | Required |
|-------|------|----------|
| `name` | string | ✅ |
| `text` | string | ✅ |
| `rating` | number (1-5) | ✅ |
| `title` | string | ❌ |
| `image` | string (URL) | ❌ |
| `status` | string | ❌ (`published` default) |

### PATCH `/api/testimonials/:id` 🔒
**Update a testimonial.**

### DELETE `/api/testimonials/:id` 🔒
**Delete a testimonial.**

---

## 7. Contact Form

### POST `/api/contact`
**Submit the contact form (public). Sends email notification to admins.**

| Field | Type | Required |
|-------|------|----------|
| `name` | string | ✅ |
| `email` | string | ✅ |
| `phone` | string | ❌ |
| `subject` | string | ❌ |
| `message` | string | ✅ |

---

## 8. Chatbot

### POST `/api/chatbot/message`
**Send a message to the chatbot (public).**

| Field | Type | Required |
|-------|------|----------|
| `message` | string | ✅ |

**Response:**
```json
{
  "response": {
    "text": "Welcome to Innovate Electronics! How can I help you today?",
    "options": ["View Products", "Upcoming Events", "Contact Support"]
  }
}
```

---

## 9. Authentication

### POST `/api/auth/login`
**Admin login.**

| Field | Type | Required |
|-------|------|----------|
| `username` | string | ✅ |
| `password` | string | ✅ |

### POST `/api/auth/register`
**Register a new admin (open endpoint — consider protecting in production).**

| Field | Type | Required |
|-------|------|----------|
| `username` | string | ✅ |
| `email` | string | ✅ |
| `password` | string (min 6 chars) | ✅ |
| `role` | string | ❌ (`admin` default) |

**Roles:** `admin`, `super_admin`

---

## 10. Statistics

### GET `/api/stats`
**Get aggregated dashboard statistics.**

**Response:**
```json
{
  "products": 450,
  "categories": 3,
  "blogs": 12,
  "events": 5,
  "subscribers": 200,
  "testimonials": 8
}
```

---

## Response Format

All API responses follow a consistent format:

### Success
```json
{
  "success": true,
  "data": { ... },
  "message": "Operation successful"
}
```

### Error
```json
{
  "success": false,
  "message": "Error description",
  "error": "Detailed error message"
}
```

### HTTP Status Codes

| Code | Meaning |
|------|---------|
| `200` | Success |
| `201` | Created |
| `400` | Bad Request (validation error) |
| `401` | Unauthorized (missing/invalid token) |
| `403` | Forbidden (insufficient permissions) |
| `404` | Not Found |
| `500` | Internal Server Error |

---

## Rate Limiting

No rate limiting is currently implemented. For production, consider adding `express-rate-limit`:

```bash
npm install express-rate-limit
```

```javascript
const rateLimit = require('express-rate-limit');
app.use('/api/', rateLimit({ windowMs: 15 * 60 * 1000, max: 100 }));
```
