# VASTA — Architecture, Database Design, User Journeys & Implementation Blueprint

## 1. Executive Architecture Overview

**VASTA** is a full-stack luxury gold and diamond jewellery e-commerce platform built as a TypeScript monorepo (`client/`, `server/`, `tests/`, `docs/`).

- **Brand Identity**: VASTA — *Timeless Elegance. Eternal Brilliance.*
- **Palette**: Primary Emerald Green (`#063D30`), Royal Gold (`#C9A45C`), Luxury Ivory (`#FAF7EF`), Dark Forest Green (`#10251E`), Champagne Gold (`#E8D5AD`), White (`#FFFFFF`).
- **Typography**: `Cormorant Garamond` (display/editorial headings) + `Manrope` (UI/body).
- **Monetary Precision**: All prices, metal rates, discounts, shipping fees, and taxes are stored in **integer minor units** (paise for INR: ₹1 = 100 paise) to eliminate floating-point arithmetic errors. Multi-currency display (`INR`, `USD`, `GBP`, `EUR`, `AED`) converts from the base INR price using admin-configurable `CurrencyRates`, clearly displaying conversion disclaimers unless settlement is explicitly enabled.

### High-Level System Diagram

```
[React + Vite + R3F SPA]  <--HTTPS/JSON + HTTP-Only Cookies-->  [Express + TypeScript REST API (/api/v1)]
        |                                                                   |
  - TanStack Query                                                  - Zod Request Validation
  - Zustand (UI/Currency/GuestCart)                                 - JWT Access + Rotating Refresh Tokens
  - Three.js / React Three Fiber                                    - RBAC & Ownership Middleware
  - GSAP / Motion (Lazy & Reduced-Motion)                           - Atomic Inventory / Order Services
                                                                            |
                                                          [MongoDB Atlas / Mongoose (29 Collections)]
                                                          [Cloudinary Media | Email Provider / Dev Logger]
```

## 2. Database Schema Design (29 Collections)

All 29 collections live in `server/src/models/`:
1. `User`, 2. `Role`, 3. `Session`, 4. `Address`, 5. `Category`, 6. `Collection`,
7. `Product`, 8. `ProductVariant`, 9. `InventoryLog`, 10. `Cart`, 11. `Wishlist`,
12. `Order`, 13. `OrderStatusHistory`, 14. `Coupon`, 15. `Review`,
16. `ShippingZone`, 17. `ShippingRate`, 18. `MetalRate`, 19. `CurrencyRate`,
20. `Banner`, 21. `HomepageSection`, 22. `BlogPost`, 23. `Enquiry`,
24. `SupportTicket`, 25. `ReturnRequest`, 26. `NewsletterSubscriber`,
27. `Notification`, 28. `Setting`, 29. `AuditLog`.

### Critical Integrity Rules
- **Backend Price Recalculation**: Frontend prices are informational only. Cart totals, coupon discounts, taxes (e.g., 3% GST), shipping, COD charges, and calculated metal+diamond prices are always computed server-side from authoritative `MetalRate`, `Product`, `ProductVariant`, `Coupon`, `ShippingZone`, and `ShippingRate` records.
- **Immutable Order Snapshot**: Each order line item stores a frozen `unitPriceBreakdown` snapshot at purchase time so future gold rate or price updates never mutate historical orders or invoices.
- **Atomic Inventory Updates**: Order placement uses atomic conditional updates (`stockQuantity - reservedQuantity >= qty`) with rollback on multi-item failure (or MongoDB transactions when replica set is active), preventing negative stock and overselling.
- **Duplicate Order Prevention**: Checkout requests carry a client-generated `idempotencyKey` checked against existing orders.
- **Separate Payment & Fulfilment Lifecycles**: `orderStatus` tracks physical fulfilment (`order_placed` → `awaiting_verification` → `confirmed` → `processing` → `packed` → `shipped` → `out_for_delivery` → `delivered` / `cancelled` / `return_requested` / `returned`), while `paymentStatus` tracks COD collection (`pending` → `collected` / `failed` → `reconciled`).

## 3. Security Architecture

- **Authentication**: Email/password (bcrypt cost 12), Email Verification token, Google OAuth 2.0 ID token verification, Mobile OTP verification (Firebase Phone Auth ID token or explicit Dev Mode when unconfigured), Password Reset token (hashed SHA-256 in DB, 15-min TTL).
- **Tokens & Cookies**: Short-lived JWT Access Token (15m) + Rotating Refresh Token (7d) stored in `HttpOnly`, `SameSite=Lax`, `Secure` (in production) cookies, tracked in `Sessions` with reuse detection (revoking entire token family on theft).
- **Hardening**: Helmet headers, strict CORS allowlist, express-rate-limit (auth endpoints tighter than catalogue), custom NoSQL operator sanitization (`$` / `.`), XSS input sanitization, Zod validation on every route, sensitive field redaction in logs, RBAC (`super_admin`, `product_manager`, `order_manager`, `customer_support`), and `AuditLog` entries on administrative mutations.

## 4. 3D & Performance Architecture

- **Hero 3D**: Custom procedural multi-faceted solitaire diamond + high-polish 18K/22K gold band in Three.js / React Three Fiber with `MeshPhysicalMaterial`, environment reflections, floating gold dust particles, cursor parallax, and smooth rotation.
- **Interactive Product 3D Viewer**: Reusable `<Jewellery3DViewer />` supporting 360° OrbitControls, zoom, metal finish switching (Yellow Gold, Rose Gold, White Gold / Platinum), preset camera angles, camera reset, fullscreen toggle, and procedural/GLB model rendering.
- **Resilience & Performance**: Lazy-loaded via `React.lazy` + `Suspense`, `frameloop="demand"` or IntersectionObserver pause when offscreen, capped DPR (`[1, 1.75]`), WebGL capability detection, `prefers-reduced-motion` support, and instant static editorial fallback when WebGL is unavailable or disabled.

## 5. Free-Tier Architecture & Limitations

| Service | Role | Free-Tier Limits & Caveats |
|---|---|---|
| **MongoDB Atlas (M0)** | Primary Database | 512 MB storage, shared RAM/vCPU, 500 max connections. Backups require manual `mongodump` on M0. |
| **Cloudinary (Free)** | Image & GLB Media CDN | 25 credits/month (~25 GB bandwidth or storage). Supports automatic WebP/AVIF & responsive resizing. |
| **Render (Free Web Service)** | Node.js / Express API | 512 MB RAM, spins down after 15 mins of inactivity (30–50s cold start). Paid Starter ($7/mo) removes cold starts. |
| **Cloudflare Pages / Vercel** | React SPA Hosting | Unlimited bandwidth on CF Pages (commercial use permitted); Vercel Hobby is non-commercial (requires Pro for commercial launch). |
| **Resend / Brevo (Free)** | Transactional Emails | 100 emails/day (Resend) or 300/day (Brevo). Falls back to clearly labelled Dev Email Logger locally. |
| **Firebase Auth (Spark)** | Phone OTP Auth | 10 SMS/day free on Spark plan (upgradable to Blaze pay-as-you-go for production OTP). |
