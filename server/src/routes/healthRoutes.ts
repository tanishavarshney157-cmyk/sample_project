import { Router } from 'express';
import { isDatabaseConnected } from '../config/db.js';
import { effectiveClientUrl, effectiveServerUrl, env, isVercel } from '../config/env.js';
import { Product, Collection, Category, BlogPost } from '../models/index.js';
import { getAuthProviderCapabilities } from '../services/authService.js';
import { sendSuccess } from '../utils/apiResponse.js';
import { asyncHandler } from '../middleware/errorHandler.js';

const router = Router();

router.get('/health', (_req, res) => {
  sendSuccess(res, {
    status: isDatabaseConnected() ? 'healthy' : 'degraded',
    databaseConnected: isDatabaseConnected(),
    uptimeSeconds: Math.round(process.uptime()),
    environment: env.NODE_ENV,
    runtime: isVercel ? 'vercel-serverless' : 'node-server',
    providers: {
      ...getAuthProviderCapabilities(),
      cloudinaryConfigured: Boolean(
        env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET
      ),
      emailProvider: env.EMAIL_PROVIDER,
    },
  });
});

export const openApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'VASTA Luxury Jewellery E-Commerce API',
    version: '1.0.0',
    description:
      'REST APIs for VASTA Gold & Diamond Jewellery platform — authentication, dynamic catalogue, server-side pricing, COD checkout, manual shipping, customer dashboard, and RBAC admin panel.',
  },
  servers: [{ url: `${effectiveServerUrl}/api/v1` }],
  paths: {
    '/health': { get: { summary: 'API & Database Health Check' } },
    '/auth/register': { post: { summary: 'Register customer account' } },
    '/auth/login': { post: { summary: 'Login with email and password' } },
    '/auth/google': { post: { summary: 'Sign in with Google ID token' } },
    '/auth/phone/send-otp': { post: { summary: 'Initiate mobile OTP verification' } },
    '/auth/phone/verify': { post: { summary: 'Verify Firebase or Dev OTP' } },
    '/products': { get: { summary: 'List & filter jewellery products' } },
    '/products/{slug}': { get: { summary: 'Get product detail with authoritative price breakdown' } },
    '/search': { get: { summary: 'Search catalogue with suggestions' } },
    '/cart': { get: { summary: 'Retrieve active & saved-for-later cart' } },
    '/orders': { post: { summary: 'Place COD order with idempotency and atomic inventory deduction' } },
    '/orders/track': { get: { summary: 'Track order status timeline' } },
    '/shipping/quote': { post: { summary: 'Check postal serviceability & COD eligibility' } },
    '/admin/analytics': { get: { summary: 'Database-driven admin analytics' } },
    '/admin/upload': { post: { summary: 'Upload product media to Cloudinary' } },
  },
};

export const seoRouter = Router();

function getBaseUrlFromReq(req: { headers: Record<string, unknown>; protocol?: string }): string {
  const host = typeof req.headers['x-forwarded-host'] === 'string'
    ? req.headers['x-forwarded-host']
    : typeof req.headers.host === 'string'
      ? req.headers.host
      : '';
  const proto = typeof req.headers['x-forwarded-proto'] === 'string'
    ? req.headers['x-forwarded-proto']
    : req.protocol || 'https';
  if (effectiveClientUrl && !effectiveClientUrl.includes('localhost')) {
    return effectiveClientUrl.replace(/\/$/, '');
  }
  return host ? `${proto}://${host}` : effectiveClientUrl.replace(/\/$/, '');
}

seoRouter.get(
  '/sitemap.xml',
  asyncHandler(async (req, res) => {
    const base = getBaseUrlFromReq(req);
    const [products, collections, categories, blogs] = await Promise.all([
      Product.find({ status: 'published' }).select('slug updatedAt').lean(),
      Collection.find({ isActive: true }).select('slug updatedAt').lean(),
      Category.find({ isActive: true }).select('slug updatedAt').lean(),
      BlogPost.find({ isPublished: true }).select('slug updatedAt').lean(),
    ]);

    const staticPaths = [
      '/',
      '/shop',
      '/about',
      '/craftsmanship',
      '/certification',
      '/track-order',
      '/international-orders',
      '/contact',
      '/faq',
      '/blog',
      '/guides/ring-size',
      '/guides/diamond-buying',
      '/guides/gold-purity',
      '/guides/jewellery-care',
    ];

    const escapeXml = (str: string) =>
      str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const urls = [
      ...staticPaths.map((p) => `<url><loc>${escapeXml(`${base}${p}`)}</loc></url>`),
      ...categories.map((c) => `<url><loc>${escapeXml(`${base}/shop?category=${c.slug}`)}</loc></url>`),
      ...collections.map((c) => `<url><loc>${escapeXml(`${base}/shop?collection=${c.slug}`)}</loc></url>`),
      ...products.map(
        (p) =>
          `<url><loc>${escapeXml(`${base}/product/${p.slug}`)}</loc>${
            p.updatedAt ? `<lastmod>${new Date(p.updatedAt).toISOString()}</lastmod>` : ''
          }</url>`
      ),
      ...blogs.map(
        (b) =>
          `<url><loc>${escapeXml(`${base}/blog/${b.slug}`)}</loc>${
            b.updatedAt ? `<lastmod>${new Date(b.updatedAt).toISOString()}</lastmod>` : ''
          }</url>`
      ),
    ].join('');

    res.setHeader('Content-Type', 'application/xml');
    res.send(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`
    );
  })
);

seoRouter.get('/robots.txt', (req, res) => {
  const base = getBaseUrlFromReq(req);
  res.setHeader('Content-Type', 'text/plain');
  res.send(
    `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /account\nDisallow: /checkout\nDisallow: /cart\nDisallow: /wishlist\nDisallow: /login\nDisallow: /register\nDisallow: /forgot-password\nDisallow: /reset-password\nSitemap: ${base}/api/v1/sitemap.xml\n`
  );
});

export default router;
