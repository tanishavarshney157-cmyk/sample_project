# VASTA — Complete Setup, Credentials & Vercel Multi-Service Deployment Guide

## 1. Vercel Multi-Service Configuration

VASTA is configured in [vercel.json](../vercel.json) as a **Vercel Services** project:
- **Root Directory**: `.` (keep at repository root — do NOT change Root Directory to `client` or `server`)
- **Services**:
  - `client`: `root: "client"`, `framework: "vite"` (serves `/` and SPA routes)
  - `server`: `root: "server"`, `framework: "express"` (serves `/api` and `/api/*`)
- **Node.js Version**: `22.x` LTS

### Exact Vercel Dashboard Settings
1. Import `https://github.com/<your-org>/<your-repo>.git` in Vercel.
2. **Root Directory**: `.` (repository root).
3. **Node.js Version**: `22.x` in Project Settings → General.
4. **Environment Variables** (Production & Preview):
   - Configure all mandatory backend variables (`NODE_ENV=production`, `MONGODB_URI`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `CLIENT_URL`, `SERVER_URL`, `CORS_ALLOWED_ORIGINS`, `DEV_AUTH_MODE=false`, `USE_IN_MEMORY_DB=false`) and optional provider keys (`GOOGLE_CLIENT_ID`, `FIREBASE_*`, `CLOUDINARY_*`, `EMAIL_PROVIDER`, `EMAIL_PROVIDER_API_KEY`, `EMAIL_FROM`).
   - Configure frontend variable `VITE_API_URL=/api/v1` (same-domain routing through Vercel Services rewrites) and optional `VITE_GOOGLE_CLIENT_ID` / `VITE_FIREBASE_*` / `VITE_ENABLE_DEV_AUTH=false`.
5. **Custom Domain & HTTPS**:
   - Add your domain in Project Settings → Domains.
   - Update `CLIENT_URL`, `SERVER_URL`, and `CORS_ALLOWED_ORIGINS` to `https://yourdomain.com`.

## 2. Database & First Admin Initialization (MongoDB Atlas)

1. Create a MongoDB Atlas M0 (or higher) cluster and obtain your SRV `MONGODB_URI`.
2. Ensure Atlas Network Access allows your Vercel deployment egress (or `0.0.0.0/0` with strong database user credentials).
3. Run the idempotent seed & first-admin scripts against `MONGODB_URI` once before launch:
   ```bash
   npm run seed
   ADMIN_EMAIL=owner@yourdomain.com ADMIN_PASSWORD=StrongAdminPassword123! npm run create-admin
   ```

## 3. External Service Credentials

| Service | Mandatory? | Variables |
|---|---|---|
| **MongoDB Atlas** | Mandatory | `MONGODB_URI` |
| **JWT Secrets** | Mandatory | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` (64+ char random hex) |
| **Frontend API Base** | Mandatory | `VITE_API_URL=/api/v1` |
| **Google OAuth 2.0** | Optional | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `VITE_GOOGLE_CLIENT_ID` |
| **Firebase Phone OTP** | Optional | `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `VITE_FIREBASE_*` |
| **Cloudinary Media** | Optional | `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` |
| **Resend Email** | Optional | `EMAIL_PROVIDER=resend`, `EMAIL_PROVIDER_API_KEY`, `EMAIL_FROM` |

## 4. Local Testing Including `vercel dev`

```bash
npm install
npm run typecheck
npm run lint
npm test
npm run build
vercel dev
```

## 5. Backups & Free-Tier Considerations
- **Vercel Free / Hobby**: Restricted to non-commercial personal use; upgrade to Vercel Pro before commercial sales.
- **MongoDB Atlas M0**: 512 MB storage, 500 max connections (`maxPoolSize` is tuned to `10` on Vercel to protect connection limits). Back up regularly via `mongodump`.
- **Resend / Firebase / Cloudinary**: Free tiers carry daily/monthly quotas; upgrade prior to production launch traffic.
