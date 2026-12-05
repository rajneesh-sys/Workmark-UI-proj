# Leave management backend contract audit

This audit records the leave contracts verified before implementing the Phase 4
frontend. The backend remains authoritative for validation, authorization,
company scope, status transitions, leave balances, and policy enforcement.

## Evidence reviewed

- Backend `LeaveController`, `LeaveService`, and `LeaveLedgerService`.
- Leave request, action, policy, balance, history, and ledger DTOs.
- `LeaveType`, `LeaveStatus`, `LeaveHistoryAction`, and `LeaveTransactionType`.
- `EmployeeAccessPolicy`, `CompanyTimeZoneResolver`, leave repositories, and
  `GlobalExceptionHandler`.
- `LeaveServiceTest`, `LeaveLedgerServiceTest`, and
  `LeaveLedgerConcurrencyIntegrationTest`.
- Frontend `BACKEND_API_INVENTORY.md`, `RBAC_PERMISSION_MATRIX.md`,
  `TENANT_SECURITY_MODEL.md`, `BUSINESS_WORKFLOWS.md`, and
  `FRONTEND_INTEGRATION_GAPS.md`.

All endpoint paths below are relative to the configured `/api/v1` base URL.

## Roles and scope

| Role          | Supported leave access                                                                                                                                           |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Super Admin   | No tenant leave access. The backend controller excludes this role; tenant routes must not be shown or granted.                                                   |
| Company Admin | Current-company requests, approvals, cancellations, policies, and balance transactions.                                                                          |
| HR            | Same leave-specific company scope as Company Admin. This does not imply other Company Admin privileges.                                                          |
| Manager       | Own direct reports only for employee requests, approvals, cancellations, balances, and ledger reads. The backend checks `managerId`; scope is not recursive.     |
| Employee      | Own leave requests and balances only, based on the authenticated account's linked employee. No client-supplied employee ID is needed for self-service endpoints. |

The backend derives the company from the authenticated account. The frontend
must never send a company selector or treat a client-provided ID as proof of
access. Out-of-scope employee records are rejected by backend access checks.

## Verified endpoints

