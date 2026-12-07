import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  MONGODB_URI: z.string().default('mongodb://127.0.0.1:27017/vasta_jewellery'),
  USE_IN_MEMORY_DB: z.enum(['true', 'false']).default('false'),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default('vasta_dev_access_secret_change_in_production_2026'),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default('vasta_dev_refresh_secret_change_in_production_2026'),
  ACCESS_TOKEN_TTL: z.string().default('15m'),
  REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().positive().default(7),
  CLIENT_URL: z.string().default('http://localhost:5173'),
  SERVER_URL: z.string().default('http://localhost:5000'),
  CORS_ALLOWED_ORIGINS: z
    .string()
    .default('http://localhost:5173,http://127.0.0.1:5173'),
  GOOGLE_CLIENT_ID: z.string().optional().default(''),
  GOOGLE_CLIENT_SECRET: z.string().optional().default(''),
  FIREBASE_PROJECT_ID: z.string().optional().default(''),
  FIREBASE_CLIENT_EMAIL: z.string().optional().default(''),
  FIREBASE_PRIVATE_KEY: z.string().optional().default(''),
  CLOUDINARY_CLOUD_NAME: z.string().optional().default(''),
  CLOUDINARY_API_KEY: z.string().optional().default(''),
  CLOUDINARY_API_SECRET: z.string().optional().default(''),
  EMAIL_PROVIDER: z.enum(['dev', 'resend']).default('dev'),
  EMAIL_PROVIDER_API_KEY: z.string().optional().default(''),
  EMAIL_FROM: z.string().default('VASTA Concierge <concierge@vasta-demo.example>'),
  DEFAULT_CURRENCY: z.enum(['INR', 'USD', 'GBP', 'EUR', 'AED']).default('INR'),
  DEV_AUTH_MODE: z.enum(['true', 'false']).default('true'),
  HIGH_VALUE_ORDER_THRESHOLD_INR: z.coerce.number().positive().default(200000),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

if (parsed.data.NODE_ENV === 'production') {
  if (
    parsed.data.JWT_ACCESS_SECRET.includes('dev_') ||
    parsed.data.JWT_REFRESH_SECRET.includes('dev_')
  ) {
    throw new Error('Production environment must configure strong JWT secrets.');
  }
  if (parsed.data.DEV_AUTH_MODE === 'true') {
    throw new Error('DEV_AUTH_MODE must be false in production.');
  }
}

export const env = parsed.data;

export const isProduction = env.NODE_ENV === 'production';
export const isDevAuthEnabled = env.DEV_AUTH_MODE === 'true' && !isProduction;
export const allowedOrigins = env.CORS_ALLOWED_ORIGINS.split(',')
  .map((o) => o.trim())
  .filter(Boolean);
