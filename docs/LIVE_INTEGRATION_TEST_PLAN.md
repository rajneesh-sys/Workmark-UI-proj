# Live integration test plan

**Status:** Prepared; execution blocked pending an approved isolated backend,
frontend target, role credentials, and test-data authorization.
**Contract source:** The audited backend documents in this repository,
especially [the API inventory](./BACKEND_API_INVENTORY.md), [RBAC matrix](./RBAC_PERMISSION_MATRIX.md),
[tenant security model](./TENANT_SECURITY_MODEL.md), [business workflows](./BUSINESS_WORKFLOWS.md),
and [integration gaps](./FRONTEND_INTEGRATION_GAPS.md).

## Safety conditions

Live tests are opt-in and excluded from `npm run e2e` and ordinary CI. The
separate `npm run e2e:live` runner fails before browser or network activity
unless all of the following are present:

- `WORKMARK_LIVE_TESTS=true`.
- `WORKMARK_LIVE_ENVIRONMENT=dedicated-test`.
- `WORKMARK_LIVE_DATA_AUTHORIZATION=I_CONFIRM_DEDICATED_TEST_DATA`.
- Frontend origin and HTTPS API URLs, or HTTP loopback URLs for local
  development.
- API base URL ends exactly in the audited `/api/v1` prefix.
- Distinct credentials for all five roles.
- A deployed frontend whose API origin matches the configured live API URL.

The harness rejects URL credentials, queries/fragments, non-loopback HTTP,
`.invalid` placeholders, and missing role credentials. It does not load an
environment file or print credential values. TLS verification remains on.
Live tests run serially, do not retry, and do not save traces, screenshots, or
video. The normal Playwright suite continues to use isolated test-only API
mocks.

Use an approved secret manager to inject environment variables into the
Playwright process. `.env.live.example` is only a sanitized variable-name
template; it is not automatically loaded. Never put credentials or tokens in
Vite `VITE_*` variables, source control, command history, reports, or tickets.

## Test phases and expected fixtures

| Phase | Scenario                     | Required test data / assertion                                                                                                              | State                    |
| ----- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| 0     | Backend health               | Public documented `GET /actuator/health` returns 200                                                                                        | Prepared; not run        |
| 1     | Authentication smoke         | One dedicated account for each backend role; login and `/auth/me` return that same expected role                                            | Prepared; not run        |
| 2     | Tenant boundary reads        | Two approved test tenants with employees and departments; cross-tenant IDs return backend-authorized 403/404 and no foreign data            | Not implemented/executed |
| 3     | Manager scope                | A manager, assigned direct report, and same-tenant non-report; allowed and denied reads/actions follow the backend matrix                   | Not implemented/executed |
| 4     | Employee self-scope          | Employee self endpoints return the signed-in employee only; other employee identifiers cannot broaden access                                | Not implemented/executed |
| 5     | Supported business workflows | Run approved read/create/update/status, leave, attendance, and correction workflows using unique disposable fixtures and exact audited DTOs | Not implemented/executed |
| 6     | Authentication lifecycle     | Logout, 401, 403, cache clearing, activation/reset only after separate authorization and backend acceptance                                 | Not implemented/executed |
| 7     | Cleanup and evidence         | Verify records are inactive/cancelled where supported; record request IDs/statuses without tokens or personal data                          | Not implemented/executed |

Phase 1 is the only role workflow currently automated. It does not log out:
the backend logout endpoint invalidates every token for that account, which
could disrupt another session. Use disposable dedicated test accounts and
allow their test tokens to expire. Do not use shared or production accounts.

## Test data and mutation policy

Before any mutation tests, the environment owner must authorize the target and
the exact test data plan. Use two isolated, non-customer test tenants with
dedicated accounts. Fixture records must be uniquely identifiable and
created only through audited endpoints. Do not enumerate real IDs or use
customer data.

The backend has no company deletion endpoint; company creation is durable.
Do not create test companies unless the environment owner approves permanent
records and an owner is assigned to deactivate them. Employee deactivation,
leave cancellation, and department deletion have business constraints and
are not universal cleanup mechanisms. Cleanup steps must be approved per
fixture before writes begin.

Do not test email delivery by reading a real mailbox without explicit
authorization. Do not submit password-reset confirmation until the backend
request-binding verification gate in
[the security handoff](./BACKEND_SECURITY_HANDOFF.md) is independently
closed.

## Execution and evidence

1. Review the current backend contract version and confirm the target is an
   isolated dedicated test environment.
2. Obtain explicit owner approval for the target, role accounts, tenant
   fixtures, expected durable writes, cleanup, and test window.
3. Inject the required environment variables from the approved secret
   manager. Confirm the local frontend's `VITE_API_BASE_URL`, if used, matches
   `WORKMARK_LIVE_API_BASE_URL`.
4. Install Chromium if needed, then run `npm run e2e:live`.
5. Record status, timestamp, target environment label, and sanitized evidence
   in the report. Never include credentials, bearer tokens, private payloads,
   or customer identifiers.
6. File observed failures in the defect register. Do not classify an
   unexecuted check as passed or a backend authorization response as a
   frontend-only fix.

Release acceptance remains blocked until the required gates in
[the acceptance matrix](./RELEASE_ACCEPTANCE_MATRIX.md) are executed and
reviewed.
