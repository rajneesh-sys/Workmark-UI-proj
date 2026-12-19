# WorkMark backend API inventory

**Audit scope:** `Workmark-Backend-proj`, source and configuration reviewed on 2026-12-05.  
**Base path:** `/api/v1`  
**Contract rule:** Controller/service/DTO implementation is authoritative. Generated OpenAPI JSON is available at `/v3/api-docs` only when `SWAGGER_ENABLED=true`; production defaults to disabled, and the endpoint requires authentication unless `SWAGGER_PUBLIC=true` is explicitly configured. Interactive Swagger UI was removed for security reasons and must not be restored. Use Postman or IntelliJ HTTP Client for requests; do not commit bearer tokens or credentials. All successful controller responses use `ApiResponse<T>` unless noted, including `success`, `message`, `data`, and `timestamp`. No endpoint below is inferred from an entity or service.

## Conventions and errors

- Protected requests use `Authorization: Bearer <accessToken>`. Login, activation, and password-reset request/confirm are public. All other API routes require authentication through the global security chain, in addition to the role checks shown below.
- `ApiResponse<T>` is the success envelope. Errors use the same envelope with `success: false` and `data: null`; validation errors use `data: { field: message }`. The response also contains `message` and `timestamp`. The backend does not expose a stable machine-readable error code.
- Observed error statuses include `400` (validation, malformed input, invalid state/input), `401` (missing/invalid/expired bearer token or invalid credentials), `403` (forbidden), `404` (resource outside the requested company is generally reported as not found), `409` (conflict), `429` (login rate limit), and `500` (unexpected error; generic message).
- Spring `Pageable` query parameters are zero-based `page`, `size`, and `sort` (Spring syntax such as `sort=field,asc`). Page size must be positive and is capped at 100. `PageResponse<T>` contains `content`, `pageNumber`, `pageSize`, `totalElements`, `totalPages`, `first`, and `last`. Supported sort fields and defaults are endpoint/service-specific as listed below; invalid sort fields return 400.
- UUID path/query/body identifiers are backend resource identifiers, not tenant selectors. The company is derived from the authenticated account.

## API documentation and client tools

When enabled by the backend operator, `GET /v3/api-docs` returns the OpenAPI
document. In production, `SWAGGER_ENABLED` defaults to `false`; when enabled,
the document remains authenticated unless `SWAGGER_PUBLIC=true` is explicitly
set. Do not expose it publicly without a separate security decision. The
interactive Swagger UI and its dependency were removed for security reasons.
Import the OpenAPI JSON into Postman where available, or use Postman's
collection/environment tools or IntelliJ HTTP Client `.http` files. Keep
tokens in local, untracked secrets/environment storage, never in committed
collections, `.http` files, screenshots, or logs.

## Authentication (`AuthController`)

| Method and URL | Authentication / role | Request | Success response | Query/path and contract notes |
|---|---|---|---|---|
| `POST /auth/login` | Public | `LoginRequest { email, password }`; email must be nonblank and valid email | `AuthResponse { accessToken, tokenType, expiresIn, user }`; token type is `Bearer`; user has `id, companyId, employeeId, email, role` | Invalid credentials return 401. Login attempts are rate limited; throttled attempts return 429. Inactive company accounts are rejected. |
| `POST /auth/activate` | Public | `ActivateAccountRequest { token, password }`; token length 40–64; password length 12–72 plus backend password policy | `ApiResponse<Void>` | One-time setup token; invalid/expired token returns 400. Employee/manager-linked accounts also require an active employee. |
| `POST /auth/password-reset/request` | Public | `PasswordResetRequest { email }`; nonblank valid email, max 254 | `PasswordResetRequestResponse { developmentToken? }`; HTTP 202 | Deliberately generic for unknown/ineligible accounts. Development token can be returned only by development/test delivery; production/staging send email and omit it. Rate limited. |
| `POST /auth/password-reset/confirm` | Public | `PasswordResetConfirmation { token, newPassword }`; DTO declares token length 40–64 and password length 12–72 plus backend password policy | `ApiResponse<Void>` | The current controller applies `@Valid`; service validates password policy and token validity. No controller/API regression test was found for request binding, so verify invalid/missing fields return 400 before enabling production reset confirmation in the frontend. |
| `POST /auth/logout` | Authenticated | No body | `ApiResponse<Void>` | Increments account token version; invalidates all access tokens for that account, not only the current token. |
| `GET /auth/me` | Authenticated | No body | `AuthResponse.UserView { id, companyId, employeeId, email, role }` | Current account identity; role is one of the backend enum values. |
| `POST /auth/employee-account` | `COMPANY_ADMIN`, `HR` | `CreateEmployeeAccountRequest { employeeId }`; required UUID | `AccountInvitationResponse { user, passwordSetupToken?, passwordSetupExpiresAt? }`; HTTP 201 | Employee must belong to current company, be active, and not already have a login. Uses configured activation-token TTL. |
| `POST /auth/company-account` | `COMPANY_ADMIN` | `CreateCompanyAccountRequest { role, displayName?, email?, employeeId? }`; role required | `AccountInvitationResponse`; HTTP 201 | Only `HR` and `MANAGER` roles are accepted. HR requires name/email and no employeeId. Manager requires an active in-company employee; supplied email must match that employee. The implementation uses the password-reset TTL for this account setup token (default 30 minutes), not the normal activation TTL. |
| `POST /auth/accounts/{accountId}/reactivate` | `COMPANY_ADMIN` | No body | `ApiResponse<Void>` | `accountId` path UUID. Account must have an existing password and no pending activation token; a linked employee must be active. |
| `POST /auth/password` | Authenticated | `ChangePasswordRequest { currentPassword, newPassword }`; nonblank values; new password length 12–72 plus backend password policy | `ApiResponse<Void>` | New password must differ from current; success invalidates every current account token. |

