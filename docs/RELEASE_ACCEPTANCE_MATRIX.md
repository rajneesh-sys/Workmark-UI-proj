# Phase 8 release acceptance matrix

**Current outcome: BLOCKED.** The application has not been tested against an
authorized live backend in this phase. A prepared test or mocked result is not
a live acceptance result.

| Gate                          | Acceptance evidence                                                                                                                                                        | Current status                                                       |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Target authorization          | Approved isolated frontend/API URLs, test tenants, accounts, scope, and test window                                                                                        | Blocked; none supplied                                               |
| Transport / backend health    | HTTPS/TLS verification and documented health endpoint on the target                                                                                                        | Not run                                                              |
| Authentication                | Login and current-user role verified for all five backend roles                                                                                                            | Harness prepared; not run                                            |
| RBAC                          | HR isolation, Company Admin boundaries, Super Admin limits, protected direct URLs, 401 and 403 behavior                                                                    | Not run                                                              |
| Tenant isolation              | Cross-tenant reads/writes do not expose or mutate foreign data                                                                                                             | Not run                                                              |
| Manager scope                 | Direct-report positive controls and non-report negative controls                                                                                                           | Not run                                                              |
| Employee self-scope           | Self endpoints and ID-taking endpoints do not expose other employees                                                                                                       | Not run                                                              |
| Supported feature integration | Employee, department, leave, attendance, and account contracts tested on approved fixtures                                                                                 | Not run                                                              |
| Reporting integration         | Reporting route, role visibility, scoped query contracts, empty/error states, and authenticated CSV/XLSX download handling verified in repository tests                    | Passed locally; live target not run                                  |
| Reporting capacity            | Authorized concurrent reporting/export measurements with API, database, heap, GC, and container evidence                                                                   | Blocked; no production-like harness or environment supplied          |
| Logout and cache              | Backend logout behavior and sensitive client cache/session clearing verified without shared-account impact                                                                 | Not run                                                              |
| Rate/network/error handling   | 400, 401, 403, 429, 5xx, timeout, and CORS behavior verified on target                                                                                                     | Not run                                                              |
| Activation/reset delivery     | Approved test mailbox and callback/deployment controls verified                                                                                                            | Not run                                                              |
| Password-reset confirmation   | Compatible deployed backend and migrations/workers verified; async queue/delivery and authorized security checks approved; frontend flag explicitly enabled in a new build | Blocked; flag defaults to false and no deployed backend was verified |
| Test-data cleanup             | Every durable record has an approved cleanup/retention owner and verified final state                                                                                      | Blocked; plan not approved                                           |
| Defects                       | No unresolved critical/high live integration or authorization defects                                                                                                      | Not assessable; no live tests run                                    |
| Evidence and sign-off         | Sanitized report reviewed by frontend, backend, and environment owners                                                                                                     | Pending                                                              |

Release approval requires every applicable gate to be **Passed** with evidence
and explicit owner sign-off. Unsupported backend capabilities (company
listing/history, general analytics/reports, notification feed, refresh-token
or cookie sessions) are out of scope and must remain unimplemented.

See the [live test plan](./LIVE_INTEGRATION_TEST_PLAN.md), [report](./LIVE_INTEGRATION_TEST_REPORT.md),
[defect register](./LIVE_INTEGRATION_DEFECT_REGISTER.md), and
[tenant verification matrix](./TENANT_ISOLATION_VERIFICATION.md).