| Method and path                            | Roles                                | Request and result                                                                                                                               | Contract behavior                                                                                                                                                                                                                                                                                                 |
| ------------------------------------------ | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /leaves`                             | Company Admin, HR, Manager, Employee | `LeaveApplyRequest { employeeId?, leaveType, startDate, endDate, reason }` → `LeaveView`; HTTP 201                                               | Employee applies for self and should omit `employeeId`. Other roles must supply an accessible employee ID. Employee must be active. Dates are ISO `LocalDate` values; end must not precede start. The backend counts inclusive calendar days and rejects overlap with pending or approved leave.                  |
| `GET /leaves/mine`                         | Employee                             | Pageable `PageResponse<LeaveView>`                                                                                                               | Uses the authenticated employee identity. Default order is `createdAt` descending.                                                                                                                                                                                                                                |
| `GET /leaves/employee/{employeeId}`        | Company Admin, HR, Manager, Employee | Pageable `PageResponse<LeaveView>`                                                                                                               | Employee: self; Manager: direct report; Company Admin/HR: current company. Default order is `createdAt` descending.                                                                                                                                                                                               |
| `GET /leaves/pending`                      | Company Admin, HR, Manager           | Pageable `PageResponse<LeaveView>`                                                                                                               | Returns pending requests only. Admin/HR scope is the company; Manager scope is direct reports. Default order is `createdAt` ascending.                                                                                                                                                                            |
| `POST /leaves/{id}/approve`                | Company Admin, HR, Manager           | `LeaveActionRequest { comment }` → `LeaveView`                                                                                                   | Request must still be pending; employee must be active; Manager must have direct-report access. A paid leave type needs an active policy with supported carry-forward settings and adequate balance unless negative balance is enabled. Paid balance consumption and status history are recorded transactionally. |
| `POST /leaves/{id}/reject`                 | Company Admin, HR, Manager           | `LeaveActionRequest { comment }` → `LeaveView`                                                                                                   | Request must still be pending; Manager scope is checked by the backend. Rejection does not consume balance.                                                                                                                                                                                                       |
| `POST /leaves/{id}/cancel`                 | Company Admin, HR, Manager, Employee | `LeaveActionRequest { comment }` → `LeaveView`                                                                                                   | Only pending or approved requests can be cancelled. Employee: own request; Manager: accessible direct report; Company Admin/HR: current company. Approved leave can only be cancelled before its start date in the company's configured timezone. Cancelling approved paid leave restores the ledger balance.     |
| `GET /leaves/{id}/history`                 | Company Admin, HR, Manager, Employee | Pageable `PageResponse<LeaveStatusHistoryView>`                                                                                                  | Access follows the leave owner's employee scope. Default order is `actionAt` descending.                                                                                                                                                                                                                          |
| `GET /leaves/policies`                     | Company Admin, HR                    | `List<LeavePolicyView>`                                                                                                                          | Returns policies for the authenticated company, ordered by leave type.                                                                                                                                                                                                                                            |
| `PUT /leaves/policies/{leaveType}`         | Company Admin, HR                    | `LeavePolicyRequest { annualAllocationDays, carryForwardLimitDays, carryForwardExpiryMonths, allowNegativeBalance, active }` → `LeavePolicyView` | Creates or updates one of the fixed enum types `CASUAL`, `SICK`, `EARNED`, `UNPAID`. Amounts are nonnegative decimals with at most five integer and two fractional digits. Although request validation allows expiry from 0–120, the service rejects every nonzero value.                                         |
| `POST /leaves/balances/transactions`       | Company Admin, HR                    | `LeaveBalanceTransactionRequest { employeeId, leaveType, transactionType, deltaDays, reason }` → `LeaveBalanceEntryView`                         | Employee must be active and have an active policy. `UNPAID` is rejected. The backend enforces transaction type/sign, annual allocation and carry-forward limits, and negative-balance policy.                                                                                                                     |
| `GET /leaves/balances/mine`                | Employee                             | `List<LeaveBalanceView>`                                                                                                                         | Uses the linked employee. The service returns ledger balances for `CASUAL`, `SICK`, and `EARNED`; unpaid leave is not ledger-backed.                                                                                                                                                                              |
| `GET /leaves/balances/{employeeId}`        | Company Admin, HR, Manager, Employee | `List<LeaveBalanceView>`                                                                                                                         | Employee: self; Manager: direct report; Company Admin/HR: current company. Same three ledger-backed types are returned.                                                                                                                                                                                           |
| `GET /leaves/balances/{employeeId}/ledger` | Company Admin, HR, Manager, Employee | Pageable `PageResponse<LeaveBalanceEntryView>`                                                                                                   | Uses the same employee access scope. Default order is `effectiveAt` descending.                                                                                                                                                                                                                                   |

### Request validation

- `LeaveApplyRequest`: non-null `leaveType`, `startDate`, and `endDate`;
  nonblank `reason`, maximum 1000 characters. `employeeId` is optional in the
  DTO but required by the service for non-employee actors.
- `LeaveActionRequest`: nonblank `comment`, maximum 1000 characters. This is
  required for approve, reject, and cancel.
- `LeavePolicyRequest`: nonnegative annual and carry-forward days; each decimal
  is limited to five integer and two fractional digits. Expiry is limited to
  0–120 by DTO validation, then further restricted to zero by the service.
- `LeaveBalanceTransactionRequest`: non-null employee, leave type, transaction
  type, and delta; delta is limited to five integer and two fractional digits;
  nonblank reason, maximum 1000 characters.

Frontend validation improves usability only. The backend must decide date
overlaps, employee eligibility, policy availability, balances, and all
authorization outcomes.

### Status transitions and ledger rules

The backend status enum is exactly `PENDING`, `APPROVED`, `REJECTED`, and
`CANCELLED`. Submission creates `PENDING`. Approval and rejection require
`PENDING`. Cancellation accepts `PENDING` or `APPROVED`; approved leave is
cancellable only while its start date is in the future in the company timezone.
Unknown future statuses must render without enabling any action.

Leave types are `CASUAL`, `SICK`, `EARNED`, and `UNPAID`. Ledger transaction
types are `ALLOCATION`, `ACCRUAL`, `CONSUMPTION`, `RESTORATION`,
`MANUAL_ADJUSTMENT`, `CARRY_FORWARD`, and `EXPIRY`. The manual transaction
endpoint rejects `CONSUMPTION` and `RESTORATION`; these are service-managed
approval/cancellation effects. `ALLOCATION`, `ACCRUAL`, and `CARRY_FORWARD`
require positive deltas; `EXPIRY` requires a negative delta; manual adjustment
may be positive or negative but not zero. Annual and carry-forward caps and the
negative-balance rule are checked by the service. No frontend-derived balance
is authoritative.

The backend serializes leave dates as ISO calendar dates, counts inclusive
calendar days, and does not calculate weekends, holidays, or half-days. The
company timezone affects the approved-leave cancellation cutoff, not the
`LocalDate` request fields.

### Pagination, sorting, and error behavior

Spring pageable parameters are `page`, `size`, and `sort`; pages are zero-based,
default to 20 items, and are capped at 100. Request list sort fields are
`startDate`, `endDate`, `numberOfDays`, `status`, `createdAt`, and `id`.
History sort fields are `actionAt`, `action`, `previousStatus`, `newStatus`,
and `id`. Ledger sort fields are `effectiveAt`, `transactionType`, `leaveType`,
`deltaDays`, and `id`. The backend adds an ID tie-breaker. No leave list search,
status filter, or date-range filter is defined.

Expected outcomes include HTTP 400 for invalid input or unsupported
carry-forward expiry, 401 for an invalid session, 403 for disallowed role or
tenant access, 404 for missing/out-of-scope records, and 409 for overlapping
requests, inactive employees, stale status transitions, or policy/balance
conflicts. The shared frontend Axios client maps these to safe generic errors;
403 must not clear the session. A mutation conflict should refresh relevant
queries rather than apply optimistic state.

## Known contract gaps and implementation boundaries

- There is no `GET /leaves/{id}` endpoint. A full `LeaveView` is available only
  from a list response, with status history fetched separately. Details must be
  opened from a returned list item; direct-link detail loading cannot be
  implemented without inventing a route.
- There is no company-wide list of all leave requests. Admin/HR pending queues
  are company-wide; historical requests are queried by accessible employee ID.
- Leave types are a fixed backend enum; there is no leave-type CRUD endpoint.
- There is no leave calendar, holiday/weekend rule, partial-day workflow,
  notification feed, report, or aggregate leave analytics endpoint.
- Carry-forward expiry and unpaid leave ledger accounting are unsupported.

The implementation must preserve the existing `/leave` route's tenant-role
guard, keep Super Admin excluded, use the centralized Axios client and query
keys, pass `AbortSignal` to queries, avoid optimistic mutations, and invalidate
leave list/history/balance data after successful changes. Existing dashboard
queries use the `leave` query-key prefix and should refresh after relevant
mutations.