## Companies (`CompanyController`)

| Method and URL | Authentication / role | Request | Success response | Query/path and tenant behavior |
|---|---|---|---|---|
| `POST /companies` | `SUPER_ADMIN` | `CompanyRegistrationRequest { companyName, companyEmail, phone?, address?, adminName, adminEmail }`; names nonblank, max 160; emails valid/max 254; phone max 40; address max 500 | `CompanyOnboardingResponse { companyId, companyName, companyAdminId, companyAdminEmail, passwordSetupToken?, passwordSetupExpiresAt? }`; HTTP 201 | Creates company and inactive first admin account; no caller-supplied role/password. Production/staging enqueue setup email and omit token. |
| `GET /companies/me` | `COMPANY_ADMIN`, `HR`, `MANAGER`, `EMPLOYEE` | None | `CompanyView { id, companyName, email, phone, address, timeZoneId, status, createdAt, updatedAt }` | Company resolved from authenticated account. |
| `PUT /companies/me` | `COMPANY_ADMIN` | `CompanyRequest { companyName, email, phone?, address?, timeZoneId? }`; name/email required, length limits; optional timezone must be a valid IANA zone | `CompanyView` | Uses current tenant only; timezone omitted/null preserves existing timezone. |
| `PATCH /companies/{id}/status` | `SUPER_ADMIN` | No body | `CompanyView` | UUID `id` path; required `status` query enum `ACTIVE` or `INACTIVE`. Changed transitions are written to `company_status_history`; no history-read endpoint exists. |

The Phase 8 backend handoff adds the Super Admin-only company directory,
summary, company-by-ID detail, lifecycle history, explicit suspend/reactivate/
archive/restore, and eligible-admin activation resend endpoints. Refer to the
backend repository's `docs/integration/FRONTEND_API_CONTRACT.md` and
`docs/integration/openapi.yaml` for the exact query fields, status mappings,
reason constraints, and error responses. These deployed contracts have not
been live-verified by the frontend suite.

## Employees (`EmployeeController`)

Controller-wide roles are `COMPANY_ADMIN`, `HR`, `MANAGER`, `EMPLOYEE`; individual methods narrow this as shown.

