# 0003: Authentication with short-lived access tokens and a rotating refresh cookie

Status: accepted, 2026-10-11 (password reset added 2026-12-02)

## Context

The Firebase version signed users in from the browser, kept the token in `localStorage`, never refreshed
it, and decided who could see what in client code, so the database had to trust whatever the browser
asked for. Authorization has to happen on a server.

## Decision

- **Passwords** are hashed with argon2id (OWASP minimum cost). Wrong-password and unknown-email answers are
  identical, and a role mismatch is reported only after the password is verified.
- **Access tokens** are RS256 JWTs that live 15 minutes. The browser sends them as `Authorization: Bearer`.
  They are kept in memory only. The public key is published at `/.well-known/jwks.json`, so anything that
  needs to check a token can do it without the private key.
- **Refresh tokens** are opaque random strings in an `httpOnly`, `SameSite=Lax` cookie scoped to
  `/api/auth`. The database stores only their SHA-256 hash. Every use rotates the token.
- **Replay detection:** presenting a token that was already replaced (outside a 10 second window for two
  tabs refreshing together) ends all of that user's sessions. Logging out deletes the session at once.
- **Page reload** restores the session by calling `/api/auth/refresh`. A harmless "was signed in" flag in
  `localStorage` (no token) stops signed-out visitors from sending that request on every page load.
- **Authorization** is enforced in the API, per request: a patient reads only themselves, and a doctor
  reads only patients they have a non-cancelled appointment with.
- **One origin:** the browser calls `/api` on its own origin (Vite proxy in development, a reverse proxy
  in production), so there is no CORS and the cookie is a plain same-site cookie.
- **Password reset** is a one-time link sent by email. Only the SHA-256 hash of its token is stored, it
  expires after 30 minutes, and asking again replaces the older link. The request is answered the same way
  whether or not the email has an account. Saving a new password ends every session of that user.
- Login, sign-up and password reset are rate limited per IP.

## Consequences

- A stolen access token works for at most 15 minutes. A stolen refresh cookie is detected the next time the
  real user refreshes, and both lose access.
- `SameSite=Lax` plus bearer headers on every other request means the API is not exposed to CSRF.
- The rate limiter keeps its counters in memory, so it is per process. Running more than one API instance
  needs a shared store such as Redis.
- Expired refresh-token and password-reset rows are not purged yet; a scheduled cleanup should be added.
- Password reset is only as safe as the user's mailbox, which is why links are short-lived and single use.
- Anyone can sign up as a doctor. Verifying doctors is a product decision for later; the access rules
  above already limit what an unverified doctor can see to patients who chose them.
- Passwords from the Firebase version cannot be moved: Firebase's hashes are not verifiable here. Existing
  users have to sign up again.
