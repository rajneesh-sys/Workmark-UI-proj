# API integration foundation

## Configuration

`VITE_API_BASE_URL` is the single API base URL setting. Copy `.env.example` to `.env` and set the backend origin and `/api/v1` prefix for the environment. Vite variables are public build-time values; only non-secret routing configuration belongs there. Development permits an empty URL or local HTTP. Production requires an absolute HTTPS URL without embedded credentials, query, or fragment; otherwise API requests fail before network dispatch rather than falling back to the frontend origin.

`src/services/api/api-client.ts` exports the Axios instance with a 15-second timeout and JSON accept header. Axios request cancellation uses the standard `AbortSignal` request option. Use this instance for all backend requests; do not create feature-specific Axios clients or duplicate endpoint/base URL strings in components.

Configuration errors are normalized as safe `ApiError` values and are not
retried by TanStack Query.

## Contracts

`src/types/api.ts` includes the shared response/page envelopes and verified auth/company/employee/department/leave/attendance request and response contracts. The backend wraps successful payloads as `{ success, message, data, timestamp }`. Paged collections use `PageResponse<T>`.

Backend routes are under `/api/v1`. Detailed endpoint paths, roles, validation, sorting, and tenant behavior are recorded in [BACKEND_API_INVENTORY.md](./BACKEND_API_INVENTORY.md). No endpoint not listed there is implemented or assumed by the foundation.

## Authentication endpoints

The auth service uses only verified backend endpoints:

| Method and path (relative to `/api/v1`) | Contract                                                                                       |
| --------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `POST /auth/login`                      | `{ email, password }` → `ApiResponse<AuthResponse>`                                            |
| `GET /auth/me`                          | Authenticated current-user view with the backend role                                          |
| `POST /auth/logout`                     | Authenticated; invalidates all access tokens for the account                                   |
| `POST /auth/password-reset/request`     | `{ email }` → generic HTTP 202 response                                                        |
| `POST /auth/password-reset/confirm`     | `{ token, newPassword }` → no payload                                                          |
| `POST /auth/activate`                   | `{ token, password }` → no payload                                                             |
| `POST /auth/password`                   | `{ currentPassword, newPassword }` → no payload; invalidates all account tokens                |
| `POST /auth/employee-account`           | `{ employeeId }` → account identity; Company Admin/HR only                                     |
| `POST /auth/company-account`            | HR `{ role, displayName, email }` or Manager `{ role, employeeId, email }`; Company Admin only |

In the supplied Phase 8 contract, password-reset requests return HTTP 202
with a generic success even for unknown accounts, cooldowns, existing
unexpired reset tokens, and rate limits. A repeated request does not
necessarily send a new email or replace the current token. The frontend
permits retries but prevents concurrent submissions. The backend does not
return HTTP 429 or Retry-After for this throttle; if a gateway returns HTTP
429, the frontend honors a valid Retry-After header when exposed to the
browser. No fixed countdown is assumed. Reset confirmation remains behind
the existing production release gate.

The updated Super Admin Companies page uses the platform endpoints documented
in the Phase 8 backend handoff: `GET /companies`, `/companies/summary`,
`/{id}`, and `/{id}/history`; lifecycle `POST /{id}/suspend`, `/reactivate`,
`/archive`, `/restore`; and `POST /{id}/admin/activation/resend`.
Directory filters support only the audited search, status, page, size, and
allowlisted sort fields. The backend excludes archived companies by default.
All these routes are SUPER_ADMIN-only; role guards are UX controls and backend
authorization remains authoritative.

Platform directory/detail status is `ACTIVE`, `SUSPENDED`, or `ARCHIVED`.
The older `CompanyView` response used by lifecycle operations retains
`INACTIVE` for the suspended state. Restoring an archived company always
returns it to Suspended; it does not reactivate it. Explicit lifecycle
operations require a trimmed, nonblank reason of at most 1000 characters.
The legacy `PATCH /companies/{id}/status` caller on the onboarding
confirmation screen also sends the required `reason` query parameter.
Lifecycle success invalidates directory, summary, detail, and history caches;
no optimistic lifecycle updates are used.

