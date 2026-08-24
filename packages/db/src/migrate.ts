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

if (process.env.DATABASE_URL) {
  await runMigrations(process.env.DATABASE_URL);
}
