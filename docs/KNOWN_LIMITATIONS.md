# Known limitations

These are intentional backend/API boundaries, not missing frontend promises.

## Backend/API limitations

- The backend has no refresh-token endpoint. The frontend uses an in-memory auth integration point; page reload loses the session.
- No HttpOnly cookie authentication/BFF contract exists.
- There is no company listing, company-by-ID detail, or company status-history read API. Super Admin can onboard companies but cannot see a platform company directory or status timeline.
- General dashboards, company/platform analytics, reports/exports, and a notification feed are unsupported by the backend. Current role dashboards use only returned employee, department, leave, attendance, and company records; no fake production numbers or activity are displayed.
- Manager access is direct-report only. The frontend must never broaden returned data to company-wide scope.
- Attendance summary is one employee and one month, not a company-wide analytics API.
- Attendance check-in/out/correction workflows, account invitations, and broad company-lifecycle management remain outside the current frontend scope. Leave self-service, approvals, policy administration, and balance transactions now use the audited contracts described in [the leave implementation notes](./LEAVE_MANAGEMENT_IMPLEMENTATION.md).
- There is no `GET /leaves/{id}` endpoint or company-wide all-status leave request list. The frontend opens details from an authorized list result and loads status history separately; HR/Admin historical records are selected by employee.
- There is no leave calendar endpoint or backend support for holidays, weekends, half-days, or partial-day requests. Leave duration is inclusive calendar days.
- Leave types are fixed backend enums with no CRUD endpoint. The backend rejects nonzero carry-forward expiry and does not ledger unpaid leave.
- The backend remains authoritative for status transitions, request overlap, employee eligibility, policy configuration, leave balance sufficiency, manager direct-report access, and balance transaction limits.
- Employee activation and login-account creation are distinct backend workflows. Creating an employee does not create a login. Reactivating an employee record does not reactivate a previously deactivated linked account.
- The current Super Admin UI supports company onboarding only. Although the API has a company status mutation, there is no company listing/details API to identify and manage companies safely in a platform directory.

## Backend security issue to track

`POST /api/v1/auth/password-reset/confirm` currently applies `@Valid` to its request DTO, and the service validates the reset token and password policy. However, no controller/API regression test was found to verify request binding for invalid/missing fields. Password-reset confirmation is therefore development-only; preview/production builds do not submit it. Backend owners must verify invalid/missing/too-short DTO fields return HTTP 400 before this gate can be removed. Frontend validation is not a security fix.

## Foundation implementation boundaries

- Attendance workflow routes remain placeholders. Leave pages are implemented but have not been claimed as live-integrated without testing against a running backend.
- Employee, department, company profile, and onboarding operations have typed services, but live integration has not been claimed unless validated against a running backend.
- The API client and typed DTOs are foundations; they do not prove a live backend connection.
- Role guards affect UX only; server authorization remains mandatory.
- CORS must be configured by backend deployment operators with exact frontend origins.
- Browser smoke tests require Playwright Chromium to be installed locally.
- The workspace was not a Git repository at the start of this work; remote and repository identity remain to be configured through the approved workflow.
