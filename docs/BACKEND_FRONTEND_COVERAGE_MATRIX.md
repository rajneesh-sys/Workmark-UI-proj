# Backend-to-frontend capability coverage

**Audit scope:** WorkMark backend source and existing frontend, reviewed for
Phase 6 administration and account workflows. The backend base path is
`/api/v1`; all roles and scope rules below are enforced by the backend.
Frontend route guards are usability controls, not security boundaries.

The matrix lists the HTTP business endpoints verified in the audited backend
controllers. “Phase 6” means the endpoint is the target of the current
administration implementation; final implementation status is updated after
the feature work. Endpoint contracts are defined in
[BACKEND_API_INVENTORY.md](./BACKEND_API_INVENTORY.md).

## Authentication and account management

| Backend endpoint                             | Backend roles     | Scope / contract                                                                         | Frontend coverage                                                     |
| -------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `POST /auth/login`                           | Public            | Bearer JWT response; rate-limited                                                        | Existing Phase 2 login                                                |
| `POST /auth/activate`                        | Public            | One-time setup token and password                                                        | Existing Phase 2 activation                                           |
| `POST /auth/password-reset/request`          | Public            | Generic response; rate-limited                                                           | Existing Phase 2 request                                              |
| `POST /auth/password-reset/confirm`          | Public            | One-time token; documented validation gap                                                | Existing Phase 2, production-gated                                    |
| `POST /auth/logout`                          | Authenticated     | Invalidates all account tokens                                                           | Existing Phase 2 logout                                               |
| `GET /auth/me`                               | Authenticated     | Current account identity only                                                            | Implemented: shared account page                                      |
| `POST /auth/employee-account`                | Company Admin, HR | Active employee in current company; fixed Employee role                                  | Implemented: active employee detail action                            |
| `POST /auth/company-account`                 | Company Admin     | HR account with name/email, or Manager linked to an active in-company employee           | Implemented: Company Admin account provisioning page                  |
| `POST /auth/accounts/{accountId}/reactivate` | Company Admin     | Current-company account; requires usable password/setup state and active linked employee | Not exposed: no account-list/status endpoint to discover eligible IDs |
| `POST /auth/password`                        | Authenticated     | Current account; new password invalidates all account tokens                             | Implemented: shared account page; clears local session/cache          |

Account creation responses may contain a setup token in development/test.
Frontend service schemas retain only the returned account identity and role;
setup tokens are not passed into page state, query state, notifications, or
browser storage.

## Company lifecycle and profile

| Backend endpoint                                            | Backend roles                        | Scope / contract                                                          | Frontend coverage                                                       |
| ----------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `POST /companies`                                           | Super Admin                          | Creates company and first Company Admin; response includes new company ID | Existing onboarding; Phase 6 status action scoped to that response      |
| `GET /companies`, `/summary`, `/{id}`, `/{id}/history`      | Super Admin                          | Platform directory, summary, details, and immutable lifecycle history     | Phase 8 company management page                                         |
| `POST /companies/{id}/{suspend,reactivate,archive,restore}` | Super Admin                          | Lifecycle transitions require a reason; restore returns Suspended         | Phase 8 confirmation dialogs with reason validation                     |
| `POST /companies/{id}/admin/activation/resend`              | Super Admin                          | Queues replacement setup token for eligible pending administrator         | Phase 8 confirmation flow; token is never returned to UI                |
| `GET /companies/me`                                         | Company Admin, HR, Manager, Employee | Company derived from authenticated account                                | Existing profile read                                                   |
| `PUT /companies/me`                                         | Company Admin                        | Own company only; optional IANA timezone                                  | Implemented: profile editor validates and confirms timezone changes     |
| `PATCH /companies/{id}/status?status=ACTIVE\|INACTIVE`      | Super Admin                          | Explicit company ID; writes status history                                | Implemented: confirmation-backed action only for onboarding response ID |

The Phase 8 backend handoff adds directory, summary, details/history,
reason-required lifecycle transitions, and eligible administrator activation
resend. General platform analytics beyond the explicit company summary remain
unsupported.

## Employees

