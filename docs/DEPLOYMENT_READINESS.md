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

- `VITE_API_BASE_URL`: the verified API HTTPS origin followed by `/api/v1`,
  with no trailing slash.
- `EXPECTED_API_ORIGIN`: the matching HTTPS API origin, with no path.
- `VITE_PASSWORD_RESET_ENABLED`: optional; omit or set `false` to keep
  confirmation disabled. Set to `true` only after all backend and deployment
  prerequisites below are independently verified and release-approved.

These are public build-time routing/feature configuration, not secrets. Set
the API values independently after verifying the intended target. The build
fails if either API variable is missing, invalid, non-HTTPS, mismatched, or
the API path is not exactly `/api/v1`. The configured API origin is used to
generate CSP; production URLs are not stored in application source.
Vite embeds the API URL in the public frontend bundle; never put credentials
or other secrets in `VITE_` variables. Keep the existing Azure deployment
token in GitHub Secrets. The deployment workflow calls the complete CI suite
before upload, including mocked browser tests; it does not run live tests.
Pull requests run validation and browser tests only, without Azure preview
deployments that could issue authentication requests to the production API.
Only a validated push to `main` can deploy.

The build adds the configured API origin to the CSP in the generated
`dist/staticwebapp.config.json`, retaining the source configuration's SPA
fallback and headers. Inline style attributes are allowed for dynamically
positioned UI components; inline scripts are not. Verify the actual Azure
response headers, CORS, authentication routes, and UI in an authorized staging
environment before promoting. Do not edit the generated file after building.
Azure Static Web Apps routing and response headers remain in
`public/staticwebapp.config.json`; the GitHub deployment job injects the public
Vite variables at build time, so no client-side Azure runtime configuration or
secret values are required.
For local production builds, supply both API variables externally. The reset
flag is public and build-time; changing it requires a new build and redeploy.
Do not set it to `true` for an unapproved preview or merely because the backend
PR merged. A rollback is to redeploy the previous verified Azure Static Web
Apps artifact and restore its matching public configuration; do not remove
existing security headers or enable password reset as a workaround.

## Hosting and security controls

- Configure the HTTP `Referrer-Policy: no-referrer` response header.
- Send `Cache-Control: no-store` for sensitive activation/reset callback
  responses.
- Do not load third-party tracking or analytics on authentication callback
  pages.
- Configure backend CORS for explicit frontend origins.
- Serve the app and API over HTTPS.
- Do not publish source maps or secrets through the Vite build.
- Redact the initial token-bearing callback request URL from Azure, CDN, proxy,
  analytics, and error logs; URL cleanup only protects subsequent browser use.
- Coordinate the activation/reset callback URL format with backend owners.
- Keep `VITE_PASSWORD_RESET_ENABLED` unset or `false` until the backend and
  deployment prerequisites below are met.

## Password-reset enablement prerequisites

The backend contract reviewed at commit
`6d43d867ef4934178e684fee5f9f80c40448cc2d` defines the generic asynchronous
request `202`, public confirmation `200`, the `{token,newPassword}` DTO,
4 KiB body limits, and the documented `400`, `413`, `429`, `503`, and `500`
responses. The backend PR being merged is not evidence that this revision is
deployed or ready to receive real traffic.

Before setting `VITE_PASSWORD_RESET_ENABLED=true`, backend/release owners must
confirm:

1. The compatible backend image and migrations are deployed and ready; only
   compatible reset workers are running, with no mixed legacy workers.
2. The documented queue-drain, migration, reset-token revocation (if required),
   backup/restore, and rollback steps in the backend security acceptance report
   are completed and recorded.
3. Async intake is enabled only on the compatible backend, queue capacity and
   worker health are monitored, the encrypted delivery/outbox configuration
   is valid, and production SMTP delivery is verified with an authorized
   mailbox.
4. Authorized staging and production-like checks verify generic responses,
   rate limits, expiry, replay/revocation, JWT invalidation, tenant isolation,
   CORS, HTTPS, and token redaction without sending automated email to real
   production users.
5. Security and release owners approve the exact deployed backend revision and
   explicitly authorize a new frontend build with the gate enabled.

Until then the reset-request form remains available and confirmation remains
unavailable. The backend may return `503` while async intake is disabled or
the queue is full. Do not use the frontend flag to compensate for an
unavailable or incompatible backend.

## Verification status

Repository validation for the reporting integration includes frontend
typecheck, ESLint, focused reporting/navigation tests, the full frontend unit
suite, and a production build with valid production configuration. The backend
regression suite and dependency scan also pass; the dependency scan reports no
known vulnerabilities but does not include Sonatype OSS Index because
credentials were not configured. Repository-wide Prettier check remains
non-clean because of existing formatting discrepancies outside this feature;
the reporting files were formatted independently.

No production deployment, live backend, hosting headers, CORS configuration,
Azure/PostgreSQL capacity, concurrent export behavior, heap/RSS/GC evidence,
or log redaction pipeline is verified by repository-only tests.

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
