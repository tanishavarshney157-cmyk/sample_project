# VASTA — Luxury 3D Gold & Diamond Jewellery E-Commerce Platform

> **Tagline**: *Timeless Elegance. Eternal Brilliance.*

VASTA is a full-stack TypeScript monorepo (`client/` + `server/`) built for luxury gold and diamond retail across India and international destinations, featuring interactive Three.js / React Three Fiber 3D inspection, server-authoritative jewellery pricing, Cash on Delivery (COD) checkout, manual shipping management, customer dashboard, and an RBAC-protected `/admin` portal.

## Quick Start

```bash
npm install
# Option A: Use real MongoDB URI in server/.env, then:
npm run seed
ADMIN_EMAIL=admin@vasta.local ADMIN_PASSWORD=StrongPassword123! npm run create-admin
npm run dev

# Option B: Zero-dependency local demo using in-memory MongoDB:
# Set USE_IN_MEMORY_DB=true in server/.env, then run:
npm run dev
```

- Storefront: `http://localhost:5173`
- Admin Portal: `http://localhost:5173/admin`
- REST API Base: `http://localhost:5000/api/v1`
- OpenAPI / Swagger UI: `http://localhost:5000/api/docs`

## Documentation
- [Architecture & Database Schema](./docs/ARCHITECTURE.md)
- [Setup, Credentials & Deployment Guide](./docs/DEPLOYMENT.md)
- [Client Pre-Launch Checklist](./docs/LAUNCH_CHECKLIST.md)
