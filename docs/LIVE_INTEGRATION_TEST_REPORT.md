# Live integration test report

**Report date:** 2026-12-06  
**Overall status:** Initial preparation was blocked; see the later update below.

## Subsequent user-reported integration activity

The user subsequently reported successful Azure connectivity, Super Admin
login, company onboarding, and activation-email delivery, followed by a
failed activation. These reports have not been independently verified by this
investigation. The earlier preparation status and test results below are
historical; they do not represent the current environment.

The current activation investigation did not execute live mutations. Its
confirmed frontend defects and remaining backend/email verification are
tracked in the [defect register](./LIVE_INTEGRATION_DEFECT_REGISTER.md).

## Recovery and company-management contract review

The supplied implementation report, frontend contract, and OpenAPI document
describe company directory, summary, details/history, lifecycle transitions,
and pending-admin activation resend. Their content was used for the frontend
integration; no live request or mutation was performed. The documents say
their changes were uncommitted on base `cfa337f`, while the local backend
checkout is clean at `af68e3a`. Confirm the deployed build and migration V15
before live validation. Reset-request throttling continues to return generic
HTTP 202; password-reset confirmation remains behind its release gate.

## Initial environment readiness (historical)

| Requirement                                    | Evidence/status                                                                |
| ---------------------------------------------- | ------------------------------------------------------------------------------ |
| Approved backend API base URL                  | Not provided; `.env.example` contains a blank `VITE_API_BASE_URL`              |
| Approved frontend target                       | Not provided. A local browser page is not treated as an authorized test target |
| Five role-specific test accounts               | Not provided                                                                   |
| Dedicated test tenants / authorized test data  | Not provided                                                                   |
| Explicit owner authorization for test activity | Not provided                                                                   |
| Live test variables in current process         | Not configured                                                                 |
| Live requests/authentication/writes            | None sent or performed                                                         |

`npm run e2e:live` was invoked with no `WORKMARK_LIVE_*` variables configured.
It stopped during configuration preflight with the required variable names;
it did not start a browser or issue a request. This is the intended blocked
result, not a live test failure.

At the time of this initial preparation, no backend health, CORS, TLS,
authentication, role, tenant, mutation, email, or deployment behavior had
been verified.

## Automated coverage prepared

| Check                                                                             | Result                                                                            |
| --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Live-test environment preflight                                                   | Implemented; unit tests exercise fail-closed configuration and secret-safe errors |
| Backend `GET /actuator/health` smoke test                                         | Implemented; not executed                                                         |
| Super Admin, Company Admin, HR, Manager, Employee login and `/auth/me` role check | Implemented; not executed                                                         |
| Tenant isolation, manager direct-report negative checks                           | Planned; blocked pending approved fixtures and credentials                        |
| Supported business mutations and cleanup                                          | Planned; blocked pending explicit test-data approval                              |
| Password-reset confirmation                                                       | Excluded from live suite pending backend binding-test acceptance                  |

The mocked frontend suites are not live integration evidence. No live result
is represented as passed or failed.

## Repository validation (not live integration)

| Command                              | Result                                                     |
| ------------------------------------ | ---------------------------------------------------------- |
| `npm ci`                             | Passed; 401 packages installed, 0 reported vulnerabilities |
| `npm run lint`                       | Passed                                                     |
| `npm run typecheck`                  | Passed                                                     |
| `npm run format:check`               | Passed                                                     |
| `npm run test`                       | Passed; 126 tests across 25 files                          |
| `npm run e2e`                        | Final isolated rerun passed; 13 mocked browser tests       |
| `npm run build`                      | Passed; existing Zod/Rollup annotation warnings remain     |
| `npm audit` / `npm audit --omit=dev` | Both reported 0 vulnerabilities                            |

An initial mocked E2E run during concurrent validation had four navigation
timeouts; rerunning the suite after those other processes completed passed all
13 tests. This did not exercise a live backend.

## Next required input

An authorized environment owner must provide, through an approved secret
manager and not in source control:

1. Dedicated frontend and backend target URLs.
2. Confirmation that the backend is isolated from production and customer
   data, with approved test tenants.
3. Role-specific disposable credentials for all five roles.
4. Written authorization for read-only checks and the exact durable writes,
   cleanup, and time window permitted.
5. A target contract/build identifier and contact for backend environment
   support.

Until the outstanding test-environment approvals are obtained, keep the
live suite disabled and do not claim full integration readiness.
