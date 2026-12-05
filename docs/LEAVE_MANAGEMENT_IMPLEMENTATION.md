# Leave management implementation

## Experience by role

- **Employee:** self-scoped leave balances and request history, application,
  request details/status history, and supported cancellation.
- **Manager:** pending direct-report approvals/rejections, request details and
  status history, accessible employee request lookup, and supported
  direct-report cancellation.
- **HR and Company Admin:** company-scoped pending approvals, employee request
  lookup, leave policy configuration, and ledger-backed balance transactions.
- **Super Admin:** no tenant leave route or controls.

The route uses the existing `ProtectedRoute` and tenant-role `PermissionGuard`.
Backend authorization remains authoritative. No company or employee ID from
browser state is treated as an authorization decision.

## API and server state

`src/features/leaves/leaves-api.ts` contains the verified endpoint calls.
`leave-contracts.ts` validates successful response envelopes and DTOs at
runtime. `leave-query.ts` owns query/mutation integration and uses the
centralized `queryKeys.leave` resource namespace. All list/history/ledger
queries are paged and pass the query cancellation signal to Axios.

Mutations are non-optimistic. Success invalidates the shared leave query
prefix, refreshing request lists, status history, balances, ledger rows, and
Phase 3 dashboard leave panels. A backend HTTP 409 also invalidates leave data
so stale request/balance state is not presented as current.

## Workflow behavior

- Application submits only the employee-provided leave type, ISO start/end
  dates, and reason. It omits `employeeId` and relies on the authenticated
  employee endpoint contract. Client validation checks required fields, date
  order, and the backend's 1000-character reason limit. The backend decides
  active employee status, overlap, and policy eligibility.
- Leave duration is displayed from the backend `numberOfDays`; the frontend
  does not calculate balances or holiday/weekend rules.
- Managers and Company Admin/HR can review only the pending records returned
  by their authorized endpoint. Approve/reject forms require the backend's
  comment field. Approval requires a confirmed active employee record;
  rejection remains available for an authorized pending request. Duplicate
  submissions are disabled while a mutation is in flight.
- Cancellation is offered for pending requests. Approved requests are offered
  only if the start date is after the current date in the company's timezone.
  If timezone data is unavailable, the frontend hides approved cancellation;
  the backend still enforces the cutoff and role scope.
- Status presentation has a neutral fallback for future status strings.
  Approve/reject/cancel controls are enabled only for explicitly supported
  statuses.
- Policy administration supports only the backend's fixed leave type enum.
  Nonzero carry-forward expiry is not sent because the backend rejects it.
- Balance transactions expose only manual types accepted by the service.
  Positive/negative constraints are reflected in form validation, while
  policy caps and the resulting balance remain server-enforced. Unpaid leave
  is omitted from the ledger transaction form.

## Deliberate backend gaps

- There is no single-request GET. Details open from a request returned by an
  authorized list and load history through the supported history endpoint.
- There is no company-wide all-status leave list. Historical company/manager
  records are queried by selecting an employee from the scoped employee
  directory.
- No leave calendar, holiday/weekend/half-day calculation, leave type CRUD,
  notification feed, reports, analytics, or unpaid balance ledger is
  implemented.
- Super Admin cannot call tenant leave endpoints.

The complete source contract and exact DTO/endpoint details are in
[LEAVE_MANAGEMENT_AUDIT.md](./LEAVE_MANAGEMENT_AUDIT.md).

## Verification scope

Vitest covers exact service paths/payloads, response validation, role-specific
page rendering, employee self-service, required review comments, policy
configuration, unknown status behavior, and timezone cancellation rules.
Playwright uses isolated mocked backend routes for browser-level employee
application, manager approval, and Super Admin route denial. These mocks do
not claim live backend integration.
