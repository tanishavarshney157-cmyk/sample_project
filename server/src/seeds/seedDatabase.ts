import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { runDatabaseSeed } from './seedData.js';

async function main() {
  await connectDatabase();
  await runDatabaseSeed();
  await disconnectDatabase();
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
