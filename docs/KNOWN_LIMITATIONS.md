# Known limitations

These are intentional backend/API boundaries, not missing frontend promises.

## Backend/API limitations

- The backend has no refresh-token endpoint. The frontend uses an in-memory auth integration point; page reload loses the session.
- No HttpOnly cookie authentication/BFF contract exists.
- There is no company listing, company-by-ID detail, or company status-history read API. Super Admin can onboard companies but cannot see a platform company directory or status timeline.
- General dashboards, company/platform analytics, reports/exports, and a notification feed are unsupported by the backend. Current role dashboards use only returned employee, department, leave, attendance, and company records; no fake production numbers or activity are displayed.
- Manager access is direct-report only. The frontend must never broaden returned data to company-wide scope.
- Attendance summary is one employee and one month, not a company-wide analytics API.
- There is no dedicated attendance open-session read endpoint. The UI checks recent company-date records, but older open sessions are confirmed only by the backend when an action is submitted; 404/409 responses trigger a refresh.
- There is no employee attendance regularization, correction approval/cancellation, shift, schedule, attendance policy, department/status filtering, company-wide summary, or attendance report endpoint. Corrections are direct Company Admin/HR operations with immutable audit history.
- Daily attendance returns recorded rows only. A missing row does not establish absence; only backend-returned monthly summary counts may be shown as absence totals.
- Attendance timestamps are instants and rely on a valid company IANA timezone for display. If the timezone cannot be loaded, time-dependent attendance UI is withheld.
- There is no `GET /leaves/{id}` endpoint or company-wide all-status leave request list. The frontend opens details from an authorized list result and loads status history separately; HR/Admin historical records are selected by employee.
- There is no leave calendar endpoint or backend support for holidays, weekends, half-days, or partial-day requests. Leave duration is inclusive calendar days.
- Leave types are fixed backend enums with no CRUD endpoint. The backend rejects nonzero carry-forward expiry and does not ledger unpaid leave.
- The backend remains authoritative for status transitions, request overlap, employee eligibility, policy configuration, leave balance sufficiency, manager direct-report access, and balance transaction limits.
- Employee activation and login-account creation are distinct backend workflows. Creating an employee does not create a login. Reactivating an employee record does not reactivate a previously deactivated linked account.
- The backend has no account list, account detail/status, invitation resend/history, or generic role-change API. Company Admin account reactivation exists only when a valid account ID is already known, but the frontend has no supported source to discover eligible IDs and does not offer reactivation.
- Account creation may return a setup token in development/test. The frontend deliberately strips it, so account setup delivery for non-production environments must be coordinated with backend delivery/configuration rather than relying on the UI to reveal the token.
- The Super Admin UI supports onboarding and changing status only for the company ID returned from that onboarding request. There is no company listing/details/history API to identify and manage arbitrary companies safely in a platform directory.
- Backend commit `37b87392f5fe86deeebe195491aed9f1f29fec27` has no Company Admin activation-status or activation-resend endpoint and no archive, restore, permanent deletion, or dedicated suspension operation. The Companies page explains these gaps; `INACTIVE` is not an archival state.
- Password-reset throttling at that backend commit returns a generic HTTP 202, including when no new message is sent. Its default cooldown is deployment-configurable and is not exposed to the client; the frontend only shows a countdown if a 429 response supplies an accessible valid Retry-After header.
- HR can create Employee logins but cannot provision HR/Manager roles, reactivate accounts, or update company profile. Company Admin alone provisions HR/Manager accounts.
- Company timezone changes are validated in the browser, confirmed with an attendance-impact notice, and then validated again by the backend. Historical attendance is not rewritten.

## Backend security issue to track

`POST /api/v1/auth/password-reset/confirm` currently applies `@Valid` to its request DTO, and the service validates the reset token and password policy. However, no controller/API regression test was found to verify request binding for invalid/missing fields. Password-reset confirmation is therefore development-only; preview/production builds do not submit it. Backend owners must verify invalid/missing/too-short DTO fields return HTTP 400 before this gate can be removed. Frontend validation is not a security fix.

## Deployment-dependent token exposure

Activation/reset action tokens are now captured into transient frontend state
and removed from the URL after the initial document load. `index.html` sets a
`no-referrer` meta policy, but the deployment must also send the corresponding
HTTP response header, enforce HTTPS, set `Cache-Control: no-store` for
callback responses, redact `token` query values from access, CDN, proxy,
analytics, and error logs, and avoid third-party tracking on callback pages.
Frontend code cannot prevent the first request URL from reaching hosting
infrastructure. No production host, cache, tracking, or log pipeline has been
verified; the overall finding remains open until those deployment controls
are confirmed.

Because action tokens are not persisted, reloading after URL cleanup loses the
token. For activation, the user can re-enter an unexpired, unused token from
the invitation or reopen the link; password reset still requires a fresh link.

## Foundation implementation boundaries

- Leave and attendance pages use audited backend contracts but have not been claimed as live-integrated without testing against a running backend.
- Employee, department, company profile, and onboarding operations have typed services, but live integration has not been claimed unless validated against a running backend.
- The API client and typed DTOs are foundations; they do not prove a live backend connection.
- Role guards affect UX only; server authorization remains mandatory.
- CORS must be configured by backend deployment operators with exact frontend origins.
- Browser smoke tests require Playwright Chromium to be installed locally.
- No complete axe/WCAG scan, assistive-technology test, Lighthouse run, or production performance measurement has been performed.
- The workspace was not a Git repository at the start of this work; remote and repository identity remain to be configured through the approved workflow.

## Phase 8 live verification

- Full live backend verification remains **blocked**, not passed: the user
  reported partial integration success, but five role credentials, isolated
  test tenants, and full test-data authorization have not been established.
- Earlier troubleshooting used unauthenticated CORS probes. The current
  activation investigation performed no live requests, writes, or email
  access. Existing mocked frontend tests are not live integration evidence.
- The opt-in `npm run e2e:live` harness currently verifies only the public
  health endpoint and role-specific login/current-user identity. Tenant
  isolation, direct-report negative cases, business mutations, and full
  workflow acceptance remain unimplemented or unverified.
- Do not run live tests against production or customer data. Follow the
  [test plan](./LIVE_INTEGRATION_TEST_PLAN.md); release remains blocked by
  the [acceptance matrix](./RELEASE_ACCEPTANCE_MATRIX.md).
