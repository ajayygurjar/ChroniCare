import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import { DATABASE_URL } from './support/env.js';

const apiDir = fileURLToPath(new URL('../services/core-api', import.meta.url));

// Before the run: bring the database schema up to date, empty it, and load the demo data, so every
// run starts from the same state.
export default async function globalSetup() {
  const name = new URL(DATABASE_URL).pathname.slice(1);
  if (!name.endsWith('_test') && !process.env.CI) {
    throw new Error(`Refusing to empty "${name}": the end-to-end tests only run against a *_test database.`);
  }

  const env = { ...process.env, NODE_ENV: 'development', DATABASE_URL };
  execSync('npx prisma migrate deploy', { cwd: apiDir, env, stdio: 'pipe' });

  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();
  try {
    const { rows } = await client.query(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
    );
    const tables = rows.map((row) => `"${row.tablename}"`).join(', ');
    await client.query(`TRUNCATE TABLE ${tables} RESTART IDENTITY CASCADE`);
  } finally {
    await client.end();
  }

  execSync('npm run db:seed', { cwd: apiDir, env, stdio: 'pipe' });
}
