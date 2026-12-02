# 0001: One repository for the web app, the API and their infrastructure

Status: accepted, 2026-10-10

## Context

ChroniCare is moving from a React app that talked straight to Firebase to a React app plus its own API and
database. The frontend and the API change together (a new field usually touches both), and one developer
maintains all of it.

## Decision

Keep everything in one repository: `apps/` for frontends, `services/` for backends, `infra/` for local
infrastructure, `docs/` for documentation.

Each part keeps its own native tooling and its own `package.json`. There is no monorepo build tool.
CI has one workflow per deployable (`core-api.yml`, `web.yml`), triggered only by the paths it depends on.

## Consequences

- A change that spans the frontend and the API is one pull request, and a reviewer sees everything from
  one link.
- Running locally is three steps: the database through Docker Compose, then the API and the web app with
  `npm run dev`.
- Path-filtered workflows must not be marked as *required* status checks: a pull request that does not touch
  the path never starts the workflow, and the check stays pending forever. If required checks are needed
  later, use a single workflow with path filtering inside it.
