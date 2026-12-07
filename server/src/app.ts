import express from 'express';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { allowedOrigins } from './config/env.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { csrfOriginCheck, generalApiLimiter, sanitizeInputs } from './middleware/security.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import cartWishlistRoutes from './routes/cartWishlistRoutes.js';
import catalogueRoutes from './routes/catalogueRoutes.js';
import commercePublicRoutes from './routes/commercePublicRoutes.js';
import healthRoutes, { openApiSpec, seoRouter } from './routes/healthRoutes.js';
import orderRoutes from './routes/orderRoutes.js';
import userRoutes from './routes/userRoutes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Origin not allowed by CORS policy'));
        }
      },
      credentials: true,
    })
  );

  app.use(compression());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(cookieParser());
  app.use(sanitizeInputs);
  app.use(csrfOriginCheck);
  app.use('/api', generalApiLimiter);

  // SEO endpoints
  app.use('/', seoRouter);

  // OpenAPI / Swagger docs
  app.get('/api/v1/openapi.json', (_req, res) => res.json(openApiSpec));
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  // Modular REST APIs under /api/v1
  app.use('/api/v1', healthRoutes);
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/users', userRoutes);
  app.use('/api/v1', catalogueRoutes);
  app.use('/api/v1', cartWishlistRoutes);
  app.use('/api/v1/orders', orderRoutes);
  app.use('/api/v1', commercePublicRoutes);
  app.use('/api/v1/admin', adminRoutes);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