| Method and URL | Authentication / role | Request | Success response | Query/path and tenant behavior |
|---|---|---|---|---|
| `POST /employees` | `COMPANY_ADMIN`, `HR` | `EmployeeRequest { employeeCode, firstName, lastName, email, phone?, departmentId?, managerId?, designation?, joiningDate }`; required string/date fields; lengths: code 60, names 100, email 254, phone 40, designation 120 | `EmployeeView { id, companyId, employeeCode, firstName, lastName, email, phone, departmentId, managerId, designation, joiningDate, status }`; HTTP 201 | Department/manager references must belong to current company; employee cannot manage self; employee code/email unique within company. Does not create login automatically. |
| `PUT /employees/{id}` | `COMPANY_ADMIN`, `HR` | Same `EmployeeRequest` | `EmployeeView` | UUID `id` path; current-company only. |
| `GET /employees` | `COMPANY_ADMIN`, `HR`, `MANAGER` | None | `PageResponse<EmployeeView>` | Optional `search`; pageable. Admin/HR see company directory; manager sees direct reports only. Default sort last name ascending, then id; allowed fields: `employeeCode`, `firstName`, `lastName`, `email`, `designation`, `joiningDate`, `status`, `id`. |
| `GET /employees/{id}` | `COMPANY_ADMIN`, `HR`, `MANAGER` | None | `EmployeeView` | UUID `id`; manager restricted to direct reports. |
| `GET /employees/me` | `EMPLOYEE` | None | `EmployeeView` | Uses account-linked employee record; unlinked account gets 403. |
| `PATCH /employees/{id}/status` | `COMPANY_ADMIN`, `HR` | No body | `EmployeeView` | UUID `id` path; required `status` query enum `ACTIVE`/`INACTIVE`. Deactivation deactivates linked user accounts and invalidates their tokens. Reactivation of the employee alone does not reactivate those accounts. |

## Employee imports (`EmployeeImportController`)

All routes require `COMPANY_ADMIN` or `HR` and are scoped to the caller's company. File-level failures return 400/413 with `data.file`; row-level results are part of the payload.

| Endpoint | Roles | Request | Response | Notes |
| --- | --- | --- | --- | --- |
| `GET /employees/imports/limits` | `COMPANY_ADMIN`, `HR` | None | `EmployeeImportLimits` | Max bytes/rows, accepted extensions, template columns. |
| `GET /employees/imports/template?format=csv\|xlsx` | `COMPANY_ADMIN`, `HR` | None | file | Tenant-scoped template download. |
| `POST /employees/imports` | `COMPANY_ADMIN`, `HR` | multipart `file` | `EmployeeImportView` (201) | Validates and stages rows for 24 h; nothing written to employees. |
| `GET /employees/imports` | `COMPANY_ADMIN`, `HR` | None | `PageResponse<EmployeeImportView>` | Audit history without `rows`; `page` query. |
| `GET /employees/imports/{id}` | `COMPANY_ADMIN`, `HR` | None | `EmployeeImportView` | Includes rows; 404 for other tenants. |
| `POST /employees/imports/{id}/confirm` | `COMPANY_ADMIN`, `HR` | `{ mode?, provisionAccounts? }` | `EmployeeImportView` | Re-validates and inserts atomically; `COMPLETED` or `REJECTED`; 409 when expired/finished; idempotent. |
| `GET /employees/imports/{id}/error-report` | `COMPANY_ADMIN`, `HR` | None | CSV | Rows that were not imported, with messages; 410 once purged. |

## Departments (`DepartmentController`)

| Method and URL | Authentication / role | Request | Success response | Query/path and tenant behavior |
|---|---|---|---|---|
| `POST /departments` | `COMPANY_ADMIN`, `HR` | `DepartmentRequest { departmentName, description? }`; name nonblank/max 120, description max 500 | `DepartmentView { id, companyId, departmentName, description, status }`; HTTP 201 | Current company; department name unique case-insensitively within company. |
| `PUT /departments/{id}` | `COMPANY_ADMIN`, `HR` | `DepartmentRequest` | `DepartmentView` | UUID `id`; current company. |
| `GET /departments` | `COMPANY_ADMIN`, `HR`, `MANAGER` | None | `PageResponse<DepartmentView>` | Pageable; default name ascending; allowed sort fields `departmentName`, `status`, `createdAt`, `id`. Results are company-scoped; manager is not limited to the departments of direct reports. |
| `GET /departments/{id}` | `COMPANY_ADMIN`, `HR`, `MANAGER` | None | `DepartmentView` | UUID `id`; current company. |
| `DELETE /departments/{id}` | `COMPANY_ADMIN`, `HR` | None | `ApiResponse<Void>` | UUID `id`; fails with 409 while employees reference the department. |

## Leave (`LeaveController`)

Controller-wide roles are `COMPANY_ADMIN`, `HR`, `MANAGER`, `EMPLOYEE`. Service-level employee access checks apply to every employee-specific operation.

