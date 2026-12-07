# VASTA — Complete Setup, Credentials, Deployment & Maintenance Guide

## 1. Local Development Setup

### Required Software
- **Node.js 22.x LTS** and **npm 10+**
- **MongoDB Atlas** account (or local MongoDB Community Server 7.x+, or `USE_IN_MEMORY_DB=true` for zero-install ephemeral local testing)
- **Git**

### Installation & Local Start
```bash
cd vasta
npm install
cp server/.env.example server/.env
cp client/.env.example client/.env
```
Edit `server/.env` and set `MONGODB_URI`, `JWT_ACCESS_SECRET`, and `JWT_REFRESH_SECRET` (or set `USE_IN_MEMORY_DB=true` for an ephemeral local database with auto-seeding).

```bash
# Seed 42 sample products, categories, collections, shipping zones, metal rates & settings
npm run seed

# Create your first Super Admin account (never hardcoded)
ADMIN_EMAIL=owner@yourdomain.com ADMIN_PASSWORD=StrongAdminPassword123! npm run create-admin

# Start both Express API (:5000) and Vite React Client (:5173)
npm run dev
```

## 2. Obtaining External Service Credentials

1. **MongoDB Atlas (Database)**:
   - Create a free M0 cluster at https://www.mongodb.com/cloud/atlas
   - Create a database user, allow network access (`0.0.0.0/0` for Render or specific egress IPs), and copy the SRV connection string into `MONGODB_URI`.
2. **Google OAuth 2.0**:
   - Visit Google Cloud Console → APIs & Services → Credentials → Create OAuth 2.0 Client ID (Web application).
   - Add your frontend origins (`http://localhost:5173`, `https://your-domain.com`) to Authorized JavaScript Origins.
   - Set `GOOGLE_CLIENT_ID` in `server/.env` and `VITE_GOOGLE_CLIENT_ID` in `client/.env`.
3. **Firebase Phone OTP**:
   - Create a Firebase project → Authentication → Sign-in method → Enable Phone.
   - Generate a Service Account key JSON in Project Settings → Service Accounts (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`) for `server/.env`, and Web App config (`VITE_FIREBASE_*`) for `client/.env`.
4. **Cloudinary (Media CDN)**:
   - Create a free account at https://cloudinary.com and copy `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`.
5. **Transactional Email (Resend)**:
   - Create an API key at https://resend.com, verify your sending domain, and set `EMAIL_PROVIDER=resend` + `EMAIL_PROVIDER_API_KEY`. When `EMAIL_PROVIDER=dev`, emails are logged locally in server output and saved in the `Notification` collection with `deliveryStatus: "logged_dev"`.

## 3. Production Deployment

### Backend on Render
1. Push repository to GitHub (using client-owned GitHub organization/account).
2. Create a **New Web Service** on Render pointing to `vasta/` with:
   - **Build Command**: `npm install && npm run build --workspace=server`
   - **Start Command**: `npm run start --workspace=server`
3. Add all production environment variables (`NODE_ENV=production`, `DEV_AUTH_MODE=false`, `USE_IN_MEMORY_DB=false`, strong 64-char JWT secrets, `MONGODB_URI`, `CORS_ALLOWED_ORIGINS`, `CLIENT_URL`).
4. Run `npm run seed --workspace=server` and `npm run create-admin --workspace=server` once from Render Shell.

### Frontend on Cloudflare Pages (Commercial-Friendly Free Tier)
1. Connect GitHub repository in Cloudflare Pages:
   - **Build Command**: `npm install && npm run build --workspace=client`
   - **Build Output Directory**: `client/dist`
   - **Environment Variables**: `VITE_API_URL=https://api.yourdomain.com/api/v1`, `VITE_ENABLE_DEV_AUTH=false`.
2. *Note on Vercel*: Vercel Hobby tier restricts commercial e-commerce usage; use Cloudflare Pages free tier or Vercel Pro for commercial launch.

### Custom Domain, DNS & HTTPS
- Add `yourdomain.com` and `www.yourdomain.com` to Cloudflare Pages (CNAME to `*.pages.dev`).
- Add `api.yourdomain.com` CNAME pointing to your Render service hostname.
- Enable **Full (Strict)** SSL/TLS in Cloudflare for automatic HTTPS certificates.

## 4. Database Backups, Restoration & Maintenance
- **Backup (MongoDB Atlas M0)**: Schedule periodic exports using `mongodump --uri="$MONGODB_URI" --archive=vasta-backup-$(date +%F).gz --gzip`.
- **Restore**: `mongorestore --uri="$MONGODB_URI" --archive=vasta-backup.gz --gzip --drop`.
- **Error Monitoring**: Connect Sentry or Render Log Streams in production; inspect `/api/v1/health` for uptime checks.

## 5. Free-Tier Service Limitations & Upgrade Triggers
- **MongoDB Atlas M0**: 512 MB storage limit; no automated point-in-time recovery. Upgrade to M10+ before heavy traffic.
- **Render Free**: Spins down after 15 minutes of inactivity (30–50s cold start). Upgrade to Starter ($7/mo) for always-on API response times.
- **Cloudinary Free**: 25 monthly credits (~25 GB bandwidth/storage).
- **Firebase Spark**: 10 SMS verifications/day free; upgrade to Blaze pay-as-you-go for production OTP traffic.
- **Resend Free**: 100 transactional emails/day, 3,000/month.
