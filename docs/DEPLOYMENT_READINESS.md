# Deployment readiness

## Frontend release checks

Before deploying, run the same checks as CI:

```powershell
npm ci
npm run lint
npm run typecheck
npm run format:check
npm run test
npm run e2e
npm run build
npm audit
npm audit --omit=dev
```

The deployment workflow requires these non-secret GitHub Actions repository
variables (or environment variables if the job is associated with that
environment):

- `VITE_API_BASE_URL`: `https://api.workmark.in/api/v1`, with no trailing slash.
- `EXPECTED_API_ORIGIN`: `https://api.workmark.in`, with no path.

Both are public routing configuration, not secrets. Set them independently
after verifying the intended target. The build fails if either is missing,
invalid, non-HTTPS, mismatched, or the API path is not exactly `/api/v1`.
Vite embeds the API URL in the public frontend bundle; never put credentials
or other secrets in `VITE_` variables. Keep the existing Azure deployment
token in GitHub Secrets. The deployment workflow calls the complete CI suite
before upload, including mocked browser tests; it does not run live tests.
Draft pull requests run the checks without deploying a preview; marking a pull
request ready for review enables the existing Azure preview deployment.

The build adds the configured API origin to the CSP in the generated
`dist/staticwebapp.config.json`, retaining the source configuration's SPA
fallback and headers. Inline style attributes are allowed for dynamically
positioned UI components; inline scripts are not. Verify the actual Azure
response headers, CORS, authentication routes, and UI in an authorized staging
environment before promoting. Do not edit the generated file after building.
For local production builds, supply both variables externally. A rollback is
to redeploy the previous verified Azure Static Web Apps artifact and restore
its matching public configuration; do not remove the existing security headers
or enable password reset as a workaround.

## Hosting and security controls

- Configure the HTTP `Referrer-Policy: no-referrer` response header.
- Send `Cache-Control: no-store` for sensitive activation/reset callback
  responses.
- Redact activation/reset `token` query values in hosting, CDN, proxy,
  analytics, and error logs. The frontend replaces the parameter after the
  first document request; it cannot protect logs that record the initial URL.
- Do not load third-party tracking or analytics on authentication callback
  pages.
- Configure backend CORS for explicit frontend origins.
- Serve the app and API over HTTPS.
- Do not publish source maps or secrets through the Vite build.
- Coordinate the activation/reset callback URL format with backend owners.
- Keep password-reset confirmation unavailable outside development until the
  backend request-binding acceptance criteria are met.

## Verification status

Local lint, typecheck, format, unit, browser, and production build checks
passed. Both `npm audit` and `npm audit --omit=dev` reported zero
vulnerabilities, and no production source maps were found. Exact results are
in [the hardening audit](./FRONTEND_HARDENING_AUDIT.md). No production
deployment, live backend, hosting headers, CORS configuration, or log
redaction pipeline has been verified by this repository-only work.

## Phase 8 live integration status

The separate live smoke suite is prepared but has not been run. No authorized
frontend/API target, role credentials, isolated tenants, or test-data
authorization were supplied; no live requests were made. A live sign-off
cannot be inferred from the existing mocked E2E suite or local build gates.

Before release, complete the applicable checks in the
[release acceptance matrix](./RELEASE_ACCEPTANCE_MATRIX.md), including
tenant/direct-report authorization and deployment controls. Keep the
password-reset confirmation gate closed until the backend criteria in the
[security handoff](./BACKEND_SECURITY_HANDOFF.md) are met.
