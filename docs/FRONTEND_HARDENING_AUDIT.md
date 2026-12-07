# WorkMark frontend hardening audit

> Historical pre-implementation findings below describe the code and evidence
> available at audit time. For the current password-reset contract and release
> gate, see [the backend security handoff](./BACKEND_SECURITY_HANDOFF.md).

## Scope and evidence

This pre-implementation audit covers the Phase 0–6 frontend, package manifest
and lockfile, CI configuration, routes, authentication/API/query foundations,
shared layout, responsive styles, and existing tests. The six backend audit
documents (`BACKEND_API_INVENTORY.md`, `AUTHENTICATION_FLOW.md`,
`RBAC_PERMISSION_MATRIX.md`, `TENANT_SECURITY_MODEL.md`,
`BUSINESS_WORKFLOWS.md`, and `FRONTEND_INTEGRATION_GAPS.md`), plus the Phase
1–6 implementation and feature audits, were reviewed as contract sources.
Backend source and deployment settings are outside this repository and were
not changed or independently re-audited for this phase.

Findings distinguish confirmed frontend behavior from deployment-dependent
exposure. Frontend authorization remains a UX control; backend authorization
and tenant isolation are authoritative.

## Findings and remediation plan

| ID     | Severity  | Evidence and impact                                                                                                                                                                                                                                                                       | Confidence | Planned action                                                                                                                                                                                                            |
| ------ | --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| WFH-01 | 🟡 MEDIUM | `src/features/auth/AccountTokenPages.tsx` reads activation/reset action tokens from `?token=` (pre-change lines 26 and 152) but leaves them in the visible URL. Browser history and deployment access/referrer logs may retain the value. No specific hosting/referrer leak was verified. |       7/10 | Capture each token only in transient component state, replace the current URL without the `token` parameter before paint, and add a restrictive referrer policy. Keep deployment log redaction as a residual requirement. |
| WFH-02 | 🟡 MEDIUM | `src/app/router.tsx` statically imports all feature pages. The pre-change production entry chunk is 620.52 kB raw / 184.44 kB gzip and triggers Vite's 500 kB advisory; initial static JS totals 861.48 kB raw / 265.88 kB gzip when its vendor chunks are included.                      |      10/10 | Split route pages and role dashboards with lazy imports, show an accessible loading fallback, and verify measured production chunk output.                                                                                |
| WFH-03 | 🟡 MEDIUM | `src/config/environment.ts` accepts an empty or arbitrary `VITE_API_BASE_URL`; an empty Axios `baseURL` makes requests relative to the frontend origin, and an insecure production URL is not rejected. No production misrouting was observed in this local checkout.                     |       9/10 | Validate API configuration and reject invalid production requests before network dispatch; require HTTPS for production API origins while retaining local development behavior.                                           |
| WFH-04 | ⚪ LOW    | At 390 px and 768 px, the off-canvas sidebar is visually translated away but remains `visibility: visible`; a focused check confirmed its first navigation link can still receive keyboard focus while closed.                                                                            |       9/10 | Hide the closed mobile sidebar from keyboard and accessibility navigation, add Escape-to-close behavior, and retest shell navigation.                                                                                     |
| WFH-05 | ⚪ LOW    | The application shell has a main landmark but no skip-to-main-content link.                                                                                                                                                                                                               |      10/10 | Add a visible-on-focus skip link and make the main landmark focusable as its destination.                                                                                                                                 |
| WFH-06 | 🟡 MEDIUM | At audit time, the backend password-reset confirmation request-validation gap was independently unverified: the backend audit recorded `@Valid`, but no controller/API binding regression test. The frontend gated confirmation to development builds.                                    |      10/10 | Preserve a fail-closed production gate until the deployed backend and its operational readiness are verified; do not treat frontend validation as remediation.                                                            |

No confirmed exploitable vulnerability was identified by the read-only
security review. The URL-token concern is a deployment-dependent exposure
risk, not evidence that a specific deployment currently logs or forwards
tokens.

