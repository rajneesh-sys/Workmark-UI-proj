# Tenant isolation verification

**Status:** Not executed against a live backend; blocked on approved isolated
test tenants, role accounts, resource fixtures, and explicit authorization.
The backend-derived expectations below are not evidence of runtime behavior.

## Required fixtures

- Two isolated test companies, A and B, with Company Admin and HR accounts.
- Employees, departments, leave requests, and attendance records in each
  company, all synthetic and uniquely identifiable.
- Manager A with one authorized direct report and one same-company
  non-report.
- Employee accounts linked to the employee fixtures.
- Environment-owner approval for durable company creation and cleanup; there
  is no company deletion endpoint.

Do not use production/customer records or discover IDs through unapproved
enumeration. Use only fixture IDs returned by authorized setup flows.

## Verification matrix

| Actor           | Positive check                                                                    | Negative check                                                                         | Expected boundary                                       | Status  |
| --------------- | --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------- | ------- |
| Company Admin A | Read/update `/companies/me`; read Company A employee/department data              | Attempt to use Company B employee, department, leave, or attendance identifiers        | Company A only; B resources denied or hidden by backend | Not run |
| HR A            | Read/manage only capabilities granted to HR; operate within Company A             | Attempt Company Admin-only company-profile update and Company B resource access        | No Company Admin inheritance; Company A only            | Not run |
| Manager A       | Read authorized direct-report records and permitted team leave/attendance views   | Request a same-company non-report by ID and attempt company-wide listing               | Authorized direct reports only                          | Not run |
| Employee A1     | Read `/employees/me`, `/leaves/mine`, `/leaves/balances/mine`, `/attendance/mine` | Try another employee's resource identifiers where the contract permits an ID input     | Authenticated employee's own permitted data only        | Not run |
| Super Admin     | Use only the audited platform company operations                                  | Attempt tenant employee/leave/attendance APIs and verify tenant IDs cannot be selected | Platform company data only; no tenant operational data  | Not run |

For each request, verify both status and response content. A 403/404 alone is
not sufficient if the response still leaks foreign data. Do not infer access
from hidden navigation or client-side guards.

## Execution controls

1. Obtain written authorization for the target and each planned read/write.
2. Capture test IDs from approved fixture creation, never from customer data.
3. Run positive controls before negative controls to prove fixtures and
   accounts are valid.
4. Exercise reads before writes. Do not attempt unauthorized mutations unless
   the environment owner explicitly approves the negative write probes.
5. Record sanitized method, endpoint template, role, expected/actual status,
   and whether foreign data was present. Omit tokens, emails, names, and
   response bodies.
6. Execute only approved cleanup. Preserve immutable audit records; do not
   claim cleanup if the backend has no supported delete/restore path.

**Release gate:** All applicable positive and negative checks must pass on
the authorized target with no cross-tenant disclosure. Any unauthorized
access or foreign-data response blocks release and requires backend-owner
triage. Current result remains **not verified**.
