import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env, isVercel } from './config/env.js';
import { ensureDefaultRoles } from './services/authService.js';
import { logger } from './utils/logger.js';

const app = createApp();

async function startLocalServer() {
  await connectDatabase();
  await ensureDefaultRoles();

  if (env.USE_IN_MEMORY_DB === 'true') {
    const { runDatabaseSeed } = await import('./seeds/seedData.js');
    await runDatabaseSeed();
  }

  const server = app.listen(env.PORT, () => {
    logger.info(`VASTA API server running on http://localhost:${env.PORT}/api/v1`);
    logger.info(`OpenAPI docs available at http://localhost:${env.PORT}/api/docs`);
  });

  const shutdown = async () => {
    logger.info('Shutting down VASTA API server...');
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

// Export default Express app for Vercel Serverless / Fluid Compute runtime
export default app;

// Only start HTTP listener when running outside Vercel serverless & test runners
if (!isVercel && env.NODE_ENV !== 'test') {
  startLocalServer().catch((err) => {
    logger.error('Failed to start VASTA API server', {
      error: err instanceof Error ? err.message : String(err),
    });
    process.exit(1);
  });
}