| Backend endpoint                                       | Backend roles              | Scope / contract                                                                           | Frontend coverage                                               |
| ------------------------------------------------------ | -------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| `POST /employees`                                      | Company Admin, HR          | Creates employee in current company; does not create login                                 | Existing Phase 3                                                |
| `PUT /employees/{id}`                                  | Company Admin, HR          | Current-company employee only                                                              | Existing Phase 3                                                |
| `GET /employees`                                       | Company Admin, HR, Manager | Company Admin/HR directory; Manager direct reports only; supports audited search/page/sort | Existing Phase 3                                                |
| `GET /employees/{id}`                                  | Company Admin, HR, Manager | Current-company; Manager direct reports only                                               | Existing Phase 3                                                |
| `GET /employees/me`                                    | Employee                   | Account-linked employee record only                                                        | Existing Phase 3 self-service                                   |
| `PATCH /employees/{id}/status?status=ACTIVE\|INACTIVE` | Company Admin, HR          | Current-company; deactivation also deactivates linked account(s)                           | Existing Phase 3; account creation is a separate Phase 6 action |

Reactivating an employee record does not reactivate its linked account.
Employee details do not expose login/account status because no such read API
exists.

## Departments

| Backend endpoint           | Backend roles              | Scope / contract                                        | Frontend coverage |
| -------------------------- | -------------------------- | ------------------------------------------------------- | ----------------- |
| `POST /departments`        | Company Admin, HR          | Current company; unique name                            | Existing Phase 3  |
| `PUT /departments/{id}`    | Company Admin, HR          | Current company                                         | Existing Phase 3  |
| `GET /departments`         | Company Admin, HR, Manager | Company-scoped pagination and audited sorting           | Existing Phase 3  |
| `GET /departments/{id}`    | Company Admin, HR, Manager | Current company                                         | Existing Phase 3  |
| `DELETE /departments/{id}` | Company Admin, HR          | Current company; conflicts while employees reference it | Existing Phase 3  |

## Leave

| Backend endpoint                           | Backend roles                        | Scope / contract                                                    | Frontend coverage |
| ------------------------------------------ | ------------------------------------ | ------------------------------------------------------------------- | ----------------- |
| `POST /leaves`                             | Company Admin, HR, Manager, Employee | Self for Employee; Manager direct reports; admin/HR current company | Existing Phase 4  |
| `GET /leaves/employee/{employeeId}`        | Company Admin, HR, Manager, Employee | Self/direct-report/current-company enforcement                      | Existing Phase 4  |
| `GET /leaves/mine`                         | Employee                             | Authenticated employee only                                         | Existing Phase 4  |
| `GET /leaves/pending`                      | Company Admin, HR, Manager           | Company queue or Manager direct reports                             | Existing Phase 4  |
| `POST /leaves/{id}/approve`                | Company Admin, HR, Manager           | Pending only; Manager direct reports                                | Existing Phase 4  |
| `POST /leaves/{id}/reject`                 | Company Admin, HR, Manager           | Pending only; Manager direct reports                                | Existing Phase 4  |
| `POST /leaves/{id}/cancel`                 | Company Admin, HR, Manager, Employee | Self/direct-report/current-company enforcement                      | Existing Phase 4  |
| `GET /leaves/{id}/history`                 | Company Admin, HR, Manager, Employee | Self/direct-report/current-company enforcement                      | Existing Phase 4  |
| `GET /leaves/policies`                     | Company Admin, HR                    | Current company                                                     | Existing Phase 4  |
| `PUT /leaves/policies/{leaveType}`         | Company Admin, HR                    | Current company; backend policy constraints apply                   | Existing Phase 4  |
| `POST /leaves/balances/transactions`       | Company Admin, HR                    | Current company; active employee/policy and ledger rules apply      | Existing Phase 4  |
| `GET /leaves/balances/mine`                | Employee                             | Authenticated employee only                                         | Existing Phase 4  |
| `GET /leaves/balances/{employeeId}`        | Company Admin, HR, Manager, Employee | Self/direct-report/current-company enforcement                      | Existing Phase 4  |
| `GET /leaves/balances/{employeeId}/ledger` | Company Admin, HR, Manager, Employee | Self/direct-report/current-company enforcement                      | Existing Phase 4  |

## Attendance

