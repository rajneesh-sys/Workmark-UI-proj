# Phase 6 administration implementation report

## Delivered workflows

- **Employee account creation:** Company Admin and HR can create a fixed
  Employee login from an active, authorized employee detail. The backend
  rechecks employee status, company ownership, and duplicate email.
- **Company account provisioning:** The Company Admin-only page creates HR
  accounts with name/email or Manager accounts linked to an active employee
  selected from the existing company-scoped, searchable, paginated employee
  directory. Only the backend-supported roles are offered.
- **Account settings:** All authenticated roles can view the limited identity
  returned by `GET /auth/me` and change their password using
  `POST /auth/password`. Success clears the in-memory token, user context, and
  TanStack Query cache; the user must sign in again.
- **Platform companies:** Super Admin can search/filter/page/sort the backend
  directory, inspect administrator activation status and lifecycle history,
  resend eligible setup email, and perform reasoned suspend/reactivate/archive/
  restore transitions. Restoring returns the company to Suspended.
- **Company timezone:** Company Admin profile updates validate an
  IANA-compatible timezone, explain the attendance effect, require
  confirmation when the timezone changes, and invalidate company and
  attendance query caches.

## Integrated backend endpoints

- `GET /auth/me`
- `POST /auth/password`
- `POST /auth/employee-account`
- `POST /auth/company-account`
- `POST /companies` (existing onboarding; response ID retained for the
  narrowly scoped status action)
- `GET /companies`, `/companies/summary`, `/companies/{id}`, and
  `/companies/{id}/history`
- `POST /companies/{id}/suspend|reactivate|archive|restore`
- `POST /companies/{id}/admin/activation/resend`
- `PATCH /companies/{id}/status?status=...&reason=...` (legacy onboarding
  confirmation action)
- `GET /companies/me` and `PUT /companies/me`
- `GET /employees` for Company Admin manager-account candidate selection

All requests use the shared Axios client. New account responses are runtime
validated and reduced to the returned user identity/role. Optional setup
tokens are discarded and never enter page/query state, browser storage, logs,
or notifications. No new endpoint or backend source change was added.

## Authorization and tenant handling

- Navigation exposes account provisioning to Company Admin only. HR can create
  Employee logins but cannot create HR/Manager accounts, reactivate accounts,
  or edit company profile.
- Employee account creation is available to Company Admin/HR only and only
  while the returned employee record is active.
- Manager account candidates come from the backend's Company Admin-scoped
  employee list; the backend remains responsible for confirming tenant,
  status, and email.
- No tenant ID is sent to scope requests. Company profile calls use the
  authenticated tenant. The status action uses only the ID returned by the
  current onboarding operation.
- Frontend guards shape UX; backend authorization remains authoritative.

## Tests and quality gates

| Command                | Result                       |
| ---------------------- | ---------------------------- |
| `npm run lint`         | Passed                       |
| `npm run typecheck`    | Passed                       |
| `npm run format:check` | Passed                       |
| `npm run test`         | Passed — 22 files, 102 tests |
| `npm run e2e`          | Passed — 7 Playwright tests  |
| `npm run build`        | Passed                       |

Automated frontend tests use isolated API mocks. No live backend integration
was performed or claimed.

## Bundle-size comparison

| Production main JavaScript chunk |                Raw |              Gzip |
| -------------------------------- | -----------------: | ----------------: |
| Phase 5 baseline                 |          588.30 kB |         174.76 kB |
| Phase 6 build                    |          620.52 kB |         184.44 kB |
| Change                           | +32.22 kB (+5.48%) | +9.68 kB (+5.54%) |

The Phase 6 build also emitted a 99.56 kB UI vendor chunk (35.04 kB gzip),
96.69 kB router vendor (32.67 kB gzip), and 44.71 kB query vendor (13.73 kB
gzip). Vite continues to warn that the main chunk exceeds its 500 kB advisory
threshold. The build also prints existing Zod dependency annotation warnings;
neither warning causes the build to fail.

## Documentation and files

- Added [backend/frontend coverage matrix](./BACKEND_FRONTEND_COVERAGE_MATRIX.md)
  and [administration audit](./ADMINISTRATION_MANAGEMENT_AUDIT.md).
- Updated README, frontend architecture, API integration, known limitations,
  authentication, RBAC, and integration-gap documentation.
- Added `src/features/accounts/` API services, account settings, Company Admin
  provisioning page, and focused tests.
- Updated company onboarding/profile and employee detail workflows, route and
  role-aware navigation, API types, and the auth API cancellation signal.

## Remaining backend dependencies

- No account list/detail/status API exists; safe account reactivation cannot
  be discovered. Invitation resend/history and generic role changes are also
  unavailable.
- Setup tokens can be returned by development/test account creation. The
  frontend intentionally omits them; non-production setup delivery must be
  coordinated with backend delivery/configuration.
- Company listing/details/history and general analytics/reporting remain
  unsupported.
- Password-reset confirmation remains gated pending independent
  backend/controller-level validation verification. Frontend validation does
  not remediate that issue.
