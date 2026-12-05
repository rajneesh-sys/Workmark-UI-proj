# API integration foundation

## Configuration

`VITE_API_BASE_URL` is the single API base URL setting. Copy `.env.example` to `.env` and set the backend origin and `/api/v1` prefix for the environment. Vite variables are public build-time values; only non-secret routing configuration belongs there.

`src/services/api/api-client.ts` exports the Axios instance with a 15-second timeout and JSON accept header. Axios request cancellation uses the standard `AbortSignal` request option. Use this instance for all backend requests; do not create feature-specific Axios clients or duplicate endpoint/base URL strings in components.

## Contracts

`src/types/api.ts` includes the shared response/page envelopes and verified auth/company/employee/department/leave/attendance request and response contracts. The backend wraps successful payloads as `{ success, message, data, timestamp }`. Paged collections use `PageResponse<T>`.

Backend routes are under `/api/v1`. Detailed endpoint paths, roles, validation, sorting, and tenant behavior are recorded in [BACKEND_API_INVENTORY.md](./BACKEND_API_INVENTORY.md). No endpoint not listed there is implemented or assumed by the foundation.

## Authentication endpoints

The auth service uses only verified backend endpoints:

| Method and path (relative to `/api/v1`) | Contract                                                     |
| --------------------------------------- | ------------------------------------------------------------ |
| `POST /auth/login`                      | `{ email, password }` → `ApiResponse<AuthResponse>`          |
| `GET /auth/me`                          | Authenticated current-user view with the backend role        |
| `POST /auth/logout`                     | Authenticated; invalidates all access tokens for the account |
| `POST /auth/password-reset/request`     | `{ email }` → generic HTTP 202 response                      |
| `POST /auth/password-reset/confirm`     | `{ token, newPassword }` → no payload                        |
| `POST /auth/activate`                   | `{ token, password }` → no payload                           |

## Phase 3 business endpoints

Feature services are under `src/features/*/*-api.ts`; API requests do not live in presentation components. Every endpoint is relative to the configured `/api/v1` prefix.

| Feature                    | Endpoints used                                                                                                                                    | Role/scope behavior                                                                                                                                                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Current company            | `GET /companies/me`, `PUT /companies/me`                                                                                                          | All tenant roles may read the authenticated company; only Company Admin may update it.                                                                                               |
| Company onboarding         | `POST /companies`                                                                                                                                 | Super Admin only. Response setup tokens are not displayed or placed in URLs.                                                                                                         |
| Employee management        | `GET /employees`, `GET /employees/{id}`, `GET /employees/me`, `POST /employees`, `PUT /employees/{id}`, `PATCH /employees/{id}/status?status=...` | Directory list/detail results are company-scoped for Admin/HR and direct-report-scoped for Manager. Employee self view uses `/employees/me`. Create/update/status are Admin/HR only. |
| Departments                | `GET /departments`, `GET /departments/{id}`, `POST /departments`, `PUT /departments/{id}`, `DELETE /departments/{id}`                             | Company-scoped. Manager read only; Admin/HR may create/update/delete.                                                                                                                |
| Employee dashboard         | `GET /leaves/mine`, `GET /leaves/balances/mine`, `GET /attendance/mine?from=&to=`                                                                 | Current employee only; no client-supplied employee ID.                                                                                                                               |
| Manager/Admin/HR dashboard | `GET /employees`, `GET /leaves/pending`, `GET /attendance/daily?date=`                                                                            | Manager scope is enforced by backend services; Admin/HR endpoints are company-scoped. These dashboard panels are read only.                                                          |

Employee list search supports the audited `search` parameter and pagination/sort fields. Department list uses only supported pagination/sort parameters. The client does not send tenant IDs. Employee creation/update includes only the audited `EmployeeRequest` fields. Employee creation does not create a login account.

`login` validates the success envelope and response fields at runtime before the token or user enters application state. `/auth/me` returns a role, not granular permission claims; the client uses the audited role matrix for UX and does not infer extra permissions. Activation/reset pages read the action token from a `?token=` query parameter as a frontend callback convention; the backend does not define the email link format, so deployment/email templates must be coordinated.

## Errors and authorization

`ApiError` normalizes HTTP errors, network failures, and unknown errors into safe user-facing messages. HTTP 400 field errors are retained when the backend returns them; 401, 403, 429, and 5xx receive status-appropriate generic messages. A 401 from a request carrying the active Bearer token clears the session and query cache once; unauthenticated login 401 responses are treated as invalid credentials. A 403 does not erase the session. Authentication mutations are not retried.

Backend authorization and tenant filtering always decide access. Do not add tenant/company IDs to query keys or request parameters to select a tenant. Manager direct-report restrictions are enforced by the service and must not be bypassed client-side. Client role guards only restrict navigation and visible controls; they are not the security boundary.

## Query conventions

Use the shared `queryClient`, `queryKeys`, and `apiClient`. Keep queries cancellable by passing TanStack Query's `signal` to Axios. Mutations should use `retry: false` (default) and invalidate narrowly scoped keys after success. Auth mutations use TanStack Query and sensitive query data is cleared on logout, successful session establishment, or terminal 401.
