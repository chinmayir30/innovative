# Innovate Electronics

A modern, full-stack web application for the Innovate Electronics platform. This project includes a public-facing website and an administrative backend for managing products, blogs, events, and newsletters.

## Tech Stack

- **Frontend:** Static HTML, CSS, JavaScript
- **Backend:** Node.js, Express.js
- **Database:** MongoDB (via Mongoose)
- **Deployment:** Docker & Docker Compose

## Project Structure

```text
innovate_electronics/
├── backend/          # Express.js REST API and admin logic
│   ├── config/       # Configuration and database connection
│   ├── controllers/  # Route controllers
│   ├── models/       # Mongoose database schemas
│   ├── routes/       # API endpoints
│   └── scripts/      # Maintenance, backup, and seeding scripts
├── frontend/         # Static assets served by the backend
│   ├── css/
│   ├── html/
│   ├── js/
│   └── public/       # Uploaded files (images, PDFs)
├── docs/             # Technical documentation
└── docker-compose.yml
```

## Getting Started

### Prerequisites

- [Docker](https://www.docker.com/) and Docker Compose (for containerized deployment)
- [Node.js](https://nodejs.org/) v18+ (for local development)
- A MongoDB cluster or local instance

### Quick Start with Docker

The easiest way to run the application is using Docker.

1. **Configure Environment:**
   Copy `backend/.env.example` to `backend/.env` and update the required variables (especially `MONGO_URI` and `JWT_SECRET`).

   ```bash
   cp backend/.env.example backend/.env
   ```

2. **Start the application:**
   ```bash
   docker compose up -d
   ```

3. **Access the platform:**
   - Website: `http://localhost:5000`
   - API Health Check: `http://localhost:5000/api/stats`

### Local Development

1. Navigate to the backend directory and install dependencies:
   ```bash
   cd backend
   npm install
   ```

2. Configure your `.env` file as mentioned above.

3. Start the development server:
   ```bash
   npm start
   ```

## Documentation

For more detailed technical information, please refer to the `docs/` directory:

- [Database Schema & Data Models](docs/DATABASE_SCHEMA.md)
- [Maintenance & Operations](docs/MAINTENANCE_AND_OPERATIONS.md)
- [Known Issues & Technical Debt](docs/KNOWN_ISSUES.md)
