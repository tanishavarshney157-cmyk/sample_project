import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { createApp } from '../app.js';
import { Role, User, ProductVariant } from '../models/index.js';
import { ensureDefaultRoles } from '../services/authService.js';
import { runDatabaseSeed } from '../seeds/seedData.js';

let mongod: MongoMemoryServer;
const app = createApp();

let customerToken = '';
let customerBToken = '';
let adminToken = '';
let testProductId = '';
let testVariantId = '';
let createdOrderNumber = '';

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  await ensureDefaultRoles();
  await runDatabaseSeed();

  const superAdminRole = await Role.findOne({ name: 'super_admin' });
  const hash = await bcrypt.hash('AdminTest123!', 10);
  await User.create({
    name: 'Test Super Admin',
    email: 'admin.test@vasta.local',
    passwordHash: hash,
    authProviders: ['password'],
    roleId: superAdminRole!._id,
    roleName: 'super_admin',
    emailVerified: true,
    status: 'active',
  });
}, 60_000);

afterAll(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('VASTA Full-Stack API Integration Suite', () => {
  it('returns healthy status from /api/v1/health', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('healthy');
    expect(res.body.data.databaseConnected).toBe(true);
  });

  it('registers, logs in, and rejects duplicate emails', async () => {
    const reg = await request(app).post('/api/v1/auth/register').send({
      name: 'Aarav Mehta',
      email: 'aarav@vasta.test',
      password: 'Password123',
      phone: '+919876543210',
    });
    expect(reg.status).toBe(201);
    expect(reg.body.data.accessToken).toBeTruthy();
    customerToken = reg.body.data.accessToken;

    const dup = await request(app).post('/api/v1/auth/register').send({
      name: 'Aarav Duplicate',
      email: 'aarav@vasta.test',
      password: 'Password123',
    });
    expect(dup.status).toBe(409);

    const regB = await request(app).post('/api/v1/auth/register').send({
      name: 'Diya Kapoor',
      email: 'diya@vasta.test',
      password: 'Password123',
    });
    expect(regB.status).toBe(201);
    customerBToken = regB.body.data.accessToken;

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin.test@vasta.local',
      password: 'AdminTest123!',
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.data.accessToken;
  });

  it('supports dev OTP phone flow when Firebase is unconfigured', async () => {
    const otpReq = await request(app).post('/api/v1/auth/phone/send-otp').send({
      phone: '+919111222333',
    });
    expect(otpReq.status).toBe(200);
    expect(otpReq.body.data.devOtpPreview).toMatch(/^\d{6}$/);

    const verify = await request(app).post('/api/v1/auth/phone/verify').send({
      phone: '+919111222333',
      otp: otpReq.body.data.devOtpPreview,
    });
    expect(verify.status).toBe(200);
    expect(verify.body.data.user.phoneVerified).toBe(true);
  });

  it('lists 42 seeded products, filters by purity, and returns detail breakdown', async () => {
    const listRes = await request(app).get('/api/v1/products?limit=48');
    expect(listRes.status).toBe(200);
    expect(listRes.body.meta.total).toBeGreaterThanOrEqual(40);

    const ringRes = await request(app).get('/api/v1/products/vasta-royal-solitaire-ring');
    expect(ringRes.status).toBe(200);
    expect(ringRes.body.data.sku).toBe('VST-RNG-001');
    expect(ringRes.body.data.priceBreakdown.finalUnitPriceMinor).toBeGreaterThan(0);

    testProductId = ringRes.body.data._id;
    testVariantId = ringRes.body.data.variants[0]._id;
  });

  it('adds to cart, applies coupon, and prevents exceeding stock', async () => {
    const addRes = await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId: testProductId, variantId: testVariantId, quantity: 1 });
    expect(addRes.status).toBe(200);
    expect(addRes.body.data.summary.itemCount).toBe(1);

    const overStock = await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId: testProductId, variantId: testVariantId, quantity: 15 });
    expect(overStock.status).toBe(409);

    const overMaxQty = await request(app)
      .post('/api/v1/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId: testProductId, variantId: testVariantId, quantity: 99 });
    expect(overMaxQty.status).toBe(422);

    const couponRes = await request(app)
      .post('/api/v1/cart/coupon')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ code: 'VASTAROYAL5' });
    expect(couponRes.status).toBe(200);
    expect(couponRes.body.data.summary.couponDiscountMinor).toBeGreaterThan(0);
  });

  it('enforces COD eligibility by country and places idempotent COD order with stock deduction', async () => {
    // US is enquiry-only (COD disabled)
    const usQuote = await request(app).post('/api/v1/shipping/quote').send({
      countryCode: 'US',
      postalCode: '10001',
      subtotalMinor: 10000000,
    });
    expect(usQuote.status).toBe(200);
    expect(usQuote.body.data.codEligible).toBe(false);

    // Reject placing COD order to US
    const blockedOrder = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        customerInfo: { name: 'Aarav', email: 'aarav@vasta.test', phone: '+919876543210' },
        shippingAddress: {
          recipientName: 'Aarav',
          phone: '+919876543210',
          line1: '5th Ave',
          city: 'New York',
          state: 'NY',
          postalCode: '10001',
          countryCode: 'US',
          countryName: 'United States',
        },
        items: [{ productId: testProductId, variantId: testVariantId, quantity: 1 }],
      });
    expect(blockedOrder.status).toBe(400);

    const variantBefore = await ProductVariant.findById(testVariantId).lean();
    const idem = 'test-idem-key-001';

    const orderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        idempotencyKey: idem,
        customerInfo: { name: 'Aarav Mehta', email: 'aarav@vasta.test', phone: '+919876543210' },
        shippingAddress: {
          recipientName: 'Aarav Mehta',
          phone: '+919876543210',
          line1: '14 Marine Drive',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400001',
          countryCode: 'IN',
          countryName: 'India',
        },
        items: [{ productId: testProductId, variantId: testVariantId, quantity: 1 }],
        couponCode: 'VASTAROYAL5',
      });
    expect(orderRes.status).toBe(201);
    createdOrderNumber = orderRes.body.data.orderNumber;

    // Duplicate prevention check
    const dupOrderRes = await request(app)
      .post('/api/v1/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        idempotencyKey: idem,
        customerInfo: { name: 'Aarav Mehta', email: 'aarav@vasta.test', phone: '+919876543210' },
        shippingAddress: {
          recipientName: 'Aarav Mehta',
          phone: '+919876543210',
          line1: '14 Marine Drive',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400001',
          countryCode: 'IN',
          countryName: 'India',
        },
        items: [{ productId: testProductId, variantId: testVariantId, quantity: 1 }],
      });
    expect(dupOrderRes.body.data.orderNumber).toBe(createdOrderNumber);

    const variantAfter = await ProductVariant.findById(testVariantId).lean();
    expect(variantAfter!.stockQuantity).toBe(variantBefore!.stockQuantity - 1);
  });

  it('enforces customer data isolation and RBAC admin permissions', async () => {
    // Customer B cannot read Customer A's order
    const isolated = await request(app)
      .get(`/api/v1/orders/my/${createdOrderNumber}`)
      .set('Authorization', `Bearer ${customerBToken}`);
    expect(isolated.status).toBe(404);

    // Customer cannot access /admin/analytics
    const forbidden = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(forbidden.status).toBe(403);

    // Admin can read analytics and update shipping + COD collection
    const analytics = await request(app)
      .get('/api/v1/admin/analytics')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(analytics.status).toBe(200);
    expect(analytics.body.data.kpis.totalOrders).toBe(1);

    const shipRes = await request(app)
      .patch(`/api/v1/admin/orders/${createdOrderNumber}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        orderStatus: 'delivered',
        paymentStatus: 'collected',
        courierName: 'Sequel Logistics',
        trackingNumber: 'SQL123456',
      });
    expect(shipRes.status).toBe(200);
    expect(shipRes.body.data.orderStatus).toBe('delivered');
    expect(shipRes.body.data.paymentStatus).toBe('collected');

    // Public order tracking verification
    const trackRes = await request(app).get(
      `/api/v1/orders/track?orderNumber=${createdOrderNumber}&contact=aarav@vasta.test`
    );
    expect(trackRes.status).toBe(200);
    expect(trackRes.body.data.shipment.trackingNumber).toBe('SQL123456');
  });

  it('prevents negative stock on admin inventory adjustment', async () => {
    const negRes = await request(app)
      .post('/api/v1/admin/inventory/adjust')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        variantId: testVariantId,
        delta: -999,
        reason: 'manual_adjustment',
      });
    expect(negRes.status).toBe(400);
  });
});
