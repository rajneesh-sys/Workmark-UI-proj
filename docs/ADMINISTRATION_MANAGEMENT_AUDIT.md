# Administration and account-management audit

**Audit scope:** Existing WorkMark frontend and corresponding backend
controllers, services, DTOs, security rules, and tests, reviewed for Phase 6.
The backend is authoritative. No backend code is modified by this phase.

## Verified administration capabilities

### Accounts

- `POST /auth/employee-account` is available to Company Admin and HR. It
  requires an active employee in the authenticated company and refuses a
  duplicate login email. It creates a fixed Employee role; employee creation
  does not create this login automatically.
- `POST /auth/company-account` is Company Admin only and accepts only HR or
  Manager. HR requires display name/email and cannot be linked to an employee.
  A Manager account requires an active in-company employee and uses that
  employee's email. The account-setup token lifetime currently uses the
  password-reset TTL (default 30 minutes).
- Both creation responses include account identity and can include a
  development/test setup token. The frontend must omit that token from its
  parsed result and must not persist it, log it, or put it in notifications.
  Production/staging delivery is backend-owned.
- `GET /auth/me` returns only `id`, `companyId`, `employeeId`, `email`, and
  `role`. It does not expose a display name, account activation state, or
  linked employee profile fields.
- `POST /auth/password` changes the authenticated account password and
  invalidates every token for that account. The frontend must clear the
  in-memory session and query cache, then require a fresh login.
- `POST /auth/accounts/{accountId}/reactivate` is Company Admin only. It
  requires a known current-company account ID, an existing password, no
  pending activation token, and an active linked employee. No account list,
  account detail, or status endpoint exists, so the frontend cannot safely
  discover eligible accounts to reactivate. Do not infer login status from
  employee status.
- Employee deactivation deactivates linked user accounts. Employee
  reactivation does not restore those accounts. No invitation resend, account
  history, arbitrary account role change, or self-service account deactivation
  endpoint exists.

### Company lifecycle and profile

- Super Admin can onboard a company using `POST /companies`; the response
  includes the newly created company ID. A new `Company` starts `ACTIVE`.
- Super Admin can list/search/filter/paginate/sort companies, read company
  details and lifecycle history, and read backend-derived summary counts
  through the platform company APIs in the Phase 8 handoff.
- Explicit suspend/reactivate/archive/restore operations require a reason and
  write immutable history. Restore always returns to Suspended; legacy status
  responses use `INACTIVE` to represent the directory's `SUSPENDED` state.
- Eligible pending administrators can receive a new setup email through the
  authenticated resend operation. The response never exposes the raw token.
- Company Admin alone may update the authenticated company's profile.
  `timeZoneId` is optional at the backend and must be a valid Java
  `ZoneId`. Attendance dates use this company timezone. Changing it affects
  subsequent date interpretation; it does not rewrite historical attendance
  records.
- HR may read the company profile but cannot update it. HR does not inherit
  Company Admin-only account creation or company-profile permissions.

### Other administration APIs

- Employee create/update/status and department create/update/delete are
  available to Company Admin and HR, with tenant-bound references.
- Employee directories and details are company-wide for Company Admin/HR;
  managers see only backend-authorized direct reports. Employee self-service
  uses the authenticated linked employee.
- Existing leave and attendance administration uses audited role/scope
  checks. The monthly attendance summary is one employee/month, not general
  analytics.
- Super Admin company counts are supported only by the explicit
  `GET /companies/summary` endpoint. General analytics/reporting remains
  unsupported; Actuator metrics are infrastructure diagnostics and are not
  treated as product reporting.

## Implementation decisions

1. Add a Company Admin account-provisioning page supporting only HR and
   Manager roles. Manager selection uses the existing company-scoped employee
   search/page API and only active employees are selectable. The request uses
   the exact backend request shapes.
2. Add an employee-login action to active employee details for Company Admin
   and HR. The action creates only the linked Employee role.
3. Use a sanitized response contract for both account-creation operations so
   setup tokens do not enter component/query state.
4. Replace the `/account` placeholder with current-account details from
   `/auth/me` and a password-change form. On success, clear the in-memory
   token and sensitive query cache and require a new login.
5. Add a confirmation-backed company status action only in the successful
   onboarding result view, using only the company ID returned by that
   operation. Do not add a company directory or arbitrary ID input.
6. Validate Company Admin timezone values as IANA-compatible browser timezone
   identifiers. Confirm an actual timezone change, explain its attendance
   impact, then invalidate company and attendance query caches.
7. Leave account reactivation undiscoverable, invitation resend/history and
   account status hidden, and unsupported company/reporting screens absent.
   Surface API conflict/authorization errors without client-side guesses.

## Security and UX invariants

- Backend roles are exactly Super Admin, Company Admin, HR, Manager, and
  Employee. HR is not treated as Company Admin.
- No tenant/company ID is supplied to scope tenant API requests. The backend
  derives company scope from the bearer-authenticated account.
- Manager employee selection and data remain limited to the results the
  backend returns for that manager. Account manager selection is Company
  Admin-only.
- Employee account creation starts from the authorized employee detail
  response; frontend controls do not establish authorization.
- Passwords and setup tokens are never logged. Access tokens remain
  in-memory-only. No refresh flow or cookie authentication is introduced.
- 401 clears the session through the existing centralized handler; 403 does
  not log out the user. Mutations with administrative side effects do not
  automatically retry.
- The password-reset request/confirm workflow retains the previously
  documented backend validation gap; this phase does not treat frontend
  validation as remediation.

## Backend source and evidence reviewed

The audit cross-checks `AuthController`, `AuthService`, account DTOs,
`CompanyController`, `CompanyService`, `Company`, `CompanyView`,
`EmployeeController`, `EmployeeService`, `DepartmentController`,
`DepartmentService`, `LeaveController`, `AttendanceController`,
`SecurityConfiguration`, and the audited backend API/RBAC/tenant/workflow
documents. Existing authentication, employee, and company service tests
provide additional evidence for token invalidation, account preconditions,
employee status transitions, and company status operations.
