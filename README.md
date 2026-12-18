# WorkMark frontend

The WorkMark frontend is a React + TypeScript application for the existing WorkMark backend. Phases 1–3 provide the responsive shell, authentication/authorization, role dashboards, and supported core administration pages. Phase 4 adds audited leave workflows; Phase 5 adds role-scoped attendance self-service and administration; Phase 6 adds only backend-supported account and company administration workflows.

## Requirements

- Node.js 22 (local validation uses Node 22.17)
- npm 10+
- Access to the WorkMark backend for live end-to-end integration checks

## Setup

```powershell
npm ci
Copy-Item .env.example .env
```

Set `VITE_API_BASE_URL` in `.env` to the backend origin and API prefix for your environment, for example `http://localhost:8080/api/v1`. Production builds require an absolute HTTPS URL at the exact `/api/v1` path and an independently matching `EXPECTED_API_ORIGIN`. `VITE_PASSWORD_RESET_ENABLED` defaults to `false`; reset confirmation remains unavailable until the deployed backend release has passed its production-readiness checks and an authorized release owner explicitly sets it to `true`. These Vite variables are public build-time configuration, not secrets. Changing them requires a new frontend build. Never put credentials, JWT signing keys, SMTP/database passwords, or other secrets in `VITE_*` variables.

Vite does not load `.env.example` directly. Alternatively, set the value in
the ignored `.env.local` file; it takes precedence over `.env`. Include
`/api/v1` exactly once and restart the Vite server after changing environment
files. An empty development URL sends requests to the frontend origin, where
no API proxy is configured. For a cross-origin API, the backend must allow the
exact frontend origin (including scheme and port) through CORS.

## Commands

```powershell
npm run dev
npm run lint
npm run typecheck
npm run format:check
npm run test
npm run e2e
npm run build
```

`npm run e2e` launches the Vite development server and runs Playwright in Chromium. Install the browser once with `npx playwright install chromium` if it is not already available.
`npm run e2e:live` is a separate, explicitly authorized suite; it is excluded
from default tests and CI. It fails before browser/network activity unless a
dedicated test environment, all five role accounts, and explicit test-data
authorization are configured. See the [live test plan](./docs/LIVE_INTEGRATION_TEST_PLAN.md).

## Current implementation

- React, TypeScript strict mode, Vite, Tailwind CSS v4 and shadcn/ui-compatible components using Radix UI primitives.
- React Router route groups with protected/public routing, five-role dashboard dispatch, and role-guarded employee/department/company pages.
- Role-aware navigation built from the backend's five exact roles: Super Admin, Company Admin, HR, Manager, and Employee. HR is distinct from Company Admin.
- Axios client with centralized base URL, timeout, in-memory bearer-token injection, safe API errors, cancellation support through Axios request signals, and terminal authenticated 401 session clearing. Password-reset requests are explicitly public and never attach an existing JWT.
- Route pages and role dashboards are lazy-loaded with accessible loading and chunk-recovery states. The shell includes a skip-to-main link and keyboard-operable mobile navigation.
- TanStack Query client and centralized resource query keys.
- Authentication services use the audited `/auth/login`, `/auth/me`, `/auth/logout`, `/auth/password-reset/request`, `/auth/password-reset/confirm`, and `/auth/activate` contracts. Reset intake accepts the backend's generic asynchronous `202` acknowledgement; this does not prove email delivery. Requests are not automatically retried or polled. Reset confirmation uses the `{token,newPassword}` DTO, is guarded by the fail-closed `VITE_PASSWORD_RESET_ENABLED` release flag, clears local authentication and query state on success, and never logs the user in automatically. No refresh flow is implemented.
- Five API-backed role dashboards. Employee data uses self endpoints; manager data uses endpoints whose results the backend scopes to authorized direct reports; HR and Company Admin views remain separate.
- Supported employee directory, details, create/update/status operations, company-scoped department management, company profile view/update for Company Admin, and Super Admin company onboarding.
- Bulk employee import for Company Admin/HR (`/team/import`): template download, drag-and-drop CSV/XLSX/XLS upload, server-side validation preview with row-level errors and duplicate detection, all-or-nothing or valid-rows-only confirmation, optional login-account provisioning, result summary, error-report download, and directory refresh. See the [user guide](./docs/EMPLOYEE_BULK_IMPORT_USER_GUIDE.md).
- Selective administration workflows: HR/Manager account provisioning for Company Admin, employee login creation for Company Admin/HR, current-account and password management for all roles, and company status actions limited to the successful onboarding response.
- Company timezone changes validate an IANA-compatible identifier, require confirmation, and invalidate attendance data. Account-creation responses omit setup tokens before they enter UI state.
- Role-specific leave experiences: employees apply for and review their own leave; managers review direct-report requests; HR and Company Admin review company requests and administer supported leave policies and balance transactions.
- Leave requests, status history, balances, policies, and ledger entries use verified backend contracts, server pagination/sorting, and shared query invalidation. Super Admin has no tenant leave access.
- Role-scoped attendance pages: employee self-service check-in/out and history; company/HR/manager daily and authorized employee history; Company Admin/HR-only corrections with immutable audit history.
- Attendance uses backend timestamps and company-local date boundaries. Mutations do not auto-retry; missing daily rows are not treated as absence, and no company-wide attendance analytics are fabricated.
- Dashboards use only returned API data. The frontend does not show general analytics, fake statistics, fabricated activity, company lists, or company status history.
- Shared accessible form, table, dialog, dropdown, tooltip, status, loading, empty, error, and toast primitives.
- Vitest + React Testing Library unit tests and Playwright browser smoke tests.

