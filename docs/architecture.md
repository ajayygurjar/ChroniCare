# Architecture

ChroniCare has two parts: a React single-page app (`apps/web`) and an API (`services/core-api`) that owns
all the data in PostgreSQL. The browser never talks to the database, and the web app holds no secrets.

```
Browser (apps/web)
   |  /api/*  on the page's own origin
   v
Vite dev server (development) or a reverse proxy (production)
   |
   v
core-api   Node.js + TypeScript + Express 5 + Prisma 7
   |        auth, access rules, appointments, medical history, prescriptions
   v
PostgreSQL 17
```

Because the browser calls `/api` on its own origin, there is no CORS setup and the refresh cookie is a plain
same-site cookie.

## Web app

- **State:** Redux Toolkit slices for the session, appointments and the doctor's patient list.
- **API client:** one Axios instance (`src/utils/axiosInstance.jsx`). It adds the access token to every
  request. On a `401` it refreshes the session once and replays the request; parallel requests that fail
  together share one refresh.
- **Routing:** React Router 7. Signed-in pages sit behind a guard, and patient-only and doctor-only pages
  check the role.

## API

Each feature is a module under `src/modules/` (auth, doctors, patients, history, appointments) with its own
Express router. Request bodies and parameters are validated with Zod, and responses go through small DTO
functions so database rows never leak to the client as they are.

### Who may see what

Checked by the API on every request:

- A **patient** reads and writes only their own profile, appointments and medical history. They can
  correct or delete a record until a doctor prescribes on it; from then on it stays as it is.
- A **doctor** sees only their own appointments, and only the patients who have a non-cancelled
  appointment with them. They can prescribe only on those patients' records.
- Anyone else gets `403`.

Appointments move `pending → confirmed → completed`, and a pending or confirmed one can be cancelled.
Only the appointment's doctor can confirm or complete it. The doctor can cancel (decline) it at any time,
the patient only until it starts.

### Authentication

Passwords are hashed with argon2id. Login returns a 15-minute RS256 access token, which the web app keeps
in memory, plus a refresh token in an `httpOnly` cookie. Every refresh rotates the cookie, and reusing an
old one ends all of that user's sessions. Full reasoning in
[adr/0003-authentication.md](adr/0003-authentication.md).

A forgotten password is reset through an emailed link. The API stores only a SHA-256 hash of the link's
token; the link works once, expires after 30 minutes, and asking again replaces the older link. The answer
to "send me a link" is the same whether or not the email has an account. Saving the new password ends all
of the user's sessions. Emails go out over SMTP (`SMTP_URL`); in development without a mail server they are
printed to the API log instead.

### Conventions

- **One error shape:** `{ "error": { "code", "message", "requestId" } }`; validation errors add `details`.
- **Request ids:** every response carries `X-Request-Id`, and every log line includes it.
- **No health data in logs:** structured JSON logs (Pino) with ids, never request bodies or drug names.
- **Health checks:** `GET /health` (process is up) and `GET /ready` (database answers), outside `/api`.

## Data model

| Table | Holds |
|---|---|
| `users` | Email (`citext`, unique), argon2id hash, role (`patient` or `doctor`) |
| `patient_profiles`, `doctor_profiles` | Names and contact details; specialization and experience for doctors |
| `appointments` | Patient, doctor, time, reason, status |
| `medical_history` | A patient's records: diagnosis, notes, date |
| `prescriptions`, `prescription_items` | A doctor's prescription on one record, and its medicines |
| `refresh_tokens` | SHA-256 hashes of login sessions, never the tokens themselves |
| `password_reset_tokens` | SHA-256 hashes of password reset links, with their expiry |

The database enforces the rules that must hold no matter what code runs against it: a partial unique index
prevents double booking, foreign keys stop a patient with records from being deleted, and a record has at
most one prescription. See [adr/0002-postgresql.md](adr/0002-postgresql.md).

Migrations are versioned SQL in `services/core-api/prisma/migrations`, applied with `prisma migrate deploy`.

## Known gaps

- Not deployed yet. The intended setup is one reverse proxy serving the built web app and forwarding
  `/api` to core-api, with migrations run as a separate step before the API starts.
- Anyone can sign up as a doctor (doctors are not verified).
- Expired refresh-token and password-reset rows are not cleaned up yet.
- The login rate limiter keeps its counts in memory, which is fine for a single API instance.

Decisions are recorded in [adr/](adr/).
