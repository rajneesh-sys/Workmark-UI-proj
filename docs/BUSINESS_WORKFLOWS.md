# WorkMark supported business workflows

**Audit date:** 2026-12-05  
The statuses below refer to APIs present in the inspected backend, not frontend screens. Do not represent a partial workflow as complete.

| Workflow | Backend support | Verified behavior / limitation |
|---|---|---|
| Initial Super Admin provisioning | Supported operationally | Bootstrap is disabled by default and requires controlled deployment settings; there is no public Super Admin registration endpoint. |
| Company onboarding and directory | Supported | `SUPER_ADMIN` onboards a company plus first admin, then uses platform directory, details, history, and summary APIs. Setup token is returned only in dev/test; production/staging enqueue email. |
| Account activation | Supported | One-time token with stored hash; user sets password via `/auth/activate`; role is fixed. Default activation TTL is 24 hours. Production delivery is backend SMTP/outbox. |
| Employee creation and login | Supported in separate steps | Admin/HR creates employee record; then Admin/HR can create linked employee login for an active employee. No automatic account creation from employee creation. |
| HR/Manager account creation | Supported with constraints | Company Admin creates HR accounts with name/email, or Manager accounts linked to active employee; manager email must match employee email. Setup token lifetime currently uses the configured password-reset TTL (default 30 minutes). |
| Account recovery/reactivation | Partially supported | Password reset request/confirmation exists; Company Admin can explicitly reactivate an account under state preconditions. No general self-service account deactivation or full recovery administration API. |
| Employee deactivation | Supported | Company Admin/HR changes status; linked user accounts are deactivated and their tokens invalidated. Employee reactivation does not reactivate linked accounts. |
| Company lifecycle | Supported with constraints | `SUPER_ADMIN` can suspend/reactivate/archive/restore with a required reason. Directory statuses are `ACTIVE`/`SUSPENDED`/`ARCHIVED`; restore always yields Suspended. Legacy status response maps Suspended to `INACTIVE`. |
| Company Admin activation resend | Supported with constraints | `SUPER_ADMIN` may resend setup email for an eligible pending administrator of an active company. Resend has a cooldown, queues a replacement token, and never returns the token. SMTP/outbox configuration is required. |
| Department management | Supported | Company Admin/HR create/update/delete, Admin/HR/Manager list/read. Delete conflicts when employees use department. No hierarchy/organizational chart API. |
| Leave application | Supported | Employee applies for self; Admin/HR/Manager may apply for an accessible employee (manager direct report only). Inclusive calendar days; no holiday/weekend/half-day calculation; date overlap with pending/approved leave rejected. |
| Leave review | Supported | Admin/HR review company pending requests; Manager sees and approves/rejects only direct reports. Review comment is required. Each status transition is audited. |
| Leave balance and policy | Supported with limits | Admin/HR manage policy and allocation ledger; user balances and ledger are available by access scope. Paid approvals require active policy and sufficient balance unless negative balance allowed. Unpaid leave has no ledger. Nonzero carry-forward expiry is rejected. |
| Leave cancellation | Supported with limits | Pending or approved requests can be cancelled by owner, Admin/HR, or accessible Manager. Approved leave can only be cancelled before it starts; paid balance is restored. |
| Leave calendar | Not directly supported | No calendar endpoint. A client calendar could be derived from authorized leave list data, but its range, status coverage, and aggregation need a defined UX and paging strategy. |
| Attendance check-in/out | Supported | Server timestamps the action; company timezone determines attendance date. Employee acts for self; Manager only for direct report; Admin/HR within tenant. No clock source, GPS, or biometric workflow. |
| Attendance retrieval/summary | Supported | Daily records, employee date-range records, personal records, and one-employee/month summary. No company-wide summary/analytics endpoint. |
| Attendance correction/audit | Supported | Admin/HR corrects with required reason; before/after values are recorded in immutable correction history. Managers and employees cannot correct/read correction history. |
| Audit/history | Partially supported | Leave status, attendance correction, and company lifecycle history have read APIs. No general audit log API exists. |
| Reports and analytics | Unsupported as a general module | No export, aggregate dashboard, company report, platform analytics, notification, or report API was found; only the narrow attendance monthly summary and actuator metrics endpoint exist. |
| Profile/account settings | Partially supported | Company profile update for Admin; authenticated password change; employee profile read. No general employee profile update or broad account-settings endpoint. |

## Operational behavior relevant to UX

- Successful account setup/password reset requires a subsequent login; activation/reset does not return a JWT.
- Leave dates are inclusive calendar days. There is no public holiday/weekend or half-day handling.
- Attendance timestamps are server-generated and interpreted with the tenant's configured IANA timezone (UTC default). A checkout may close an open check-in from a previous local date.
- Leave and attendance pages are capped at 100 rows per page; clients must page for complete histories.
- Leave history is append-only status history; account invitation and reset token delivery are backend-owned workflows.

## Unsupported screens to defer

Do not implement production dashboards/statistics with hardcoded or fabricated values; general notifications, export/reporting, platform analytics beyond company summary, full profile editing, configurable leave calendar rules, or biometrics/GPS until matching backend contracts are supplied. Present empty states only where an existing endpoint can validly return an empty collection.