| Method and URL | Authentication / role | Request | Success response | Query/path and tenant behavior |
|---|---|---|---|---|
| `POST /leaves` | All four company roles | `LeaveApplyRequest { employeeId?, leaveType, startDate, endDate, reason }`; type/dates required; reason nonblank/max 1000 | `LeaveView { id, companyId, employeeId, leaveType, startDate, endDate, numberOfDays, reason, status, approvedBy, createdAt }`; HTTP 201 | Employee can apply for self; admin/HR/manager must identify employee. Manager scope is direct reports. Inclusive calendar days; start/end order and overlapping pending/approved requests are rejected. |
| `GET /leaves/employee/{employeeId}` | All four company roles | None | `PageResponse<LeaveView>` | UUID path; access restricted to self for employee, direct reports for manager, current company for admin/HR. Pageable; default createdAt descending. |
| `GET /leaves/mine` | `EMPLOYEE` | None | `PageResponse<LeaveView>` | Uses account-linked employee; pageable. |
| `GET /leaves/pending` | `COMPANY_ADMIN`, `HR`, `MANAGER` | None | `PageResponse<LeaveView>` | Admin/HR pending requests in current company; manager pending requests for direct reports only. Default createdAt ascending. |
| `POST /leaves/{id}/approve` | `COMPANY_ADMIN`, `HR`, `MANAGER` | `LeaveActionRequest { comment }`; nonblank/max 1000 | `LeaveView` | UUID request path; must be pending; manager can approve direct report only; paid leave requires active policy and adequate available balance unless negative balances are allowed. |
| `POST /leaves/{id}/reject` | `COMPANY_ADMIN`, `HR`, `MANAGER` | `LeaveActionRequest { comment }` | `LeaveView` | UUID path; must be pending; manager direct-report scope. |
| `POST /leaves/{id}/cancel` | All four company roles | `LeaveActionRequest { comment }` | `LeaveView` | UUID path; employee can cancel own request; manager can cancel accessible direct-report request; admin/HR can cancel within company. Only pending/approved can be cancelled; approved leave only before it starts. Restores paid balance and records history. |
| `GET /leaves/{id}/history` | All four company roles | None | `PageResponse<LeaveStatusHistoryView>` | UUID leave request path; owner/direct-report/current-company access policy. Pageable; allowed history sort fields are actionAt/action/previousStatus/newStatus/id. |
| `GET /leaves/policies` | `COMPANY_ADMIN`, `HR` | None | `List<LeavePolicyView>` | Current company. |
| `PUT /leaves/policies/{leaveType}` | `COMPANY_ADMIN`, `HR` | `LeavePolicyRequest { annualAllocationDays, carryForwardLimitDays, carryForwardExpiryMonths, allowNegativeBalance, negativeBalanceFloorDays?, negativeBalanceRecoveryTerms?, active }`; nonnegative allocation/forward amounts, negative floor, recovery terms required when negative balances are enabled | `LeavePolicyView` | Path enum: `CASUAL`, `SICK`, `EARNED`, `UNPAID`. Nonzero carry-forward expiry is rejected by service despite DTO allowing it. |
| `POST /leaves/balances/transactions` | `COMPANY_ADMIN`, `HR` | `LeaveBalanceTransactionRequest { employeeId, leaveType, transactionType, deltaDays, reason }`; required fields, up to 5 integer/2 fraction digits, nonblank reason/max 1000 | `LeaveBalanceEntryView` | Current company; employee must be active, policy active; transaction sign/type, annual allocation, carry-forward, unpaid leave, and negative-balance rules enforced. |
| `GET /leaves/balances/mine` | `EMPLOYEE` | None | `List<LeaveBalanceView>` | Uses linked employee. |
| `GET /leaves/balances/{employeeId}` | All four company roles | None | `List<LeaveBalanceView>` | UUID path; employee self / manager direct report / admin-HR current-company scope. |
| `GET /leaves/balances/{employeeId}/ledger` | All four company roles | None | `PageResponse<LeaveBalanceEntryView>` | UUID path; same access scope; pageable, default effectiveAt descending; allowed sort fields effectiveAt/transactionType/leaveType/deltaDays/id. |

### Leave policy versions and reconciliation controls

These Phase 2.6 routes are restricted to `COMPANY_ADMIN` and `HR`, and tenant
identity is derived from the authenticated account.

