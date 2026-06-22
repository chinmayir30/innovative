# Setup & Deployment Guide

This guide covers everything needed to set up the Innovate Electronics platform from scratch, configure it for your environment, and deploy it to a hosting provider.

> **⚠️ NOTE**: The project is currently using a **temporary development database**. You must set up your own MongoDB Atlas cluster before going to production. See [Section 4](#4-mongodb-atlas-setup) for step-by-step instructions.

---

## Prerequisites

| Requirement | Minimum Version | Purpose |
|-------------|----------------|---------|
| **Node.js** | 18.x LTS | JavaScript runtime |
| **npm** | 9.x+ | Package manager (bundled with Node.js) |
| **MongoDB Atlas** | — | Cloud database (or local MongoDB 6+) |
| **Gmail Account** | — | SMTP email delivery (App Password required) |
| **Git** | 2.x+ | Version control |

---

## 1. Local Development Setup

### 1.1 Clone and Install

```bash
git clone https://github.com/parthpatyl/innovate_electronics.git
cd innovate_electronics/backend
npm install
```

### 1.2 Environment Configuration

Create or edit the `.env` file in the `backend/` directory:

```bash
# backend/.env

# ─── DATABASE ─────────────────────────────────────────────
# MongoDB Atlas connection string (replace with your own)
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/<database-name>

# ─── EMAIL SERVICE (Gmail SMTP) ──────────────────────────
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=your-email@gmail.com
SMTP_PASS=xxxx xxxx xxxx xxxx        # Gmail App Password (NOT your Gmail password)
SMTP_FROM="Company Name <no-reply@gmail.com>"

# ─── SERVER ──────────────────────────────────────────────
PORT=5000
BASE_URL=http://localhost:5000

# ─── AUTHENTICATION ─────────────────────────────────────
JWT_SECRET=your-super-secret-jwt-key-change-this-in-production

# ─── OPTIONAL ────────────────────────────────────────────
APP_URL=http://localhost:5000         # Used for absolute image URLs in emails
FRONTEND_URL=http://localhost:5000    # CORS allowed origin
RUN_INTEGRATION_TESTS=false           # Set to true to run email tests
TEST_EMAIL=test@example.com           # Email for integration tests
```

> **⚠️ IMPORTANT — Gmail App Password**
> Gmail requires an **App Password** (not your regular password) when using SMTP.
> 1. Enable 2-Factor Authentication on your Google account.
> 2. Go to [Google App Passwords](https://myaccount.google.com/apppasswords).
> 3. Generate a new app password for "Mail".
> 4. Use the generated 16-character password as `SMTP_PASS`.

### 1.3 Seed the Admin User

Before using the CMS, create the initial admin account:

```bash
cd backend
node scripts/maintenance/seedAdmin.js
```

This creates a default admin with:
- **Username**: `admin`
- **Password**: `admin123`

> **⚠️ CHANGE THIS PASSWORD immediately after first login.**

### 1.4 Import Product Data (if starting fresh)

To populate the product catalog from JSON source files:

```bash
cd backend
npm run sync-all    # Runs scripts/upload/unified_upload.js
```

### 1.5 Start the Development Server

```bash
cd backend
npm start
```

The server starts at `http://localhost:5000` and serves:
- **Frontend**: All HTML/CSS/JS from `frontend/`
- **API**: All REST endpoints under `/api/`
- **Static files**: Product images and PDFs from `frontend/public/` and `frontend/assets/`

### 1.6 Running Tests

```bash
cd backend
npm test
```

Tests use **Jest** and **Supertest**. Set `RUN_INTEGRATION_TESTS=true` in `.env` to include email service integration tests.

---

## 2. Docker Deployment (Recommended)

The project includes a `Dockerfile` and `docker-compose.yml` for one-command deployment. This is the **easiest way** to deploy — no need to install Node.js on the host machine.

### 2.1 Prerequisites

- [Docker](https://docs.docker.com/get-docker/) installed (v20+)
- [Docker Compose](https://docs.docker.com/compose/install/) installed (v2+, bundled with Docker Desktop)

### 2.2 Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/parthpatyl/innovate_electronics.git
cd innovate_electronics

# 2. Set up your environment variables
cp backend/.env.example backend/.env
nano backend/.env   # Fill in your MongoDB URI, SMTP credentials, JWT secret

# 3. Build and start
docker compose up -d

# 4. Seed the admin user (first time only)
docker exec innovate-electronics node scripts/maintenance/seedAdmin.js

# 5. Import product data (first time only)
docker exec innovate-electronics node scripts/upload/unified_upload.js
```

The app is now running at **http://localhost:5000**.

### 2.3 Managing the Container

```bash
# View logs
docker compose logs -f

# Stop
docker compose down

# Restart
docker compose restart

# Rebuild after code changes
docker compose up -d --build

# Run a backup
docker exec innovate-electronics node scripts/maintenance/backup.js
```

### 2.4 Persistent Data

Docker volumes are used to persist data across container restarts:

| Volume | Purpose |
|--------|---------|
| `uploads` | Uploaded images and PDFs from the CMS |
| `backups` | Database backup files |

> **Note**: The database is hosted externally on MongoDB Atlas, so product data is safe regardless of container state.

### 2.5 Docker Health Check

The container includes a built-in health check that pings `/api/stats` every 30 seconds. Check container health with:

```bash
docker inspect --format='{{.State.Health.Status}}' innovate-electronics
```

---

## 3. Manual Deployment (Without Docker)

### 3.1 Supported Hosting Platforms

The application is a standard Node.js/Express app and can be deployed to:

| Platform | Recommended For | Notes |
|----------|----------------|-------|
| **Render** | Primary recommendation | Auto-detects Node.js, free tier available |
| **Railway** | Quick deployment | Simple setup, good free tier |
| **DigitalOcean App Platform** | Scalable production | Managed infrastructure |
| **AWS EC2 / Lightsail** | Full control | Requires manual server setup |
| **VPS (any provider)** | Budget hosting | Use PM2 as process manager |

### 3.2 Environment Variables for Production

Set these environment variables on your hosting platform:

| Variable | Production Value | Required |
|----------|-----------------|----------|
| `MONGO_URI` | Your MongoDB Atlas connection string | ✅ |
| `PORT` | Usually auto-set by platform | ✅ |
| `SMTP_HOST` | `smtp.gmail.com` | ✅ |
| `SMTP_PORT` | `465` | ✅ |
| `SMTP_SECURE` | `true` | ✅ |
| `SMTP_USER` | Your Gmail address | ✅ |
| `SMTP_PASS` | Your Gmail App Password | ✅ |
| `SMTP_FROM` | `"Innovate Electronics <no-reply@gmail.com>"` | ✅ |
| `JWT_SECRET` | Strong random string (min 32 chars) | ✅ |
| `APP_URL` | `https://your-domain.com` | ✅ |
| `BASE_URL` | `https://your-domain.com` | ✅ |
| `FRONTEND_URL` | `https://your-domain.com` | ✅ |
| `RENDER_EXTERNAL_URL` | Auto-set by Render | Auto |

### 3.3 Deploying to Render

1. **Connect your Git repository** to Render.
2. **Create a new Web Service** with these settings:

| Setting | Value |
|---------|-------|
| **Root Directory** | `backend` |
| **Build Command** | `npm install` |
| **Start Command** | `npm start` |
| **Environment** | Node |

3. **Add environment variables** from section 3.2 above.
4. **Deploy**. Render will automatically build and start the server.

### 3.4 Deploying to a VPS

```bash
# 1. SSH into your server
ssh user@your-server-ip

# 2. Install Node.js (if not installed)
curl -fsSL https://deb.nodesource.com/setup_18.x | sudo -E bash -
sudo apt-get install -y nodejs

# 3. Install PM2 globally (process manager)
sudo npm install -g pm2

# 4. Clone the repository
git clone https://github.com/parthpatyl/innovate_electronics.git
cd innovate_electronics/backend

# 5. Install dependencies
npm install --production

# 6. Create .env file with production values
nano .env

# 7. Start with PM2
pm2 start server.js --name "innovate-electronics"
pm2 save
pm2 startup   # Auto-start on server reboot
```

### 3.5 Reverse Proxy (Nginx)

For production deployments with a custom domain, set up Nginx:

```nginx
server {
    listen 80;
    server_name your-domain.com www.your-domain.com;

    # Redirect HTTP to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name your-domain.com www.your-domain.com;

    ssl_certificate     /etc/letsencrypt/live/your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/your-domain.com/privkey.pem;

    # Proxy all requests to the Node.js app
    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # Cache static assets
    location ~* \.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot|pdf)$ {
        proxy_pass http://127.0.0.1:5000;
        expires 7d;
        add_header Cache-Control "public, immutable";
    }
}
```

### 3.6 SSL Certificate (Let's Encrypt)

```bash
sudo apt install certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com -d www.your-domain.com
```

---

## 4. CORS Configuration

The server is pre-configured with CORS for these origins (in `server.js`):

```
http://localhost:3000
http://localhost:5000
http://127.0.0.1:5500
https://innovate-electronics.com
https://www.innovate-electronics.com
```

To add additional origins, either:
- Set the `APP_URL` or `FRONTEND_URL` environment variable, or
- Edit the `allowedOrigins` array in `backend/server.js` (line 34–43).

---

## 5. MongoDB Atlas Setup

> **This is a required step.** The project currently uses a temporary development database. You must create your own MongoDB Atlas cluster.

### 5.1 Create an Account & Cluster

1. Sign up at [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) (free tier available).
2. Create a new **Organization** and **Project** (e.g., "Innovate Electronics").
3. Create a new **Free Tier** cluster (M0 Sandbox — completely free, no credit card required).
4. Wait for the cluster to be provisioned (~1–3 minutes).

### 5.2 Configure Access

1. Under **Database Access**, click **Add New Database User**:
   - Choose **Password** authentication.
   - Set a **strong username and password** (avoid special characters like `@`, `%`, `/` in the password to prevent URL encoding issues).
   - Set **Built-in Role** to `readWriteAnyDatabase`.
2. Under **Network Access**, click **Add IP Address**:
   - For development: add your current IP, or click **Allow Access from Anywhere** (`0.0.0.0/0`).
   - For production: add only your server's IP address for security.

### 5.3 Get the Connection String

1. Click **Connect** → **Connect your application**.
2. Copy the connection string.
3. Replace `<password>` with your database user password.
4. Replace `<database-name>` with `innovatelectronics`.

Example:
```
mongodb+srv://username:password@cluster0.xxxxx.mongodb.net/innovatelectronics
```

### 5.4 Database Name

The application uses the database name `innovatelectronics`. This is specified in the connection string. The following collections are automatically created:

| Collection | Purpose |
|-----------|---------|
| `unifiedproducts` | Product catalog (categories, subcategories, products) |
| `admins` | Admin user accounts |
| `blogs` | Blog posts |
| `events` | Event listings |
| `eventregistrations` | Event attendee registrations |
| `newsletters` | Newsletter content |
| `subscribers` | Newsletter subscribers |
| `testimonials` | Customer testimonials |

---

## 6. File Upload Storage

Uploaded files (product images, PDFs, blog images) are stored locally in:

```
frontend/public/uploads/
├── images/      # Uploaded images
└── pdfs/        # Uploaded PDFs and documents
```

> **⚠️ IMPORTANT for cloud deployments**: Local file storage is **ephemeral** on platforms like Render and Railway. Uploaded files will be lost on redeployment. For production, consider:
> - Using an **S3-compatible object storage** (AWS S3, DigitalOcean Spaces, Cloudflare R2)
> - Using a **persistent disk** if your platform supports it
> - Pre-loading assets during the build step

---

## 7. Post-Deployment Verification

After deployment, verify the following:

| Check | URL/Command | Expected Result |
|-------|-------------|-----------------|
| Homepage | `https://your-domain.com` | Landing page loads |
| API Health | `GET /api/unifiedproducts` | JSON product data |
| Admin Login | `POST /api/auth/login` | Returns JWT token |
| Employee Zone | `/html/employeezone.html` | CMS panel loads |
| Email Service | Submit contact form | Confirmation email received |
| Static Files | `/assets/logo.png` (example) | Image loads |
| SEO Tags | View source of `/subcategory.html?category=RF...` | Dynamic title/meta |

---

## 8. Updating the Application

```bash
# Pull latest changes
git pull origin main

# ── If using Docker: ──
docker compose up -d --build

# ── If using PM2 (manual deployment): ──
cd backend
npm install
pm2 restart innovate-electronics
```
