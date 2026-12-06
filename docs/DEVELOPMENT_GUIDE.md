# Development guide

## Local setup

1. Use Node.js 22 and npm 10 or later.
2. Run `npm ci` for a lockfile-reproducible install.
3. Copy `.env.example` to `.env`; set `VITE_API_BASE_URL` only when connecting to a backend.
4. Run `npm run dev`.

The Vite development server can start without the backend, but API-backed authentication and feature screens require a reachable backend.

## Validation commands

- `npm run lint` — ESLint flat configuration.
- `npm run typecheck` — strict TypeScript project checks.
- `npm run format:check` — Prettier check for application, test, workflow, and maintained frontend documentation files.
- `npm run test` — Vitest + React Testing Library tests.
- `npm run build` — TypeScript checks and optimized Vite production output.
- `npm run e2e` — Playwright browser smoke test, starts Vite on port 4173.
- `npm run e2e:live` — separate live smoke suite; requires explicit target,
  dedicated-test environment, five role accounts, and test-data authorization.
  It is not part of default tests or CI.

Install Playwright's browser once with `npx playwright install chromium` when needed. CI installs Chromium and runs unit tests and browser smoke separately.

Mocked E2E starts its own Vite server on port 4173 with
`VITE_API_BASE_URL=http://127.0.0.1:4173/api/v1`, overriding local and inherited
Vite settings. It does not reuse an existing server. Import `test` and `expect`
from `e2e/fixtures.ts` in every mocked spec: the per-context guard blocks
unmatched API and external requests, reports external requests even when
fulfilled by a page mock, and blocks service workers. Register endpoint mocks
before navigation and use `route.fallback()` rather than `route.continue()` in
page mocks so the guard remains effective. The separate opt-in live suite does
not use these mocked fixtures.

## Conventions

- Keep work feature-scoped and components small. Shared presentation pieces go in `components/ui`; shared layout in `components/layout`.
- Use `apiClient` only; no direct `fetch`/additional Axios clients for backend calls.
- Keep server state in TanStack Query and local UI state in React/component state.
- Use exact role names in contracts and centralized navigation/permission mappings.
- Never infer tenant scope from a route, request parameter, or local user data.
- Do not add fake API fallbacks, seed data, dashboards, analytics or unsupported routes.
- Forms use React Hook Form and Zod for client-side usability checks; backend remains authoritative.
- Never log or persist bearer tokens, credentials, or action tokens. Activation/reset action tokens are accepted only from the documented frontend callback query parameter and are never treated as bearer credentials.
- Do not amend the Phase 0 audit to claim a missing API exists. Update integration-gap documentation only when backend contracts change.

## CI

`.github/workflows/ci.yml` runs `npm ci`, lint, typecheck, format check, unit tests, production build, and Playwright smoke tests on pushes to `main` and pull requests.

Before a production build, set `VITE_API_BASE_URL` to an absolute HTTPS URL.
Invalid production configuration prevents API requests before dispatch.
Activation/reset email callback URLs must be coordinated with backend owners;
hosting/CDN/proxy logs must redact query parameters named `token`.

Live integration tests require `WORKMARK_LIVE_TESTS=true`,
`WORKMARK_LIVE_ENVIRONMENT=dedicated-test`,
`WORKMARK_LIVE_DATA_AUTHORIZATION=I_CONFIRM_DEDICATED_TEST_DATA`, dedicated
frontend/API URLs, and credentials for all five roles. Inject these variables
through an approved secret manager into the Playwright process; they are not
read from `.env` files and must never be stored in Vite `VITE_*` variables.
Use only authorized isolated test data. `.env.live.example` is a sanitized
template and its placeholder `.invalid` target is rejected. Review the
[live test plan](./LIVE_INTEGRATION_TEST_PLAN.md) before execution.

The Phase 8 live suite is currently blocked because no authorized target,
credentials, isolated tenant fixtures, or data authorization are available.
No live requests have been made. See the [report](./LIVE_INTEGRATION_TEST_REPORT.md).

## Repository workflow

This initial working directory had no `.git` metadata. Connect it to the approved frontend repository before committing changes; do not initialize or push to an unverified remote.
