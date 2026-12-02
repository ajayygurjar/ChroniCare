# web

The ChroniCare frontend: React 19, Vite 7, Redux Toolkit, React Router 7 and React Bootstrap. It talks only
to the API in [`services/core-api`](../../services/core-api). For what the app does and how to run the
whole thing, see the [root README](../../README.md).

## Run it

Start the database and the API first (see the root README), then:

```bash
npm install
npm run dev        # http://localhost:5173, forwards /api to the API on port 4000
```

| Script | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally (also forwards `/api`) |
| `npm run lint` | ESLint |

No `.env` is needed for local development. [`.env.example`](.env.example) lists the two optional settings:
where the dev server forwards `/api` (`API_PROXY_TARGET`), and the API base URL the browser uses
(`VITE_API_BASE_URL`, default `/api`).

## How it talks to the API

- The browser calls `/api` on its own origin. In development Vite forwards it to the API
  ([`vite.config.js`](vite.config.js)); in production a reverse proxy does the same job. So there is no
  CORS, and the refresh cookie is an ordinary same-site cookie.
- [`src/utils/axiosInstance.jsx`](src/utils/axiosInstance.jsx) is the only HTTP client. It attaches the
  access token, and on a `401` it refreshes the session once and replays the request.
- The access token lives only in Redux (memory). On page load the app restores the session through
  `POST /api/auth/refresh`, which uses the `httpOnly` refresh cookie.

## Structure

```
src/
  App.jsx              routes; signed-in, patient-only and doctor-only pages sit behind RequireAuth
  main.jsx             entry point: Redux provider, Bootstrap and the theme
  Pages/               Dashboard (picks the patient or doctor dashboard) and Contact
  components/
    Appointments/      appointment page, calendar, list and the booking modal
    Auth/              login, sign-up, forgot and reset password
    Common/            shared cards, avatar, status chip, empty state, spinner, route guard
    Doctor/            doctor dashboard, patient list, single patient view and prescription modal
    Home/              public landing page
    Layout/            header, sidebar and the mobile tab bar
    Patient/           patient dashboard, medical history and the add-record modal
  hooks/               useProfile, usePatientHistory, useAppointmentsStats, useFormValidation
  store/               Redux slices: auth (session), appointments, doctor (patient list)
  styles/theme.css     design tokens and component styles on top of Bootstrap
  utils/               API client and date/name formatting
```
