// Where the end-to-end run lives. Ports differ from the usual dev ones (4000, 5173), so the tests can
// run while you are developing.
export const API_PORT = 4100;
export const WEB_URL = 'http://localhost:5174';
export const MAIL_PORT = 2525;

// The database the run empties and re-seeds. Locally that is the API's test database (core_db_test),
// never the development one. CI passes its own throwaway database.
export const DATABASE_URL =
  process.env.E2E_DATABASE_URL ?? 'postgresql://core_api:core_dev_only@localhost:5433/core_db_test';

// Every seeded account uses this password (services/core-api/prisma/seed.ts).
export const DEMO_PASSWORD = 'Demo-password-1';