Resend queues a fresh setup token only for an eligible pending administrator
of an active company. It never returns a token; the frontend displays status
but does not claim delivery confirmation. The API can return 409 for
ineligible state, 429 for resend cooldown, and 503 when SMTP delivery is not
configured. Deployment must configure `WORKMARK_FRONTEND_BASE_URL`,
production SMTP STARTTLS/hostname verification, the encrypted outbox key,
V15 database migration, CORS/proxy settings, and callback URL/query
redaction. Password-reset confirmation remains behind its existing production
release gate. No live API/email behavior was verified by frontend tests.

## Phase 3 business endpoints

Feature services are under `src/features/*/*-api.ts`; API requests do not live in presentation components. Every endpoint is relative to the configured `/api/v1` prefix.

| Feature                        | Endpoints used                                                                                                                                                   | Role/scope behavior                                                                                                                                                                  |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Super Admin company management | `POST /companies`, `GET /companies`, `/companies/summary`, `/companies/{id}`, `/companies/{id}/history`, lifecycle POSTs, activation resend, legacy status PATCH | Super Admin only. Directory and history are platform-level; lifecycle reasons are mandatory. No deletion or company-code API. Setup tokens are not displayed.                        |
| Company profile                | `GET /companies/me`, `PUT /companies/me`                                                                                                                         | All tenant roles may read the authenticated company; only Company Admin may update it. Timezone changes require confirmation and invalidate company/attendance caches.               |
| Account settings               | `GET /auth/me`, `POST /auth/password`                                                                                                                            | All authenticated roles; successful password change clears the memory session and query cache because backend tokens are invalidated.                                                |
| Account provisioning           | `POST /auth/employee-account`, `POST /auth/company-account`                                                                                                      | Company Admin/HR create Employee accounts; Company Admin alone creates HR/Manager accounts. Setup-token fields are removed from parsed client results.                               |
| Employee management            | `GET /employees`, `GET /employees/{id}`, `GET /employees/me`, `POST /employees`, `PUT /employees/{id}`, `PATCH /employees/{id}/status?status=...`                | Directory list/detail results are company-scoped for Admin/HR and direct-report-scoped for Manager. Employee self view uses `/employees/me`. Create/update/status are Admin/HR only. |
| Departments                    | `GET /departments`, `GET /departments/{id}`, `POST /departments`, `PUT /departments/{id}`, `DELETE /departments/{id}`                                            | Company-scoped. Manager read only; Admin/HR may create/update/delete.                                                                                                                |
| Employee dashboard             | `GET /leaves/mine`, `GET /leaves/balances/mine`, `GET /attendance/mine?from=&to=`                                                                                | Current employee only; no client-supplied employee ID.                                                                                                                               |
| Manager/Admin/HR dashboard     | `GET /employees`, `GET /leaves/pending`, `GET /attendance/daily?date=`                                                                                           | Manager scope is enforced by backend services; Admin/HR endpoints are company-scoped. These dashboard panels are read only.                                                          |

Employee list search supports the audited `search` parameter and pagination/sort fields. Department list uses only supported pagination/sort parameters. The client does not send tenant IDs. Employee creation/update includes only the audited `EmployeeRequest` fields. Employee creation does not create a login account.

Manager account provisioning reads active candidates from the existing
`GET /employees` company-scoped, searchable, paginated response. It sends the
selected employee ID and email to the backend, which rechecks active status,
tenant membership, and email. HR account creation accepts only the exact
backend role/name/email fields. The frontend does not show account status,
reactivation, invitation resend/history, or an account directory: no
account-list/detail/status endpoint exists. The onboarding confirmation still uses the just-created ID for its legacy
status operation and includes the required reason. Platform lifecycle
management is now available through the dedicated Super Admin Companies page.

## Phase 4 leave endpoints

The leave feature uses the single Axios client and typed services in
`src/features/leaves/leaves-api.ts`. Successful payloads are runtime-validated
against the audited envelope and DTO shapes. Queries pass TanStack Query's
`AbortSignal`; mutations disable retry and invalidate the shared `leave` key
prefix, refreshing Phase 3 dashboard leave data as well.

