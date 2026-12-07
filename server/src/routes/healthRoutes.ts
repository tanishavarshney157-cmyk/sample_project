import { Router } from 'express';
import { isDatabaseConnected } from '../config/db.js';
import { env } from '../config/env.js';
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
    providers: {
      ...getAuthProviderCapabilities(),
      cloudinaryConfigured: Boolean(env.CLOUDINARY_CLOUD_NAME),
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
  servers: [{ url: `${env.SERVER_URL}/api/v1` }],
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
  },
};

export const seoRouter = Router();

seoRouter.get(
  '/sitemap.xml',
  asyncHandler(async (_req, res) => {
    const base = env.CLIENT_URL.replace(/\/$/, '');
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
    ];

    const urls = [
      ...staticPaths.map((p) => `<url><loc>${base}${p}</loc></url>`),
      ...categories.map((c) => `<url><loc>${base}/shop?category=${c.slug}</loc></url>`),
      ...collections.map((c) => `<url><loc>${base}/shop?collection=${c.slug}</loc></url>`),
      ...products.map((p) => `<url><loc>${base}/product/${p.slug}</loc></url>`),
      ...blogs.map((b) => `<url><loc>${base}/blog/${b.slug}</loc></url>`),
    ].join('');

    res.setHeader('Content-Type', 'application/xml');
    res.send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
  })
);

seoRouter.get('/robots.txt', (_req, res) => {
  const base = env.CLIENT_URL.replace(/\/$/, '');
  res.setHeader('Content-Type', 'text/plain');
  res.send(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /account\nSitemap: ${base}/sitemap.xml\n`);
});

export default router;
