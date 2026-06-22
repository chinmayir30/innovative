# Admin Panel (Employee Zone) — User Guide

This guide explains how to use the Employee Zone CMS to manage the Innovate Electronics website content.

---

## Accessing the Admin Panel

1. Navigate to: `https://your-domain.com/html/employeezone.html`
2. Log in with your admin credentials.
3. After successful login, you'll see the dashboard.

### Default Credentials (First Setup)

| Field | Value |
|-------|-------|
| Username | `admin` |
| Password | `admin123` |

> **⚠️ CHANGE THE DEFAULT PASSWORD** immediately after first login by going to your profile settings.

### Account Lockout

If you enter the wrong password **5 times**, your account will be locked for **2 hours**. Contact a `super_admin` to unlock your account earlier.

---

## Dashboard

The dashboard shows at-a-glance statistics:

- **Total Products** — Number of products across all categories
- **Total Categories** — Number of product categories
- **Recent Products** — List of recently added/modified products

---

## Managing Products

### Viewing Products

1. Navigate to the **Products** section from the sidebar/menu.
2. Products are listed in a table showing:
   - Product name
   - Category
   - Subcategory
   - Description (truncated)
3. Use the **Search** bar to find specific products.
4. Use the **Status Filter** to narrow results.

### Creating a New Product

1. Click **"Add New"** or **"Create Product"**.
2. Fill in the product form:

| Field | Required | Description |
|-------|----------|-------------|
| **Product Name** | ✅ | Unique identifier for the product |
| **Category** | ✅ | Which main category this product belongs to |
| **Subcategory** | ❌ | Subcategory within the main category |
| **Image** | ❌ | Upload a product image or paste a URL |
| **Description** | ❌ | Multi-line product description |
| **Features** | ❌ | Enter one feature per line |
| **Applications** | ❌ | Enter one application per line |

3. Click **Save** to create the product.

### Editing a Product

1. Find the product in the list.
2. Click the **Edit** button.
3. The product form will be pre-populated with existing data.
4. Modify the fields you want to change.
5. Click **Save** to update.

### Deleting a Product

1. Find the product in the list.
2. Click the **Delete** button.
3. Confirm the deletion in the dialog.

> **⚠️ Deletion is permanent.** There is no undo. Make a backup before bulk deletions.

---

## Managing Blogs

### Creating a Blog Post

1. Navigate to the **Blogs** section.
2. Click **"Create New Blog"**.
3. Fill in:

| Field | Required | Notes |
|-------|----------|-------|
| **Title** | ✅ | Blog post title |
| **Date** | ✅ | Publication date |
| **Author** | ✅ | Author name |
| **Body** | ✅ | Full content (supports HTML) |
| **Status** | ❌ | `draft`, `published`, or `archived` |
| **Excerpt** | ❌ | Short summary for listings |
| **Tags** | ❌ | Comma-separated tags |
| **Featured Image** | ❌ | Upload a cover image |
| **Meta Title** | ❌ | SEO title override |
| **Meta Description** | ❌ | SEO description override |

4. Set status to **"draft"** to save without publishing.
5. Change status to **"published"** to make it live.

### Blog Statuses

| Status | Meaning |
|--------|---------|
| `draft` | Saved but not visible on the public website |
| `published` | Live and visible to all visitors |
| `archived` | Hidden from public view but retained in the system |

---

## Managing Events

### Creating an Event

1. Navigate to the **Events** section.
2. Click **"Create New Event"**.
3. Fill in:

| Field | Required | Notes |
|-------|----------|-------|
| **Title** | ✅ | Event name |
| **Date** | ✅ | Event date |
| **Body** | ✅ | Event description (HTML) |
| **Time** | ❌ | Event time |
| **Location** | ❌ | Physical address or a URL (for virtual events) |
| **Featured Image** | ❌ | Event banner image |
| **Status** | ❌ | `upcoming`, `archived`, or `cancelled` |

### Viewing Event Registrations

1. When visitors register for events, their data is saved.
2. Access registrations via the **Event Registrations** section (or via API).
3. Each registration includes: name, email, phone, company, designation, interests, and questions.

### Event Email Notifications

When someone registers for an event, the system automatically:
1. **Sends a confirmation email** to the registrant with their details.
2. **Sends a notification email** to the organizer (the configured `SMTP_USER` address).

---

## Managing Newsletters

### Creating a Newsletter

1. Navigate to the **Newsletters** section.
2. Click **"Create Newsletter"**.
3. Write the newsletter content:

| Field | Required | Notes |
|-------|----------|-------|
| **Subject** | ✅ | Email subject line (max 200 chars) |
| **HTML Body** | ✅ | Full email content in HTML |
| **Featured Image** | ❌ | Optional image for the newsletter |
| **Status** | ❌ | `draft` or `published` |

### Sending a Newsletter

There are two ways to send:

1. **Set status to "published"** when creating/editing — automatically sends to all active subscribers.
2. **Use the "Send" button** — manually triggers sending to all active subscribers.

After sending, you'll see a report: *"Sent to all subscribers. X succeeded, Y failed."*

### Managing Subscribers

Subscribers are users who sign up via the public newsletter subscription form. The system automatically:
- Records their email and preferences
- Generates an unsubscribe token
- Allows them to unsubscribe via a unique link

---

## Managing Testimonials

1. Navigate to the **Testimonials** section.
2. Create, edit, or delete customer testimonials.

| Field | Required | Notes |
|-------|----------|-------|
| **Client Name** | ✅ | Name of the person |
| **Testimonial Text** | ✅ | The quote/review |
| **Rating** | ✅ | 1–5 star rating |
| **Title** | ❌ | Client's job title or position |
| **Image** | ❌ | URL to client's photo |
| **Status** | ❌ | `published` or `draft` |

---

## Uploading Files

### Supported File Types

| Type | Allowed Formats | Max Upload |
|------|----------------|------------|
| **Images** | JPEG, PNG, GIF, WebP | 1 per field |
| **Documents** | PDF | Up to 10 per field |

### Where Files Are Stored

- **Images**: `frontend/public/uploads/images/`
- **PDFs**: `frontend/public/uploads/pdfs/`

Files are automatically given unique filenames to prevent conflicts.

### Product File Uploads

Products support multiple document types:
- **Product Image** — Main product photo
- **Catalogue** — Product catalogue PDFs
- **Drawings** — Technical drawing PDFs
- **Test Reports** — Test/certification report PDFs
- **Datasheet** — Product datasheet PDF
- **Documents** — General documents

---

## User Roles

| Role | Permissions |
|------|------------|
| `admin` | Create, read, update, delete content |
| `super_admin` | All admin permissions + manage other admin accounts |

### Managing Admin Accounts (super_admin only)

- **View all admins**: See list of all admin accounts
- **Deactivate admin**: Disable an admin account without deleting it
- **Activate admin**: Re-enable a previously deactivated account

---

## Tips & Best Practices

1. **Always preview** blog/event content before publishing.
2. **Use the draft status** to work on content before making it live.
3. **Back up the database** before making bulk changes (see [Maintenance Guide](MAINTENANCE_AND_OPERATIONS.md)).
4. **Optimize images** before uploading — large images slow down page load.
5. **Keep SEO fields filled** — meta titles and descriptions improve search visibility.
6. **Regularly review subscribers** — remove bounced emails to maintain deliverability.
