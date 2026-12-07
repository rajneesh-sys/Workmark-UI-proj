# Frontend security hardening register

## Executive summary

The Phase 7 review found no confirmed exploitable vulnerability in the
frontend. It identified a token-in-query exposure risk that is mitigated in
frontend code but remains open until deployment controls are verified. The
backend contract and HTTP-boundary test coverage have since been reviewed, but
the target backend deployment remains unverified. Password-reset confirmation
is guarded by an explicit release flag that defaults to disabled.

## Findings register

| ID     | Original severity | Classification                                                           | Remediation implemented                                                                                                                                                  | Verification evidence                                                                                                                                                                           | Residual risk                                                                                                                                                                                           | Responsible component                                                          | Release-gate status                                   | Required follow-up                                                                                                                                                                                                                                 |
| ------ | ----------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| WFH-01 | 🟡 MEDIUM         | Mitigated frontend risk; deployment-dependent exposure remains           | Activation/reset action tokens are copied into transient component state and removed from the URL using replace navigation. A `no-referrer` meta policy is present.      | `e2e/account-token.spec.ts` verifies activation request token retention and URL cleanup; the development reset flow also verifies URL cleanup. Both tests passed in the 13-test Playwright run. | The initial callback request can still be recorded or cached, and third-party scripts could observe page context. Production headers, cache policy, logging, and tracking configuration are unverified. | Frontend remediation complete; hosting/platform owners own remaining controls. | **Open** until deployment verification.               | Enforce HTTPS; send `Referrer-Policy: no-referrer` and `Cache-Control: no-store`; exclude/sanitize query strings in hosting/CDN/proxy/access logs; ensure no third-party tracking on callback pages; verify all controls in the target deployment. |
| WFH-03 | 🟡 MEDIUM         | Frontend configuration risk, fixed; environment deployment check remains | Production API configuration now requires an absolute HTTPS URL without embedded credentials, query, or fragment. Invalid configuration blocks requests before dispatch. | Environment unit tests cover missing and invalid production values; API-client tests verify fail-closed behavior; lint, typecheck, unit, build, and E2E gates passed.                           | The actual production environment value and API origin have not been verified.                                                                                                                          | Frontend configuration complete; release operator verifies environment.        | **Conditional** on valid production configuration.    | Confirm the deployed `VITE_API_BASE_URL` is the intended HTTPS origin and `/api/v1` prefix.                                                                                                                                                        |
| WFH-06 | 🟡 MEDIUM         | Backend deployment/operations gate; not a confirmed vulnerability        | Frontend confirmation is compatible with the reviewed DTO/status contract, but stays behind the explicit, default-off `VITE_PASSWORD_RESET_ENABLED` release gate.        | Backend commit `6d43d867ef4934178e684fee5f9f80c40448cc2d` documents controller-boundary tests for malformed, expired, reused and revoked tokens, throttling and body limits.                    | The backend acceptance report says no deployed revision was tested; migration/worker rollout, async queue health, SMTP, and release approval remain unverified.                                         | Backend operations and release owners.                                         | **Blocked** until compatible deployment verification. | Complete the backend rollout/verification prerequisites in [deployment readiness](./DEPLOYMENT_READINESS.md) and [the backend security handoff](./BACKEND_SECURITY_HANDOFF.md), then explicitly authorize a new build with the gate enabled.       |

### Confirmed vulnerabilities

None were confirmed by the review. WFH-01 is a mitigated frontend risk with
deployment-dependent residual exposure. WFH-06 is a deployment-verification
gap and must not be presented as a confirmed exploit.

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

The reviewed backend contract and HTTP-boundary test coverage have been
confirmed at commit `6d43d867ef4934178e684fee5f9f80c40448cc2d`. This is not
proof that the backend is deployed or that its migration, compatible workers,
async intake, SMTP, CORS, or ingress controls have passed release verification.
Keep `VITE_PASSWORD_RESET_ENABLED` unset or `false` until the deployed backend
and authorized operational checks are verified. See the [backend security
handoff](./BACKEND_SECURITY_HANDOFF.md) and
[deployment readiness](./DEPLOYMENT_READINESS.md).

## Other verified controls

- Bearer access tokens remain in memory; no `localStorage` or
  `sessionStorage` token persistence, refresh requests, or cookie
  authentication were introduced.
- Terminal HTTP 401 handling clears the active session; HTTP 403 does not
  log the user out.
- Logout clears sensitive TanStack Query cache.
- Reset tokens and passwords are not stored in local/session storage or React
  Query mutation state; reset confirmation uses a direct, non-retrying request.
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