| Workflow                | Endpoints used                                                                                                                                                     | Role/scope behavior                                                                                                                                                                                                           |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Employee self-service   | `POST /leaves`, `GET /leaves/mine`, `GET /leaves/balances/mine`, `GET /leaves/{id}/history`, `POST /leaves/{id}/cancel`                                            | Employee application omits `employeeId`; history and balances use authenticated identity. Cancellation appears only for pending requests or approved requests that are still before their start date in the company timezone. |
| Approvals               | `GET /leaves/pending`, `POST /leaves/{id}/approve`, `POST /leaves/{id}/reject`                                                                                     | Company Admin/HR receive company pending requests; Managers receive direct-report requests only. Approve/reject require a nonblank comment.                                                                                   |
| Scoped employee records | `GET /employees`, `GET /leaves/employee/{employeeId}`, `GET /leaves/balances/{employeeId}`, `GET /leaves/balances/{employeeId}/ledger`, `GET /leaves/{id}/history` | Manager employee choices are returned by the direct-report-scoped employee endpoint. Company Admin/HR employee choices are company-scoped. The backend validates every supplied ID.                                           |
| Policy administration   | `GET /leaves/policies`, `PUT /leaves/policies/{leaveType}`                                                                                                         | Company Admin and HR only. The leave types are fixed backend enums. Nonzero carry-forward expiry is rejected by the current service.                                                                                          |
| Balance administration  | `POST /leaves/balances/transactions`                                                                                                                               | Company Admin and HR only. Unpaid leave is excluded; backend validates employee status, active policy, transaction sign/type, allocation limits, carry-forward limits, and negative-balance rules.                            |

Pageable leave requests use `page`, `size`, and `sort`, with zero-based pages,
default size 20, and server cap 100. Request list sort fields are `startDate`,
`endDate`, `numberOfDays`, `status`, `createdAt`, and `id`; status-history
sorts by `actionAt`, `action`, `previousStatus`, `newStatus`, or `id`; ledger
sorts by `effectiveAt`, `transactionType`, `leaveType`, `deltaDays`, or `id`.
No leave search, status/date filter, company-wide all-status list, single
request GET, or calendar endpoint exists. See
[the verified leave contract audit](./LEAVE_MANAGEMENT_AUDIT.md) for request
fields, transitions, and known gaps.

## Phase 5 attendance endpoints

The attendance feature uses the shared Axios client and typed services in
`src/features/attendance/attendance-api.ts`. Successful payloads are runtime
validated against the audited envelope and DTOs. Read queries pass TanStack
Query cancellation signals; check-in, check-out, and correction mutations do
not retry automatically and invalidate attendance data after success. A 404
or 409 from check-in/out also refreshes server state because those responses can
indicate an already-changed attendance session.

| Workflow                 | Endpoints used                                                                                                                                   | Role/scope behavior                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Employee self-service    | `POST /attendance/check-in`, `POST /attendance/check-out`, `GET /attendance/open`, `GET /attendance/mine`, `GET /attendance/summary/monthly`     | Check-in/out bodies and the open-session request omit `employeeId`; the backend resolves the authenticated employee. History uses only the authenticated employee. |
| Daily records            | `GET /attendance/daily`                                                                                                                          | Company Admin and HR receive company-scoped rows; Managers receive authorized direct-report rows. Daily responses contain recorded rows only.                      |
| Employee history/actions | `GET /attendance/open`, `GET /attendance/employee`, `GET /attendance/summary/monthly`, `POST /attendance/check-in`, `POST /attendance/check-out` | Staff supply `employeeId`; backend authorization remains authoritative and Managers are restricted to direct reports.                                              |
| Corrections              | `POST /attendance/{id}/corrections`, `GET /attendance/{id}/corrections`                                                                          | Company Admin and HR only. Corrections are saved with a required reason and immutable backend audit history.                                                       |

Attendance dates use `YYYY-MM-DD`; timestamps are instants displayed in the
company's IANA timezone. Check-in returns `IN_PROGRESS`; checkout returns
`PRESENT` only for elapsed time strictly greater than three hours, otherwise
`ABSENT`. Attendance timestamps are truncated to microseconds before validation,
duration calculation, persistence, and correction auditing; sub-microsecond
differences do not affect status. Authorized corrections may explicitly use other completed statuses.
The backend remains authoritative; the correction form previews eligible
statuses and the interface does not infer absence from a missing daily row.
The monthly summary expects `inProgressDays`, and report groups expect
`inProgress`; coordinate deployment with the backend contract update. Older
historical rows retain their stored status until an authorized correction or
checkout. An open legacy `PRESENT` row can still be checked out; the backend
then calculates its final status from the elapsed duration.
The open-session endpoint returns the employee's open record regardless of its
attendance date or stored status, or `null` when none exists. The backend
rechecks state on every action. See the [attendance contract audit](./ATTENDANCE_MANAGEMENT_AUDIT.md)
for verified fields, status values, sorting, conflicts, and integration gaps.

