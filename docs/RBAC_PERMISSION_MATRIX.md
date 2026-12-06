# WorkMark RBAC permission matrix

**Audit date:** 2026-12-05  
**Source:** `UserRole`, controller method security annotations, `EmployeeAccessPolicy`, domain services, `SecurityConfiguration`, and backend README.

The backend role enum is exactly `SUPER_ADMIN`, `COMPANY_ADMIN`, `HR`, `MANAGER`, and `EMPLOYEE`. The prompt's assumed role list omits the implemented `HR` role; the frontend must include it. This matrix describes backend-enforced behavior. Frontend navigation/route guards are presentation only and never replace the server checks.

| Module / operation                              | SUPER_ADMIN                                   | COMPANY_ADMIN                                      | HR                                            | MANAGER                           | EMPLOYEE                                       |
| ----------------------------------------------- | --------------------------------------------- | -------------------------------------------------- | --------------------------------------------- | --------------------------------- | ---------------------------------------------- |
| Company onboarding                              | Create company and first admin                | —                                                  | —                                             | —                                 | —                                              |
| Company profile read                            | —                                             | Own company                                        | Own company                                   | Own company                       | Own company                                    |
| Company profile update                          | —                                             | Own company                                        | —                                             | —                                 | —                                              |
| Company activation/deactivation                 | Set status for a company                      | —                                                  | —                                             | —                                 | —                                              |
| Platform metrics endpoint                       | `SUPER_ADMIN` role required by security chain | —                                                  | —                                             | —                                 | —                                              |
| Employee create/update/status                   | —                                             | Current company                                    | Current company                               | —                                 | —                                              |
| Employee directory/detail                       | —                                             | All current-company employees                      | All current-company employees                 | Direct reports only               | Own linked record via `GET /employees/me` only |
| Employee login creation                         | —                                             | Current company                                    | Current company                               | —                                 | —                                              |
| HR/manager login creation                       | —                                             | Create HR or manager accounts                      | —                                             | —                                 | —                                              |
| Account reactivation                            | —                                             | Current-company accounts, subject to preconditions | —                                             | —                                 | —                                              |
| Departments                                     | —                                             | List/read/create/update/delete in company          | List/read/create/update/delete in company     | List/read company departments     | —                                              |
| Leave application                               | —                                             | On behalf of accessible company employee           | On behalf of accessible company employee      | Direct reports only               | Own linked employee only                       |
| Leave request listing/history                   | —                                             | Current company or specified company employee      | Current company or specified company employee | Direct reports only               | Own linked employee only                       |
| Leave approval/rejection                        | —                                             | Company-wide pending requests                      | Company-wide pending requests                 | Direct reports only               | —                                              |
| Leave cancellation                              | —                                             | Current company                                    | Current company                               | Accessible direct-report requests | Own requests                                   |
| Leave policy/balance transaction administration | —                                             | Own company                                        | Own company                                   | —                                 | —                                              |
| Leave balance/ledger read                       | —                                             | Current company                                    | Current company                               | Direct reports only               | Own linked employee only                       |
| Attendance check-in/check-out                   | —                                             | Current company employee                           | Current company employee                      | Direct reports only               | Self-linked employee                           |
| Attendance read/summary                         | —                                             | Current company                                    | Current company                               | Direct reports only               | Own linked employee endpoints                  |
| Attendance correction/history                   | —                                             | Own company                                        | Own company                                   | —                                 | —                                              |

## Enforcement details and restrictions

- **Tenant association:** Company roles have a backend-derived `companyId`. Company endpoints pass that value into services. Client-supplied company IDs do not select a tenant. A `SUPER_ADMIN` has a null company ID and cannot use company-scoped operations through `CurrentTenant.companyId()`.
- **Super Admin:** Platform company directory, summary, details/history, lifecycle transitions, and eligible admin activation resend are backend-authorized `SUPER_ADMIN` operations. These client guards only control navigation; backend authorization remains authoritative. General analytics beyond the company summary, company codes, and permanent deletion remain unsupported.
- **Company Admin:** Can manage employees, HR/manager accounts, account reactivation, company profile, departments, leave policies/balances/approvals, and attendance corrections. Operations remain limited to the authenticated company.
- **HR:** Has staff and operational administration similar to Company Admin, but cannot update the company profile, create HR/manager accounts, reactivate accounts, onboard companies, or change company status.
- **Manager:** Employee scope is **direct reports** whose `managerId` equals the manager account's linked employee ID; this is not an unlimited company directory or recursive reporting tree. The same access policy is used by employee details, leave, balances, approvals, and attendance. A manager account without linked employee record cannot access team operations.
- **Employee:** Must be linked to an employee record for self-service endpoints. Employee identity comes from the authenticated account, not a requested employee ID. Supplying another employee ID is denied or resolves as not found based on the endpoint.
- **Creation restrictions:** Employee accounts can be created by Company Admin or HR for active in-company employees. Company Admin alone creates HR and Manager accounts; manager accounts must be linked to an active employee and use the employee's email.
- **Phase 6 UI:** `/company/accounts` and its navigation item are Company Admin-only. HR can create an employee login only from a permitted active employee detail. `/account` is shared across authenticated roles for `/auth/me` and password change; it does not expose unsupported account status or reactivation.
- **Backend remains authoritative:** UI-only role checks can hide unavailable actions for usability, but every route and action must handle backend 401/403/404. Never use role claims cached in a token, local state, or route parameter to establish access.

## Frontend navigation recommendation

Use the `/auth/me` response as the current UX role source, refresh it through normal authenticated app loading, and maintain explicit role-to-navigation configuration derived from this matrix. Keep role labels separate from authorization logic; a hidden navigation item is not a security boundary. Do not show unsupported features as disabled pseudo-functionality.

## Phase 4 leave interface

The frontend `/leave` route is available only to Company Admin, HR, Manager,
and Employee. Super Admin is excluded because leave endpoints require a tenant
context. Employees see only self-service application, request history, their
ledger-backed balances, and allowed cancellation actions. Managers see the
pending queue returned by the direct-report endpoint and can look up only
employees returned by the backend-scoped directory. Company Admin and HR see
company-scoped pending requests and may access policy/balance administration;
the HR interface does not expose unrelated Company Admin-only operations.

Role checks hide navigation and actions for usability. Every request,
employee ID, status transition, and balance operation remains subject to
backend authorization and tenant validation. See
[LEAVE_MANAGEMENT_AUDIT.md](./LEAVE_MANAGEMENT_AUDIT.md) for the exact
endpoints and limitations.
