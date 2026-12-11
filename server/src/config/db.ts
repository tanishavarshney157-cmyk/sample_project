import mongoose from 'mongoose';
import { env, isProduction, isVercel } from './env.js';
import { logger } from '../utils/logger.js';

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var __vastaMongooseCache: MongooseCache | undefined;
}

const cached: MongooseCache = globalThis.__vastaMongooseCache ?? {
  conn: null,
  promise: null,
};
globalThis.__vastaMongooseCache = cached;

let memoryServer: { stop: () => Promise<unknown>; getUri: () => string } | null = null;

export async function connectDatabase(): Promise<typeof mongoose> {
  if (mongoose.connection.readyState === 1) {
    cached.conn = mongoose;
    return mongoose;
  }

  if (!cached.promise) {
    mongoose.set('strictQuery', true);

    cached.promise = (async () => {
      let uri = env.MONGODB_URI;

      if (env.USE_IN_MEMORY_DB === 'true' && !isProduction && !isVercel) {
        const { MongoMemoryServer } = await import('mongodb-memory-server');
        const created = await MongoMemoryServer.create();
        memoryServer = created;
        uri = created.getUri();
        logger.warn('Running with ephemeral in-memory MongoDB (development/test mode only).');
      }

      const conn = await mongoose.connect(uri, {
        maxPoolSize: isVercel ? 10 : 20,
        serverSelectionTimeoutMS: 8000,
      });

      logger.info(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
      return conn;
    })();
  }

  try {
    cached.conn = await cached.promise;
  } catch (err) {
    cached.promise = null;
    throw err;
  }

  return cached.conn;
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  cached.conn = null;
  cached.promise = null;
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

export function isDatabaseConnected(): boolean {
  return mongoose.connection.readyState === 1;
}