## Reporting endpoints

The reporting feature uses the shared Axios client and cancellable TanStack
Query hooks in `src/features/reporting/`. The backend remains the authority for
tenant and manager direct-report scope; the frontend does not send a tenant
identifier or infer unsupported metrics.

| Report             | Endpoint                                               | Frontend behavior                                                                                             |
| ------------------ | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------- |
| Workforce summary  | `GET /reporting/workforce/summary`                     | Company Admin, HR, and Manager overview with current employee and department attribution                      |
| Joining trend      | `GET /reporting/workforce/joining-trend`               | Uses the selected date range and displays current mutable joining dates                                       |
| Attendance summary | `GET /reporting/attendance/summary`                    | Sends `groupBy=day`; displays recorded rows and does not infer absence from missing rows                      |
| Leave summary      | `GET /reporting/leave/summary`                         | Sends `groupBy=status`; displays returned status groups only                                                  |
| Upcoming leave     | `GET /reporting/leave/upcoming`                        | Displays backend-provided upcoming request/person counts                                                      |
| Pending leave      | `GET /reporting/leave/pending`                         | Requests pending metrics only for roles allowed to approve leave                                              |
| Export             | `GET /reporting/exports/{reportType}?format=csv\|xlsx` | Uses authenticated Blob requests with a 60-second timeout, sanitized server filenames, and object URL cleanup |

Workforce summary, employee directory, and pending leave exports omit date
filters and do not require a selected date range. Other export types use the
selected `from` and `to` dates. The backend enforces report permissions and
scope, export auditing, and row and byte limits.

Reports are available to Company Admin, HR, Manager, and Employee roles where
the backend permits the corresponding scope; Super Admin is not given a
tenant-reporting route. The UI explicitly labels current attribution and
leaves deferred metrics such as absenteeism, payroll-ready time, historical
department attribution, and approval turnaround unavailable until supported
backend contracts exist.

## Bulk employee import endpoints

The import feature (`/team/import`, Company Admin and HR only) uses typed
services in `src/features/employees/employee-imports-api.ts`. Uploads are sent
as `multipart/form-data` with a 120-second timeout; downloads reuse the shared
Blob helper in `src/lib/file-download.ts` (sanitized server filenames, object
URL cleanup). Files are checked client side for extension (`.csv`, `.xlsx`,
`.xls`), emptiness, and the backend-advertised size limit before upload; the
backend remains authoritative.

| Workflow       | Endpoint                                           | Frontend behavior                                                                                                                                                                                                                                            |
| -------------- | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Limits/columns | `GET /employees/imports/limits`                    | Drives the template column guide and the client-side size check.                                                                                                                                                                                             |
| Template       | `GET /employees/imports/template?format=csv\|xlsx` | Authenticated Blob download; the XLSX contains an Instructions sheet and the company's department names.                                                                                                                                                     |
| Preview        | `POST /employees/imports` (multipart `file`)       | Returns the staged import with `summary` counts and `rows[]` (status `VALID`/`INVALID`/`DUPLICATE`, `errors[]`, `warnings[]`). Nothing is written yet. File-level problems arrive as HTTP 400/413 with `fieldErrors.file`, which the page displays verbatim. |
| Confirm        | `POST /employees/imports/{id}/confirm`             | Body `{ mode: "ALL_OR_NOTHING" \| "VALID_ROWS_ONLY", provisionAccounts }`. A `200` with status `COMPLETED` or `REJECTED` (re-validation failed, nothing written); `409` for expired/finished imports. Success invalidates the `employees` query prefix.      |
| Error report   | `GET /employees/imports/{id}/error-report`         | CSV Blob download of rows that were not imported.                                                                                                                                                                                                            |
| History        | `GET /employees/imports?page=`                     | Audit listing without row detail (available to the client; not yet surfaced in the UI).                                                                                                                                                                      |

The upload limit is fetched from the backend and reflects its effective parser
and multipart limits. The page blocks file selection/upload if the limits call
fails instead of showing a potentially incorrect local fallback. The deployed
Azure ingress or any upstream proxy must allow the advertised file size plus
multipart framing overhead.

