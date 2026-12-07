# VASTA — Pre-Launch Client Verification & Handover Checklist

Before activating commercial sales on a public domain, the business owner must verify and complete every item below:

- [ ] **Business Identity & Legal Policies**: Replace draft policies (`policies_draft` in Admin CMS) with lawyer-approved Shipping, Return, Cancellation, Privacy, and Terms & Conditions texts.
- [ ] **Brand Contact Details**: Configure verified showroom address, customer support email, and official WhatsApp Business number in Admin CMS (`brand_info`).
- [ ] **Authentic Inventory & Hallmarking**: Replace the 42 demonstration sample products with verified commercial SKUs, real studio photography on Cloudinary, and genuine BIS Hallmark HUID / IGI / GIA certification numbers.
- [ ] **Live Metal Rates**: Update daily 14K / 18K / 22K / 24K gold and platinum rates in Admin Panel → Rates & CMS.
- [ ] **COD & Shipping Rules**: Review `ShippingZones` and `ShippingRates` to confirm exact domestic postal rules, COD order limits, and international courier arrangements.
- [ ] **Production Secrets**: Set `NODE_ENV=production`, `DEV_AUTH_MODE=false`, `USE_IN_MEMORY_DB=false`, and generate fresh 64-character `JWT_ACCESS_SECRET` & `JWT_REFRESH_SECRET`.
- [ ] **External Auth & Email Providers**: Configure production Google OAuth 2.0, Firebase Phone Auth (Blaze plan), Cloudinary, and Resend verified domain.
- [ ] **First Admin Account**: Create the owner's Super Admin account via `npm run create-admin`.
- [ ] **Automated Verification**: Confirm `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build` pass with zero errors.
