# WorkMark tenant security model

**Audit date:** 2026-12-05  
**Evidence:** `CurrentTenant`, `CurrentUser`, `JwtAuthenticationFilter`, `EmployeeAccessPolicy`, controllers/services, database migrations, and backend README.

## Tenant resolution and request scope

- This is a shared PostgreSQL schema with company-owned rows carrying `company_id`.
- The authenticated account is loaded for each bearer-authenticated request. Its database `companyId` is the tenant context; the JWT does not provide tenant authority.
- `CurrentTenant.companyId()` reads the authenticated principal's company ID and returns 403 if it is null. Company-scoped API controllers pass that server-derived ID into services.
- There is no request header, query parameter, URL segment, or company-switching API that lets the browser select or override a tenant.
- Company-scoped repository operations generally include both the entity ID and current company ID. Employee, manager, department, leave, attendance, and user-account relationships are checked against the same company. Composite database constraints reinforce tenant integrity.
- The Super Admin account is intentionally platform-scoped with null `company_id`; it can call the specifically exposed platform lifecycle operations, not tenant endpoints.

## Employee and manager scope

`EmployeeAccessPolicy` applies these rules:

- Employee account: only the employee record linked to the account.
- Manager account: only employees whose `manager_id` is the manager's linked employee ID; this is direct reports, not a recursive team tree.
- Company Admin and HR: any employee in the authenticated company.
- Other roles are denied.

These checks are used by employee, leave, balance, and attendance services. In addition, employee create/update validates manager and department references against the current company. The UI must not infer that same-company membership grants the manager access to every employee.

## Lifecycle and isolation

- Company state is checked during login and on every token-authenticated request. A deactivated company cannot continue using existing JWTs.
- Employee deactivation deactivates all linked accounts and increments token versions inside the same transaction. Reactivating the employee does not restore account access.
- Leave and attendance refer to employees through company-scoped service and database constraints. Leave status history, balance ledger entries, and attendance corrections carry company ownership/audit details.
- `company_status_history` is persisted when Super Admin changes company state, but no read endpoint is implemented.
- CORS is an explicit-origin allowlist (`CORS_ALLOWED_ORIGINS`), empty by default, with wildcard origins rejected, no credential cookies, and `Authorization`/`Content-Type` headers allowed. Forwarded IPs are trusted only behind configured proxy CIDRs.

## Frontend invariants

1. Never store or submit a tenant/company selector to scope data.
2. Do not hardcode a company ID or derive tenant authorization from `companyId` in the login response.
3. Never broaden manager results to all employees in the company; only render data returned by the scoped endpoint.
4. Do not use client-side UUID validation as proof of resource authorization.
5. Handle `403` and `404` as backend outcomes without probing IDs or falling back to unscoped queries.
6. Configure the deployed frontend origin with backend operators; do not use wildcard CORS or `withCredentials`.
7. Any future company switcher, cross-company reporting, or platform-wide list requires a new audited backend contract.

## Security notes

- Authentication reloads account state and validates token version. Keep bearer tokens out of logs, analytics, URLs, and error reporting.
- Avoid persistent browser token storage by default; see [AUTHENTICATION_FLOW.md](./AUTHENTICATION_FLOW.md).
- Backend responses add security headers including restrictive CSP, `Permissions-Policy`, `Referrer-Policy`, frame denial, and HSTS. Generated OpenAPI JSON is available at `/v3/api-docs` only when `SWAGGER_ENABLED=true`; it requires authentication unless `SWAGGER_PUBLIC=true` is explicitly configured, and production defaults to disabled. Interactive Swagger UI was removed for security reasons and must not be restored. Use Postman or IntelliJ HTTP Client, and never commit credentials or tokens in their files.
- Tenant security is enforced server-side. UI route guards and disabled buttons are not substitutes.
