# e2e

Browser tests that use the real web app, API and PostgreSQL the way a person would: log in, reset a
password through the link in the email, book and cancel a visit, correct a medical record, confirm a
request and write a prescription.

## Run

You need the database from [../infra](../infra) running, and `npm install` done in
`services/core-api` (plus `npm run db:generate`) and `apps/web`.

```bash
cd e2e
npm install
npx playwright install chromium
npm test                 # or: npm run test:headed, to watch the browser
```

The run starts its own API (port 4100), web app (port 5174) and a fake mail server (port 2525), so it can
run next to your dev servers. Before the tests it empties and re-seeds the test database `core_db_test`;
it refuses to touch a database whose name does not end in `_test`. Set `E2E_DATABASE_URL` to use another
one.

A failed test keeps a screenshot and a trace in `test-results/`. Open the trace with
`npx playwright show-trace <path to trace.zip>`.

## Layout

```
playwright.config.js   starts the API and the web app, points them at the test database
global-setup.js        migrates, empties and seeds the database before the run
support/               login helper, ports and URLs, the fake mail server
tests/                 auth, patient and doctor journeys
```
