# WorkMark frontend integration gaps and proposed map

**Audit date:** 2026-12-05  
**Status:** Backend contract findings from Phase 0 remain authoritative. Phase 1 is approved and establishes only the frontend foundation; business integration gaps remain open.

## Proposed frontend-to-backend integration map

| Frontend capability | Existing backend contract | Current integration status / constraint |
|---|---|---|
| Login/current-user/logout | `POST /auth/login`, `GET /auth/me`, `POST /auth/logout` | Directly integrable with Bearer access token; no refresh endpoint. Logout invalidates all tokens for account. |
| Account activation | `POST /auth/activate` | Supported; token is delivered by backend in production, not returned in the production onboarding response. Link format/redirect contract is not defined by the API. |
| Forgot/reset password | `POST /auth/password-reset/request`, `POST /auth/password-reset/confirm` | Generic request flow is integrated. Confirmation has `@Valid` in current controller source, but binding-level regression coverage was not found; frontend confirmation stays development-only pending independent verification. Production email/token link is backend-operated. |
| Super Admin onboarding | `POST /companies` | Can create a company and first admin only. No company listing, company detail, onboarding queue, status-history read, or platform dashboard APIs. |
| Company Admin profile/settings | `GET /companies/me`, `PUT /companies/me` | Company profile and timezone supported. Only Company Admin can update. |
| Employee directory/admin | `/employees` list/detail/create/update/status and `/auth/employee-account` | Supported for Admin/HR; manager sees direct reports; employee self details via `/employees/me`. Employee creation and login creation are separate operations. |
| HR/Manager invitations | `POST /auth/company-account` | Company Admin only; role restricted to HR/Manager with distinct request requirements. Setup token TTL for this flow differs from activation TTL. |
| Department management | `/departments` | Admin/HR writes; Manager read; no department hierarchy. |
| Leave self-service/review | `/leaves`, `/leaves/employee/{employeeId}`, `/leaves/mine`, `/leaves/pending`, action/history endpoints | Core application/review supported. Respect role/data scopes, inclusive day counts, required comments, pagination, and paid-balance requirements. |
| Leave policies/balances | `/leaves/policies`, `/leaves/balances/**`, `/leaves/balances/transactions` | Admin/HR can manage. Carry-forward expiry must be zero; unpaid leave is not ledger-backed. |
| Leave calendar | Authorized leave list endpoints | No calendar endpoint or calendar policy exists. Possible client-side view only after determining range/paging/status behavior; do not imply holidays/half-days are computed. |
| Attendance actions | `/attendance/check-in`, `/attendance/check-out` | Supported with server timestamps and tenant timezone. Not GPS, biometric, or device-integrated. |
| Attendance views | `/attendance/daily`, `/attendance/employee`, `/attendance/mine`, `/attendance/summary/monthly` | Supported only at row/one-employee-month level; no company analytics aggregation. |
| Attendance correction/audit | `/attendance/{id}/corrections` POST/GET | Admin/HR only, required correction reason; corrections have immutable before/after audit records. |
| Company lifecycle/history | `POST /companies`, `PATCH /companies/{id}/status` | Lifecycle action supported for Super Admin; history table is write-only via API, so no status-history UI can be backed. |
| Dashboards/reports/notifications | No dashboard aggregates, general analytics, reports/exports, or notification feed. Existing employee, department, leave, attendance, and company read endpoints can back limited role dashboards. | Phase 3 may display only values/records returned by those scoped endpoints. Defer aggregate analytics and notifications; never ship fabricated production figures. |

## Integration gaps requiring product/backend decisions

1. **Super Admin product cannot be completed from current APIs.** Need company list/detail, lifecycle history reads, platform counts/analytics, and a defined page/filter/sort contract if those screens are required.
2. **Dashboard data is not available.** There are no company/role dashboard aggregates, leave analytics, employee statistics, reports/exports, or notification APIs. Actuator metrics is operational telemetry, not a user-facing analytics contract.
3. **No refresh or cookie session contract.** Current auth is Bearer JWT only. A secure default is in-memory token state with reauthentication after reload; persistent sessions require a conscious security/product decision or backend session support.
4. **Activation/reset URL contract is missing.** Backend sends email in staging/production but does not define frontend callback URLs, link format, allowed redirect targets, or frontend origin properties. Coordinate email templates and deployed frontend URL before implementing those screens.
5. **Account-setup token TTL is inconsistent by flow.** Onboarding and employee account use activation TTL (default 24h); HR/manager account setup uses password-reset TTL (default 30m). UX copy and expiry behavior must reflect actual endpoint response/configuration or be normalized by backend.
6. **Reset request-validation verification.** The current controller source includes `@Valid`, but no controller/API regression test was found for request binding. Backend owners should verify invalid/missing fields return HTTP 400 before production reset confirmation is enabled.
7. **No company-switching API.** Frontend must not offer tenant switching or pass a tenant selector.
8. **No employee account role/permission detail endpoint.** `/auth/me` returns the single role enum; there are no granular permission claims or configurable permission APIs. Use the audited role matrix for UX only, while deferring authorization to the backend.
9. **Company lifecycle history is persisted but unreadable.** A screen requires a backend GET contract with tenant/platform authorization and response/pagination details.
10. **UI validation should reflect, not replace, server rules.** For example, leave balance availability/policy, overlap, active employee state, manager scope, and unique values are server-enforced and can change between client reads.
11. **CORS must be configured at deployment.** Backend allowlist defaults empty. Add exact production/static-web-app origin and explicitly approved local development origins to `CORS_ALLOWED_ORIGINS`; credentials are disabled.
12. **No notification feed.** Outbox email delivery does not provide a user notification center or delivery status API.

## Recommended frontend architecture after approval

- React + TypeScript + Vite with feature-based modules for `auth`, `companies`, `employees`, `departments`, `leave`, and `attendance`; keep shared API contracts, route guards, layout, and UI primitives separate.
- Central Axios client with one configured `VITE_API_BASE_URL`, `Authorization` injection from in-memory auth state, typed response envelopes, centralized safe API error mapping, and cancellation signals.
- TanStack Query for server state, explicit query keys by resource/filter (never tenant ID), stale/loading/error states, and mutation invalidation. Do not retry 401/403 or mutations indiscriminately.
- React Hook Form + Zod for UX validation of verified DTO fields only. Backend response is authoritative for stateful and authorization rules.
- Role-aware navigation from `/auth/me`, covering the actual five roles including `HR`. Guards improve UX only.
- An accessible responsive shell and reusable form/table/dialog/empty/error/loading components. Read-only dashboard panels may use verified scoped endpoints; charts, aggregates, and notifications wait for suitable APIs.
- Authentication defaults to volatile memory-only Bearer token state because no refresh or HttpOnly-cookie flow exists. Explicitly document reload sign-in behavior.
- Keep any test fixtures isolated to test code; no mock adapter or fake dashboard data in production paths.

## Phase 1 boundary

The Phase 1 foundation adds app configuration, shared UI/layout, placeholder routing, role-aware UX guards, typed API plumbing, and test/build infrastructure. It does not close any backend integration gap above or implement a business module. Changes to backend contracts require updating this audit before integration.
