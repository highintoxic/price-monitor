import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { createDb } from './client.js';

export async function runMigrations(databaseUrl: string): Promise<void> {
  const { db, client } = createDb(databaseUrl);
  try {
    await migrate(db, { migrationsFolder: new URL('../drizzle', import.meta.url).pathname });
  } finally {
    await client.end();
  }
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');
  await runMigrations(process.env.DATABASE_URL);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => { console.error(error); process.exitCode = 1; });
}