## Baseline measurements

Environment: Node.js 22.17.0, npm 10.9.2. `npm ci` completed successfully.

| Check                  | Pre-change result                                                                                                                                                                                              |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`         | Passed                                                                                                                                                                                                         |
| `npm run typecheck`    | Passed                                                                                                                                                                                                         |
| `npm run format:check` | Passed                                                                                                                                                                                                         |
| `npm run test`         | Passed — 22 files, 102 tests                                                                                                                                                                                   |
| `npm run e2e`          | Passed — 7 tests when run without competing build/test jobs. The first parallel baseline attempt had four 30-second navigation timeouts under resource contention; an immediate standalone rerun passed all 7. |
| `npm run build`        | Passed. Existing Zod annotation warnings and the 500 kB chunk advisory were emitted.                                                                                                                           |
| `npm audit`            | Passed — 0 vulnerabilities                                                                                                                                                                                     |
| `npm audit --omit=dev` | Passed — 0 vulnerabilities                                                                                                                                                                                     |
| Production source maps | None found in `dist`                                                                                                                                                                                           |

Pre-change production output:

| Chunk                           |       Raw |      Gzip |
| ------------------------------- | --------: | --------: |
| Application entry               | 620.52 kB | 184.44 kB |
| Router vendor                   |  96.69 kB |  32.67 kB |
| UI vendor                       |  99.56 kB |  35.04 kB |
| Query vendor                    |  44.71 kB |  13.73 kB |
| CSS                             |  42.60 kB |   9.79 kB |
| Initial static JavaScript total | 861.48 kB | 265.88 kB |

The initial static JavaScript total is the entry plus the three statically
imported vendor chunks. It excludes dynamically loaded chunks (none existed
for route pages before hardening).

## Responsive and accessibility baseline

Playwright rendered the Super Admin workspace at 1440, 1024, 768, and 390 CSS
pixels. `document.body.scrollWidth` equaled the viewport width at each size;
no horizontal overflow was measured. The mobile off-canvas navigation
keyboard-focus issue described in WFH-04 was confirmed. Baseline screenshots
were reviewed locally; they are temporary test output, not committed
deliverables.

The application has semantic navigation/main landmarks, labels, focus-visible
styles, reduced-motion handling, and responsive breakpoints. No automated
WCAG/axe scan or Lighthouse run was available in the baseline, so this audit
does not claim WCAG conformance or a Lighthouse score.

## Security and reliability controls verified

- Bearer access tokens use a module-scoped in-memory store; no application
  source writes tokens to `localStorage` or `sessionStorage`.
- The shared Axios client does not enable credential cookies or refresh
  requests. Concurrent terminal 401s clear the active token once; 403 does
  not clear the session.
- No production-source `console` logging, `dangerouslySetInnerHTML`,
  `innerHTML`, `eval`, or `new Function` use was found.
- `.env.example` contains only the blank `VITE_API_BASE_URL`; `.env` files are
  ignored except the example. No frontend secret configuration was found.
- The production build emitted no source maps. No deployment-host
  configuration exists here to set HTTP security headers or redact access
  logs.
- Role and tenant behavior was cross-checked against the audited five-role
  matrix. HR remains distinct from Company Admin; manager queries remain
  backend-scoped to direct reports; employee self-service uses self endpoints.

## Residual deployment and backend requirements

1. Deploy activation/reset links only after coordinating the email callback
   URL with the backend. Enforce HTTPS, send HTTP `Referrer-Policy:
no-referrer` and `Cache-Control: no-store` headers, exclude/sanitize
   action-token query strings from hosting/CDN/proxy/access logs, and ensure
   no third-party tracking loads on callback pages. Frontend URL replacement
   cannot prevent the initial document request from reaching hosting logs.
2. Keep password-reset confirmation disabled until the compatible deployed
   backend and operational controls have been verified and release-approved.
3. Configure `VITE_API_BASE_URL` to the correct HTTPS API origin and `/api/v1`
   prefix for production. The value is public routing configuration, not a
   secret.
4. No live backend, production host, Lighthouse service, or automated
   accessibility scanner was available; those checks are not claimed here.

## Post-remediation disposition

| ID     | Status                                                                           | Post-change evidence and residual                                                                                                                                                                                                                                                                                                                                                 |
| ------ | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| WFH-01 | Frontend portion mitigated; overall finding open pending deployment verification | Activation/reset tokens are captured into transient component state and removed using replace navigation; the document includes a no-referrer meta policy. The initial request can still reach hosting logs. Require HTTPS, the HTTP response header, no-store caching, query-string redaction, and no third-party tracking; production hosting was not available to verify them. |
| WFH-02 | Mitigated                                                                        | Lazy route/dashboard imports and an accessible loading/recovery boundary are covered by Playwright. The entry fell from 620.52 kB to 415.43 kB raw; initial static JS fell from 861.48 kB to 656.39 kB raw. The production build no longer emits the 500 kB chunk advisory.                                                                                                       |
| WFH-03 | Fixed                                                                            | Production API configuration now requires a valid absolute HTTPS URL and invalid configuration rejects requests before dispatch. Environment tests cover invalid/missing production values; local development retains empty/local HTTP support.                                                                                                                                   |
| WFH-04 | Fixed                                                                            | Closed mobile navigation is removed from keyboard focus; Escape closes the drawer and focus returns to its trigger. The keyboard flow passes in Playwright.                                                                                                                                                                                                                       |
| WFH-05 | Fixed                                                                            | A skip link targets the focusable main landmark and is keyboard-tested in Playwright.                                                                                                                                                                                                                                                                                             |
| WFH-06 | Backend contract verified; deployed-backend gate remains                         | Backend commit `6d43d867ef4934178e684fee5f9f80c40448cc2d` documents request-binding, expiry, replay, and revocation tests. The backend acceptance report says no deployed revision was tested. Frontend confirmation remains default-off until deployment, queue/worker, delivery, and security checks are approved.                                                              |

### Post-change checks

| Check                  | Result                                                                                                                                          |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run lint`         | Passed                                                                                                                                          |
| `npm run typecheck`    | Passed                                                                                                                                          |
| `npm run format:check` | Passed                                                                                                                                          |
| `npm run test`         | Passed — 24 files, 113 tests                                                                                                                    |
| `npm run e2e`          | Passed — 13 Playwright tests, including responsive widths, mobile keyboard navigation, token URL cleanup, lazy loading, and lazy-chunk recovery |
| `npm run build`        | Passed. Existing Zod annotation warnings remain; the Vite 500 kB chunk advisory is gone.                                                        |
| `npm audit`            | Passed — 0 vulnerabilities                                                                                                                      |
| `npm audit --omit=dev` | Passed — 0 vulnerabilities                                                                                                                      |
| Production source maps | None found in `dist`                                                                                                                            |

Post-change initial static JavaScript is 656.39 kB raw / 212.76 kB gzip
(entry 415.43 / 131.33; router vendor 96.69 / 32.67; UI vendor 99.56 /
35.03; query vendor 44.71 / 13.73). Baseline was 861.48 / 265.88 kB.
Generated chunks are not a real-user performance measurement.

Playwright checked the authenticated shell at 1440, 1024, 768, and 390 CSS
pixels and asserted no horizontal overflow. The keyboard drawer flow and
mobile login were also exercised. No post-change screenshots, Lighthouse
run, axe/WCAG scan, assistive-technology test, live backend test, or
production-host test is claimed.

No confirmed exploitable vulnerability was identified. WFH-01's frontend
portion is mitigated, but the overall finding remains open until HTTPS,
response headers, cache policy, log redaction, and the absence of third-party
tracking are verified in deployment. WFH-06 remains open until the backend
acceptance criteria are met.