## Security and backend boundaries

The backend remains authoritative for authorization and tenant scope. Manager employee, leave, and attendance data is limited by backend service scope; frontend guards only shape navigation and UX. HR does not inherit Company Admin-only company-profile editing. Leave days are inclusive calendar days; the backend does not model weekends, holidays, or half-days. Policy and balance limits are enforced by the backend. Attendance has no dedicated open-session read, schedule, policy, regularization/approval flow, or company aggregate endpoint.

The backend uses Bearer access tokens and has no refresh-token endpoint or HttpOnly-cookie contract. Access tokens remain in memory; reloading the page ends the session and requires sign-in again. Activation and reset action tokens are captured in transient component memory and removed from the URL with history replacement; passwords and reset tokens are not placed in query caches or browser storage. Deployment must enforce HTTPS, no-referrer/no-store headers, query-string log redaction, and no third-party tracking on callback pages. Reset confirmation is production-capable but remains disabled by default until the compatible backend is deployed and verified; client validation is for usability and does not replace backend policy enforcement. There is no account directory/status endpoint, so account reactivation and invitation resend are not exposed. See [known limitations](./docs/KNOWN_LIMITATIONS.md), the [security hardening register](./docs/FRONTEND_SECURITY_HARDENING.md), and the [backend security handoff](./docs/BACKEND_SECURITY_HANDOFF.md).

Live integration verification is currently **blocked**: no approved target,
role credentials, isolated test tenants, or explicit test-data authorization
were provided. No live requests were made. See the [Phase 8 report](./docs/LIVE_INTEGRATION_TEST_REPORT.md)
and [release acceptance matrix](./docs/RELEASE_ACCEPTANCE_MATRIX.md).

The backend audit and Phase 6 administration artifacts are in `docs/`. Read [frontend architecture](./docs/FRONTEND_ARCHITECTURE.md), [API integration](./docs/API_INTEGRATION.md), [backend/frontend coverage matrix](./docs/BACKEND_FRONTEND_COVERAGE_MATRIX.md), [administration audit](./docs/ADMINISTRATION_MANAGEMENT_AUDIT.md), [leave management audit](./docs/LEAVE_MANAGEMENT_AUDIT.md), [leave implementation](./docs/LEAVE_MANAGEMENT_IMPLEMENTATION.md), [attendance contract audit](./docs/ATTENDANCE_MANAGEMENT_AUDIT.md), [known limitations](./docs/KNOWN_LIMITATIONS.md), [authentication implementation](./docs/AUTHENTICATION_IMPLEMENTATION.md), [accessibility verification](./docs/FRONTEND_ACCESSIBILITY.md), [performance notes](./docs/FRONTEND_PERFORMANCE.md), and [deployment readiness](./docs/DEPLOYMENT_READINESS.md) before extending these areas.

## Repository status

This frontend is maintained in the `rajneesh-sys/Workmark-UI-proj`
repository. Production deployments are gated by frontend validation and
browser tests; pull requests do not create Azure preview deployments.
