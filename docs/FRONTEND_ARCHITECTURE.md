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

The app implements the authentication foundation, role-specific dashboards, supported company/employee/department pages, and Phase 4 leave workflows. Attendance actions/corrections and other unsupported business workflows remain placeholders or read-only panels.

## Source organization

```text
src/
  app/                 App composition, route tree, placeholders and status pages
  components/
    layout/            Application and public layouts, header and navigation
    ui/                Reusable shadcn/ui-style primitives (Radix + Tailwind)
  config/              Environment and audited role-aware navigation config
  features/
    auth/              Auth pages, API contracts, in-memory session, guards and permissions
    companies/         Current-company profile and Super Admin onboarding
    dashboard/         Five role-specific, API-backed dashboards and read-only panels
    departments/       Company-scoped department listing and Admin/HR CRUD
    employees/         Directory, details, Admin/HR CRUD, and manager-scoped reads
    leaves/            Self-service, approvals, status history, policies, balances, and ledger
  lib/                 Shared helpers
  services/
    api/               Axios instance, error normalization and token adapter
    query/             Query client defaults and resource keys
  styles/              Global design tokens and responsive component styling
  test/                Vitest setup
  types/               Verified backend request/response types
```

Attendance workflows, reports, notifications, and unsupported platform views remain deferred. Do not scaffold guessed APIs merely to match a directory tree.

## UI and server state

- Local UI state belongs in component state/context; no Redux is needed.
- Backend state belongs in TanStack Query. Query keys identify resources/filters and deliberately do not accept tenant IDs. Feature service modules use the shared Axios client and receive query cancellation signals.
- `ApiResponse<T>` and `PageResponse<T>` model the audited backend envelope and pagination fields.
- The Axios client is the sole HTTP configuration point. Mutations disable automatic retries and invalidate only affected query keys.
- Leave DTOs are runtime-validated against the audited envelope and resource schemas. Mutations do not optimistically change leave state; successful changes and stale-state conflicts invalidate the shared leave query prefix, including dashboard reads.
- UI role checks use the backend role enum for navigation only. Every operation must handle backend authorization errors.

## Routing and roles

`ProtectedRoute` requires a memory session, `PublicRoute` keeps signed-in users out of public auth routes, and `PermissionGuard` checks explicit audited role sets. Successful login uses the backend `user.role` to enter `/workspace`, which dispatches to the corresponding role dashboard. Five role values are defined: `SUPER_ADMIN`, `COMPANY_ADMIN`, `HR`, `MANAGER`, and `EMPLOYEE`.

HR is not equivalent to Company Admin: HR may maintain employee/department records but cannot update the company profile. Manager employee, leave, and attendance results are scoped by backend services to authorized direct reports. Employee self-service data uses self endpoints and does not accept a client-supplied employee ID. Super Admin can onboard companies, but company list/history and general analytics/reporting APIs are absent; the dashboard states these gaps rather than fabricating data.

The `/leave` route is tenant-role guarded and dispatches to employee self-service or a staff workspace. Manager views use the backend's direct-report pending and employee-list scopes. Only HR and Company Admin see company policy and balance administration. The frontend hides unsupported actions for unknown request statuses and still relies on the backend for all final authorization and transition checks.

## API/auth lifecycle

The backend uses a Bearer access token with no refresh flow. `AuthProvider` owns user state while the module-scoped token store owns the access token. A 401 on a request using the active token clears auth state and query cache; guarded routes redirect to sign-in. Logout attempts the backend's account-wide invalidation endpoint, then clears local auth state and sensitive cache even if the request fails.

For details, see [API integration](./API_INTEGRATION.md) and [authentication implementation](./AUTHENTICATION_IMPLEMENTATION.md).
