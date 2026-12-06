# Frontend architecture

## Runtime shape

```text
main.tsx
└── App
    ├── QueryClientProvider
    ├── AuthProvider
    ├── TooltipProvider
    ├── ToastProvider
    └── React Router
        ├── public auth layout
        └── protected application shell
```

The app implements the authentication foundation, role-specific dashboards,
supported company/employee/department pages, Phase 4 leave workflows, audited
Phase 5 attendance workflows, and selective Phase 6 account/administration
operations.

## Source organization

```text
src/
  app/                 App composition, route tree, lazy-load boundaries and status pages
  components/
    layout/            Application and public layouts, header and navigation
    ui/                Reusable shadcn/ui-style primitives (Radix + Tailwind)
  config/              Environment and audited role-aware navigation config
  features/
    accounts/          Current account, password change, and Company Admin provisioning
    auth/              Auth pages, API contracts, in-memory session, guards and permissions
    companies/         Current-company profile and Super Admin onboarding/status
    dashboard/         Five role-specific, API-backed dashboards and read-only panels
    departments/       Company-scoped department listing and Admin/HR CRUD
    employees/         Directory, details, Admin/HR CRUD, and manager-scoped reads
    leaves/            Self-service, approvals, status history, policies, balances, and ledger
    attendance/        Self-service, scoped daily/employee history, check-in/out, and HR/Admin corrections
  lib/                 Shared helpers
  services/
    api/               Axios instance, error normalization and token adapter
    query/             Query client defaults and resource keys
  styles/              Global design tokens and responsive component styling
  test/                Vitest setup
  types/               Verified backend request/response types
```

Reports, notifications, and unsupported platform views remain deferred. Do not
scaffold guessed APIs merely to match a directory tree.

## UI and server state

- Local UI state belongs in component state/context; no Redux is needed.
- Backend state belongs in TanStack Query. Query keys identify resources/filters and deliberately do not accept tenant IDs. Feature service modules use the shared Axios client and receive query cancellation signals.
- `ApiResponse<T>` and `PageResponse<T>` model the audited backend envelope and pagination fields.
- The Axios client is the sole HTTP configuration point. Mutations disable automatic retries and invalidate only affected query keys.
- Leave DTOs are runtime-validated against the audited envelope and resource schemas. Mutations do not optimistically change leave state; successful changes and stale-state conflicts invalidate the shared leave query prefix, including dashboard reads.
- Attendance responses are runtime-validated and use the shared attendance query key prefix. Mutations do not retry and invalidate attendance queries after success or a 404/409 state conflict.
- Attendance dates are company-local and instants are formatted in the company timezone. Employee self-service uses `/attendance/mine` without an employee ID; staff selectors use employees returned by the backend's role-scoped directory. Missing daily rows are not absence data.
- UI role checks use the backend role enum for navigation only. Every operation must handle backend authorization errors.

## Routing and roles

Feature route pages and role dashboards are loaded lazily. `RouteLoadingFallback`
provides a status announcement while chunks load and a reload action if a chunk
fails. This keeps unrelated feature modules out of the initial route bundle.

`ProtectedRoute` requires a memory session, `PublicRoute` keeps signed-in users out of login and recovery routes, and `PermissionGuard` checks explicit audited role sets. The `/activate` route is accessible with or without an existing session. Successful login uses the backend `user.role` to enter `/workspace`, which dispatches to the corresponding role dashboard. Five role values are defined: `SUPER_ADMIN`, `COMPANY_ADMIN`, `HR`, `MANAGER`, and `EMPLOYEE`.

HR is not equivalent to Company Admin: HR may create employee accounts but cannot create HR/Manager accounts, reactivate accounts, or update the company profile. Company Admin alone may provision HR/Manager accounts. Manager employee, leave, and attendance results are scoped by backend services to authorized direct reports. Employee self-service data uses self endpoints and does not accept a client-supplied employee ID. Super Admin has a dedicated company directory, summary, details/history, reasoned lifecycle transitions, and eligible administrator activation resend. General analytics/reporting beyond the supported company summary remains unavailable.

The shared `/account` route obtains identity from `/auth/me` and supports the
verified password-change endpoint. A successful password change invalidates
all backend tokens, clears local authentication and query cache, and requires
sign-in again. Account activation status, invitation history/resend, and
account reactivation are not presented because the backend has no account
lookup/status endpoint.

The `/company/accounts` route is Company Admin-only, while employee login
creation is available to Company Admin/HR from an active employee detail
record. New account setup tokens are stripped by the API service. The
`/leave` and `/attendance` routes are tenant-role guarded. Leave dispatches
to employee self-service or a staff workspace. Attendance dispatches to
employee self-service or scoped staff views; only Company Admin/HR can correct
records or read correction history. Manager results are limited to authorized
direct reports by backend services. The frontend hides unsupported actions for
unknown statuses and relies on the backend for final authorization.

## API/auth lifecycle

The backend uses a Bearer access token with no refresh flow. `AuthProvider` owns user state while the module-scoped token store owns the access token. A 401 on a request using the active token clears auth state and query cache; guarded routes redirect to sign-in. Logout attempts the backend's account-wide invalidation endpoint, then clears local auth state and sensitive cache even if the request fails.

The shared Axios client rejects requests before dispatch when production API
configuration is missing, malformed, credential-bearing, or not HTTPS.
Development may use an empty base URL or local HTTP. Activation/reset callback
tokens are retained only in transient component state and removed from the
address bar with replace navigation; deployment log redaction is still
required because the initial document request contains the query string.

For details, see [API integration](./API_INTEGRATION.md), [authentication implementation](./AUTHENTICATION_IMPLEMENTATION.md), [accessibility verification](./FRONTEND_ACCESSIBILITY.md), and [security hardening](./FRONTEND_SECURITY_HARDENING.md).
