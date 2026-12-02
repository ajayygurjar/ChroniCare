# ChroniCare

A healthcare portal for patients and doctors. Patients book appointments and keep their medical history;
doctors manage their appointment requests, look at their patients' records and write prescriptions.

It is a React single-page app backed by a Node.js + TypeScript API and PostgreSQL. All access rules are
enforced by the API, and the database itself guards the rules that must never break.

![Patient dashboard](docs/screenshots/patient-dashboard.png)

## Features

**Patients**
- Sign up and log in; the session survives page reloads without keeping a token in `localStorage`
- Pick a doctor and request an appointment; see upcoming visits on a calendar and in a list
- Cancel a visit up until it starts, which frees the time for other patients
- Add entries to their medical history and see the prescriptions doctors wrote on them; correct or delete
  an entry until a doctor has prescribed on it
- Dashboard with the next appointment, appointment stats and the latest prescriptions

**Doctors**
- Confirm, decline or complete appointment requests
- See their own patients (anyone with a non-cancelled appointment with them) and search the list
- Open a patient's profile and history, and write a prescription on a record

**Everyone**
- Keep their details up to date on a profile page
- Reset a forgotten password with a one-time link sent by email

Works on phones too: the sidebar becomes a bottom tab bar.

## Screenshots

| Appointments (patient) | Doctor dashboard |
|---|---|
| ![Appointments page with calendar and list](docs/screenshots/appointments.png) | ![Doctor dashboard with appointment requests](docs/screenshots/doctor-dashboard.png) |
| **A patient's records, seen by their doctor** | **On a phone** |
| ![Patient profile and medical history in the doctor view](docs/screenshots/doctor-patient.png) | <img src="docs/screenshots/mobile-dashboard.png" alt="Patient dashboard on a phone" width="260"> |

The pictures use the demo data from `npm run db:seed`.

## Tech stack

| Part | Stack |
|---|---|
| [`apps/web`](apps/web) | React 19, Vite 7, Redux Toolkit, React Router 7, React Bootstrap, Axios |
| [`services/core-api`](services/core-api) | Node.js 22, TypeScript, Express 5, Prisma 7, Zod, Pino, jose, argon2 |
| Tests | Vitest + Supertest against a real PostgreSQL for the API; Playwright in a real browser for the whole app ([`e2e`](e2e)) |
| [`infra`](infra) | PostgreSQL 17 in Docker Compose |
| CI | GitHub Actions: lint, typecheck, tests and a Docker build for the API; lint and build for the web app; the browser tests |

## How it fits together

```
Browser ──/api──▶ Vite dev server (proxy) ──▶ core-api :4000 ──▶ PostgreSQL :5433
          (same origin, so no CORS and the refresh cookie stays same-site)
```

More detail, including the data model and the auth flow, in [docs/architecture.md](docs/architecture.md).

Some things worth a look:

- **Authentication** ([ADR 0003](docs/adr/0003-authentication.md)): argon2id password hashes, 15-minute
  RS256 access tokens kept in memory, a rotating `httpOnly` refresh cookie with replay detection, and
  password reset links that work once, expire in 30 minutes and end every session.
- **Authorization on the server:** a patient can read only their own data; a doctor can read only the
  patients who booked them. The rules are covered by integration tests.
- **The database enforces the rules that matter** ([ADR 0002](docs/adr/0002-postgresql.md)): a partial
  unique index makes double booking impossible, and `citext` makes emails case-insensitive.
- **Tests run against a real PostgreSQL**, in a separate test database, locally and in CI.
- **Browser tests walk through what people actually do**: sign up, reset a password from the email (caught
  by a fake mail server), book and cancel a visit, correct a record, confirm a request, prescribe.

## Run it locally

You need Node.js 22.18 or newer and Docker.

```bash
# 1. Database (PostgreSQL 17 on localhost:5433)
docker compose -f infra/docker-compose.yml up -d

# 2. API (http://localhost:4000)
cd services/core-api
cp .env.example .env
npm install
npm run db:generate      # generates the Prisma client
npm run db:deploy        # applies the migrations
npm run db:seed          # optional: demo accounts and sample data
npm run dev

# 3. Web app, in a second terminal (http://localhost:5173)
cd apps/web
npm install
npm run dev              # forwards /api to the API on port 4000
```

Demo accounts (after `npm run db:seed`), password `Demo-password-1` for all of them:

| Role | Email |
|---|---|
| Patient | `demo.patient@example.com` |
| Doctor | `demo.doctor@example.com` |

`vikram.joshi@example.com` (patient) and `meera.iyer@example.com` (doctor) exist too.

No mail server is needed locally: without `SMTP_URL`, the API prints password reset emails to its log, so
the reset link can be opened from there.

Run the API tests with `npm test` in `services/core-api`. They use their own database (`core_db_test`) and
never touch the development data. The browser tests have their own setup, described in
[e2e/README.md](e2e/README.md). Stop the database with `docker compose -f infra/docker-compose.yml down`
(add `-v` to delete its data).

## Repository layout

```
apps/web/            React frontend (its README covers structure and scripts)
services/core-api/   API: routes, Prisma schema and migrations, tests, Dockerfile
e2e/                 Playwright browser tests for the whole app
infra/               docker-compose.yml for PostgreSQL, and its first-start init script
docs/                architecture notes and decision records (adr/)
.github/workflows/   CI for the API, the web app and the browser tests
```

## Configuration and secrets

Each part has a committed `.env.example`; the real `.env` next to it is git-ignored. The defaults work for
local development, so only `services/core-api/.env` has to exist.

| Value | Where it lives |
|---|---|
| API settings: database URL, port, log level, token and cookie settings, mail server | `services/core-api/.env` |
| JWT signing key (`JWT_PRIVATE_KEY`, required in production; `npm run keys:generate` makes one) | host environment or a secret manager |
| Where the web dev server forwards `/api` (optional) | `apps/web/.env` |
| Local Postgres passwords (optional overrides) | `infra/.env` |

Anything prefixed `VITE_` is compiled into the browser bundle, so the web app holds no secrets at all.

## History

ChroniCare started in 2025 as a React app talking straight to Firebase, with its access rules in the
browser. In 2026 it got a new UI and its own API and database. The Firebase version is kept as the tag
[`v1-firebase`](../../tree/v1-firebase).