| Backend endpoint                    | Backend roles                        | Scope / contract                                            | Frontend coverage |
| ----------------------------------- | ------------------------------------ | ----------------------------------------------------------- | ----------------- |
| `POST /attendance/check-in`         | Company Admin, HR, Manager, Employee | Self/direct-report/current-company; server timestamp        | Existing Phase 5  |
| `POST /attendance/check-out`        | Company Admin, HR, Manager, Employee | Self/direct-report/current-company; server timestamp        | Existing Phase 5  |
| `GET /attendance/daily`             | Company Admin, HR, Manager           | Company scope or Manager direct reports                     | Existing Phase 5  |
| `GET /attendance/employee`          | Company Admin, HR, Manager, Employee | Requested employee ID is backend access-checked             | Existing Phase 5  |
| `GET /attendance/mine`              | Employee                             | Authenticated employee only                                 | Existing Phase 5  |
| `GET /attendance/summary/monthly`   | Company Admin, HR, Manager, Employee | One access-authorized employee/month; not company analytics | Existing Phase 5  |
| `POST /attendance/{id}/corrections` | Company Admin, HR                    | Current company; immutable before/after audit               | Existing Phase 5  |
| `GET /attendance/{id}/corrections`  | Company Admin, HR                    | Current company                                             | Existing Phase 5  |

## Release 1.2 delivered backend scope

The current backend source adds V19 holiday calendar management. The frontend
holiday workflow and current backend-supported contract mapping are documented
in [RELEASE_1_2_FRONTEND_STATUS.md](./RELEASE_1_2_FRONTEND_STATUS.md).
Supported operations include tenant-scoped calendar listing/details, draft
creation, holiday listing/addition, publish, and archive. The controller
provides no edit/delete operations. Weekly-off creation/checking, employee
assignment, and audit-log endpoints have no complete list/manage UI contract.

The backend contains the versioned leave-policy calculation model and Phase
2.6 policy lifecycle, read-only entitlement preview, and guarded
no-adjustment reconciliation review APIs. Automatic leave allocation remains
disabled; the scheduled processor, reconciliation apply workflow, floating
holiday entitlement, attendance policies, and employee regularization remain
outside the implemented frontend scope. Existing attendance correction is a
separate HR/Company Admin-only operation; it must not be presented as employee
regularization.

## Infrastructure and absent capabilities

`GET /actuator/health/**` and `GET /actuator/info` are public operational
endpoints; `GET /actuator/metrics[/**]` is restricted to Super Admin by the
backend security chain. They are intentionally not used as product dashboard
or company analytics APIs. Generated OpenAPI JSON is available at
`/v3/api-docs` only when `SWAGGER_ENABLED=true`; production defaults to
disabled, and the endpoint requires authentication unless `SWAGGER_PUBLIC=true`
is explicitly configured. Interactive Swagger UI was removed for security
reasons and must not be restored. Use Postman or IntelliJ HTTP Client, keeping
tokens in local untracked storage.

No endpoint exists for account listing/detail/status, generic account role
changes, permanent company deletion/purge, company codes, general
reporting/analytics, notifications, or exports. These remain documented
integration gaps rather than frontend-only features.

## Phase 6 coverage result

The verified account-provisioning, self-account/password, onboarding-scoped
company-status, and confirmed timezone workflows are implemented. The frontend
uses the centralized Axios client and exact request paths/fields above. New
account response parsing drops optional setup-token fields. No live backend
integration is claimed; automated frontend tests use isolated API mocks.
Unsupported account discovery/reactivation remains unimplemented. Company
listing/history are now implemented by the Phase 8 update above.

## Phase 7 hardening scope

Phase 7 adds no backend endpoints or business operations. It hardens the
frontend callback-token URL handling and production API configuration,
introduces route-level code splitting and recovery states, and improves
keyboard access to the application shell. All existing endpoint contracts
and role/tenant boundaries above remain unchanged. See the
[hardening audit](./FRONTEND_HARDENING_AUDIT.md) and
[security hardening report](./FRONTEND_SECURITY_HARDENING.md).

## Phase 8 live integration preparation

The separate `npm run e2e:live` suite is fail-closed, opt-in, and excluded
from the mocked browser suite and standard CI. It contains a backend health
smoke check and UI login/current-user role checks for all five roles. The
suite was **not executed** because no approved live target, role credentials,
isolated test data, or explicit authorization were available; no live
integration is claimed. Tenant-boundary tests and supported business
workflows remain unverified. See the [test plan](./LIVE_INTEGRATION_TEST_PLAN.md),
[report](./LIVE_INTEGRATION_TEST_REPORT.md), and
[tenant verification matrix](./TENANT_ISOLATION_VERIFICATION.md).