The confirmation dialog states how many rows will be created/skipped and
whether login accounts will be provisioned. Setup tokens are never part of the
import contract. Row-level results are rendered inline and paginated client side
(50 rows per page); previews expire after 24 hours on the backend, after which
the page asks for a fresh upload. See the backend `docs/employee-import/`
design and OpenAPI for validation codes.

`login` validates the success envelope and response fields at runtime before the token or user enters application state. `/auth/me` returns a role, not granular permission claims; the client uses the audited role matrix for UX and does not infer extra permissions. Activation/reset pages capture `/activate?token=...` and `/reset-password?token=...` in transient state and remove the token from the current URL. Backend email links use `WORKMARK_FRONTEND_BASE_URL`; configure it to the deployed frontend origin and ensure hosting logs redact the initial request query string. See [security hardening](./FRONTEND_SECURITY_HARDENING.md) and the backend repository's `docs/integration/BACKEND_IMPLEMENTATION_REPORT.md`.

## Errors and authorization

`ApiError` normalizes HTTP errors, network failures, and unknown errors into safe user-facing messages. HTTP 400 field errors are retained when the backend returns them; 401, 403, 429, and 5xx receive status-appropriate generic messages. A 401 from a request carrying the active Bearer token clears the session and query cache once; unauthenticated login 401 responses are treated as invalid credentials. A 403 does not erase the session. Authentication mutations are not retried.

Backend authorization and tenant filtering always decide access. Do not add tenant/company IDs to query keys or request parameters to select a tenant. Manager direct-report restrictions are enforced by the service and must not be bypassed client-side. Client role guards only restrict navigation and visible controls; they are not the security boundary.

The public frontend activation route is `/activate`, distinct from
`POST /api/v1/auth/activate`. The page accepts a transient query token or a
manually entered emailed token. It sends JSON `{ token, password }` without
the current session's Bearer token and validates the success envelope before
showing success. Login and password-recovery requests are likewise public and
do not carry the existing Bearer token; their 401 responses cannot clear an
unrelated session. Backend activation still enforces token expiry and password
policy.

## Query conventions

Use the shared `queryClient`, `queryKeys`, and `apiClient`. Keep queries cancellable by passing TanStack Query's `signal` to Axios. Mutations should use `retry: false` (default) and invalidate narrowly scoped keys after success. Leave mutations invalidate the resource prefix because status, balance, ledger, history, and dashboard data may all be affected; a 409 conflict also refreshes server state. Auth mutations use TanStack Query and sensitive query data is cleared on logout, successful session establishment, or terminal 401.

## Live integration verification

The opt-in Playwright live suite is run only with `npm run e2e:live`; it uses
`playwright.live.config.ts` and `e2e/live/`, separate from the mocked
`npm run e2e` suite and normal CI. The runner requires an explicit opt-in,
dedicated-test environment marker, test-data authorization marker, HTTPS
targets (local loopback HTTP is allowed), the exact `/api/v1` API prefix, and
distinct role credentials for all five roles. It rejects placeholder
`.invalid` URLs, disables retries/artifacts, and keeps TLS verification on.

The live tests cover documented `GET /actuator/health`, then UI login and
`GET /auth/me` for Super Admin, Company Admin, HR, Manager, and Employee. No
business data is mutated. Logout is intentionally omitted because the
backend invalidates all tokens for an account. Do not treat this smoke suite
as tenant-isolation or full workflow acceptance; see the [test plan](./LIVE_INTEGRATION_TEST_PLAN.md)
and [tenant verification matrix](./TENANT_ISOLATION_VERIFICATION.md).

`WORKMARK_LIVE_*` variables are consumed by the Playwright Node process, not
Vite, and are not loaded from a local env file. Inject them from an approved
secret manager. `.env.live.example` contains only sanitized variable names
and blocked placeholder `.invalid` targets. The local frontend's
`VITE_API_BASE_URL`, if used, must independently point to the same API
target. Never put passwords or tokens in `VITE_*` variables or test artifacts.

Current Phase 8 status: **blocked; no live integration requests were made**.
The [report](./LIVE_INTEGRATION_TEST_REPORT.md) records this as not executed,
not passed. The password-reset confirmation release gate remains open as
documented in the [backend security handoff](./BACKEND_SECURITY_HANDOFF.md).
