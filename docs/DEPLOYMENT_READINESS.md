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

The production build must receive a valid absolute HTTPS
`VITE_API_BASE_URL`. Invalid or missing production configuration causes API
requests to fail closed before network dispatch; the value is public routing
configuration, not a secret.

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
