# VASTA — Luxury 3D Gold & Diamond Jewellery E-Commerce Platform

> **Tagline**: *Timeless Elegance. Eternal Brilliance.*

VASTA is a production-oriented full-stack TypeScript monorepo (`client/` + `server/`) structured as a **Vercel multi-service project** (`vercel.json` at repository root), combining a React + Vite + Three.js storefront with an Express + TypeScript + MongoDB Atlas backend.

## Architecture & Routing (Single Domain on Vercel)
- **Root Directory**: `.` (repository root containing `vercel.json`, `client/`, and `server/`)
- **Frontend Service (`client`)**: `root: "client"`, `framework: "vite"`, routed via `/`
- **Backend Service (`server`)**: `root: "server"`, `framework: "express"`, routed via `/api/*` (`/api/v1/*`)
- **Node.js Runtime**: `22.x` LTS

## Local Development Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy the example templates:
- `cp server/.env.example server/.env`
- `cp client/.env.example client/.env`

For **persistent local MongoDB / MongoDB Atlas**:
- Set `MONGODB_URI` in `server/.env`, `USE_IN_MEMORY_DB=false`, and `VITE_API_URL=/api/v1` (Vite proxies `/api` to `:5000`).
- Seed the database and create your first Super Admin:
```bash
npm run seed
ADMIN_EMAIL=admin@yourdomain.com ADMIN_PASSWORD=StrongPassword123! npm run create-admin
npm run dev
```

For **zero-dependency local demo** (in-memory MongoDB):
- Set `USE_IN_MEMORY_DB=true` and `DEV_AUTH_MODE=true` in `server/.env`, then run `npm run dev`.

Or test the full Vercel multi-service routing locally using Vercel CLI:
```bash
vercel dev
```

## Verification Commands
```bash
npm run typecheck
npm run lint
npm test
npm run build
```

## Local Endpoints
- Storefront: `http://localhost:5173`
- Admin Portal: `http://localhost:5173/admin`
- REST API Base: `http://localhost:5000/api/v1`
- Health Check: `http://localhost:5000/api/v1/health`
- OpenAPI / Swagger UI: `http://localhost:5000/api/docs`

## Documentation
- [Architecture & Database Schema](./docs/ARCHITECTURE.md)
- [Setup, Credentials & Vercel Deployment Guide](./docs/DEPLOYMENT.md)
- [Client Pre-Launch Checklist](./docs/LAUNCH_CHECKLIST.md)