| Method and URL | Behavior |
|---|---|
| `GET /leaves/policy-versions?leaveType={type}` | Lists versioned policy rules for one leave type. |
| `POST /leaves/policy-versions` | Creates a disabled draft; policy fields are validated by `LeavePolicyVersionCreateRequest`. |
| `POST /leaves/policy-versions/{id}/finalize-eligibility` | Freezes eligibility scope for the version. |
| `POST /leaves/policy-versions/{id}/activate` | Activates a finalized version only prospectively and without enabling allocation. |
| `PUT /leaves/policy-versions/{id}/effective-period` | Closes a version using an inclusive last-effective date. |
| `POST /leaves/policy-versions/{id}/enable-automatic-allocation` | Returns 409 while the rollout flag is disabled; Phase 2.6 does not enable automatic allocation. |
| `GET /leaves/accrual-eligibility/{employeeId}/{leaveType}/reconciliation-preview` | Read-only entitlement assessment and fingerprint; `UNPAID` is rejected. |
| `POST /leaves/accrual-eligibility/{employeeId}/{leaveType}/reconciliation-cases` | Requests independent review using the preview fingerprint, evidence reference, and reason. Only no-adjustment assessments can enter this workflow. |
| `GET /leaves/accrual-eligibility/reconciliation-cases/{caseId}` | Reads a tenant-scoped case and current assessment. |
| `POST /leaves/accrual-eligibility/reconciliation-cases/{caseId}/approve` | Requires a different authorized reviewer. Changed assessments become stale; approval changes only the eligibility gate and writes no balance transaction. Cases requiring any ledger adjustment remain blocked pending the separately authorized apply workflow. |

## Attendance (`AttendanceController`)

Controller-wide roles are `COMPANY_ADMIN`, `HR`, `MANAGER`, `EMPLOYEE`. Time values are generated by the server for check-in/out; the company IANA timezone controls the attendance date.

| Method and URL | Authentication / role | Request | Success response | Query/path and tenant behavior |
|---|---|---|---|---|
| `POST /attendance/check-in` | All four company roles | Optional `AttendanceActionRequest { employeeId? }`; request body itself may be absent | `AttendanceView { id, companyId, employeeId, attendanceDate, checkInTime, checkOutTime, totalWorkingMinutes, status }`; HTTP 201 | Employee self; manager direct report; admin/HR current company. Requires active employee and no open or existing same-day record. |
| `POST /attendance/check-out` | All four company roles | Optional `AttendanceActionRequest { employeeId? }`; body may be absent | `AttendanceView` | Same employee scope; requires open check-in; server time must not precede check-in. |
| `GET /attendance/daily` | `COMPANY_ADMIN`, `HR`, `MANAGER` | None | `PageResponse<AttendanceView>` | Required ISO `date`; pageable. Admin/HR company-wide; manager direct reports. |
| `GET /attendance/employee` | All four company roles | None | `PageResponse<AttendanceView>` | Required query `employeeId`, ISO `from`, ISO `to`; end must not precede start. Employee self / manager direct report / admin-HR current company. |
| `GET /attendance/mine` | `EMPLOYEE` | None | `PageResponse<AttendanceView>` | Required ISO `from`, `to`; uses linked employee. |
| `GET /attendance/summary/monthly` | All four company roles | None | `AttendanceSummary { employeeId, year, month, presentDays, absentDays, halfDayDays, lateDays, onLeaveDays, totalWorkingMinutes }` | Required query `employeeId`, `year`, `month`; access-scoped to self/direct report/current company. |
| `POST /attendance/{id}/corrections` | `COMPANY_ADMIN`, `HR` | `AttendanceCorrectionRequest { attendanceDate, checkInTime, checkOutTime?, status, reason }`; date/checkin/status required; reason nonblank/max 1000 | `AttendanceView` | UUID attendance path; check-out cannot precede check-in. Before/after values retained in immutable correction history. |
| `GET /attendance/{id}/corrections` | `COMPANY_ADMIN`, `HR` | None | `PageResponse<AttendanceCorrectionView>` | UUID attendance path; pageable; default correctedAt descending. |

Paged employee sort fields: `attendanceDate`, `employeeId`, `status`, `checkInTime`, `checkOutTime`, `totalWorkingMinutes`, `id`. Correction sort fields: `correctedAt`, `attendanceId`, `employeeId`, `correctedStatus`, `id`. Defaults are endpoint-specific and add `id` as a stable tiebreaker. Attendance summaries are for one employee/month, not company analytics.

## Source of contract

Verified against `AuthController`, `CompanyController`, `EmployeeController`, `DepartmentController`, `LeaveController`, `LeavePolicyVersionController`, `LeaveReconciliationController`, and `AttendanceController`; their request/response DTOs; corresponding service access checks; `SecurityConfiguration`; `GlobalExceptionHandler`; `ApiResponse` and `PageResponse`. Database tenant constraints are additionally described in [TENANT_SECURITY_MODEL.md](./TENANT_SECURITY_MODEL.md).
