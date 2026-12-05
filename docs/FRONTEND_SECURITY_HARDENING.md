# Frontend security hardening register

## Executive summary

The Phase 7 review found no confirmed exploitable vulnerability in the
frontend. It identified a token-in-query exposure risk that is mitigated in
frontend code but remains open until deployment controls are verified, and a
backend password-reset validation coverage gap that is not a confirmed
vulnerability. Production password-reset confirmation remains disabled.

## Findings register

| ID     | Original severity | Classification                                                            | Remediation implemented                                                                                                                                                  | Verification evidence                                                                                                                                                                           | Residual risk                                                                                                                                                                                           | Responsible component                                                          | Release-gate status                                | Required follow-up                                                                                                                                                                                                                                 |
| ------ | ----------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| WFH-01 | 🟡 MEDIUM         | Mitigated frontend risk; deployment-dependent exposure remains            | Activation/reset action tokens are copied into transient component state and removed from the URL using replace navigation. A `no-referrer` meta policy is present.      | `e2e/account-token.spec.ts` verifies activation request token retention and URL cleanup; the development reset flow also verifies URL cleanup. Both tests passed in the 13-test Playwright run. | The initial callback request can still be recorded or cached, and third-party scripts could observe page context. Production headers, cache policy, logging, and tracking configuration are unverified. | Frontend remediation complete; hosting/platform owners own remaining controls. | **Open** until deployment verification.            | Enforce HTTPS; send `Referrer-Policy: no-referrer` and `Cache-Control: no-store`; exclude/sanitize query strings in hosting/CDN/proxy/access logs; ensure no third-party tracking on callback pages; verify all controls in the target deployment. |
| WFH-03 | 🟡 MEDIUM         | Frontend configuration risk, fixed; environment deployment check remains  | Production API configuration now requires an absolute HTTPS URL without embedded credentials, query, or fragment. Invalid configuration blocks requests before dispatch. | Environment unit tests cover missing and invalid production values; API-client tests verify fail-closed behavior; lint, typecheck, unit, build, and E2E gates passed.                           | The actual production environment value and API origin have not been verified.                                                                                                                          | Frontend configuration complete; release operator verifies environment.        | **Conditional** on valid production configuration. | Confirm the deployed `VITE_API_BASE_URL` is the intended HTTPS origin and `/api/v1` prefix.                                                                                                                                                        |
| WFH-06 | 🟡 MEDIUM         | Backend-dependent verification gap; not a confirmed backend vulnerability | Frontend production reset confirmation remains disabled. No backend code or tests were changed.                                                                          | Audited docs report controller `@Valid`, DTO length constraints, and service password/token validation, but no controller/API binding regression coverage.                                      | It is unverified whether malformed HTTP requests are rejected before password-changing business logic.                                                                                                  | Backend service/controller owners.                                             | **Blocked** for production reset confirmation.     | Complete and verify the controller/API regression tests and acceptance criteria in [the backend security handoff](./BACKEND_SECURITY_HANDOFF.md).                                                                                                  |

### Confirmed vulnerabilities

None were confirmed by the review. WFH-01 is a mitigated frontend risk with
deployment-dependent residual exposure. WFH-06 is missing backend
verification coverage and must not be presented as a confirmed exploit.

### Deployment-dependent requirements

Before deploying sensitive activation/reset callback pages:

- Enforce HTTPS for the frontend and API.
- Send an HTTP `Referrer-Policy: no-referrer` header (the HTML meta policy is
  defense in depth).
- Send `Cache-Control: no-store` for sensitive callback responses.
- Exclude or sanitize token query strings in hosting, CDN, reverse-proxy,
  access, analytics, and error logs.
- Do not load third-party tracking or analytics on authentication callback
  pages.
- Verify these controls against the actual deployment and document evidence.

The frontend URL replacement cannot prevent the first request from reaching
hosting infrastructure. No production host, cache, header, log pipeline, or
tracking configuration was inspected or modified.

### Backend-dependent requirement

Keep reset confirmation disabled outside development until the backend
controller/API tests meet the acceptance criteria in
[the handoff](./BACKEND_SECURITY_HANDOFF.md). Frontend validation does not
remediate backend request validation.

## Other verified controls

- Bearer access tokens remain in memory; no `localStorage` or
  `sessionStorage` token persistence, refresh requests, or cookie
  authentication were introduced.
- Terminal HTTP 401 handling clears the active session; HTTP 403 does not
  log the user out.
- Logout clears sensitive TanStack Query cache.
- API configuration errors fail closed and are excluded from automatic query
  retries.
- No production source maps were found in the generated `dist` output.

See the [hardening audit](./FRONTEND_HARDENING_AUDIT.md) and
[deployment readiness requirements](./DEPLOYMENT_READINESS.md).

## Phase 8 live security verification

No live security or tenant-isolation testing was performed: an approved
target, role credentials, isolated tenant fixtures, and explicit test-data
authorization were unavailable. This is an unverified state, not evidence
that a live vulnerability was or was not present. The opt-in live harness is
prepared separately; review the [tenant verification matrix](./TENANT_ISOLATION_VERIFICATION.md)
and [release acceptance matrix](./RELEASE_ACCEPTANCE_MATRIX.md) before
sign-off. No live finding is confirmed in this phase.
