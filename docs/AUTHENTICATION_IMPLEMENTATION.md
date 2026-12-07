# Authentication implementation

## Current state

Phase 2 implements login, logout, forgot-password request, account activation, and role-aware landing using the audited backend contract. Password-reset confirmation follows the reviewed backend contract, but production enablement is guarded by `VITE_PASSWORD_RESET_ENABLED`, which defaults to `false` until the deployed backend and operational controls are verified. Pull requests do not deploy Azure previews.

There is no backend refresh-token endpoint and the backend does not issue HttpOnly cookies. The frontend does not invent either mechanism. No JWT signing key or credential is stored in browser code or Vite environment variables.

## In-memory trade-off

The access token exists only in module memory. Reloading or closing the page loses the token and the user must sign in again. This reduces persistence of a bearer token in browser storage but is not a complete XSS defense. Any change to persistence requires explicit security/product approval; cookie/BFF persistence also requires a backend contract and CSRF/CORS review.

On HTTP 401 from a protected request carrying the active Bearer token, the Axios interceptor clears the token once and emits `workmark:unauthorized`. Auth context clears the in-memory user and TanStack Query cache, causing protected routes to redirect to `/login`. Public login, activation, and password-recovery requests do not send the active Bearer token and cannot expire the existing session on their own 401 responses. HTTP 403 does not clear auth state. There is no refresh, retry loop, token logging, or logout request from the 401 interceptor.

Login calls `POST /auth/login`, validates the response envelope and DTO, stores the access token in memory, and uses the returned `user.role` for the landing route. The backend has no granular permission endpoint; route/navigation checks use the audited role matrix only. Logout calls `POST /auth/logout` and always clears the local session/cache afterward. Backend logout invalidates all active tokens for the account, not just this device.

Forgot password calls `POST /auth/password-reset/request`; an HTTP `202` receives generic acknowledgement copy and does not prove email delivery. The form does not poll or automatically retry. The public `/forgot-password` and `/reset-password` routes work for signed-in and signed-out visitors. Reset confirmation sends only `{ token, newPassword }`, never sends a JWT, and on success clears local auth/query state before redirecting to login without automatically authenticating the user. Activation accepts a `?token=` callback or an emailed raw token entered into a masked field, asks for a password and confirmation, and sends only `{ token, password }` to `POST /api/v1/auth/activate`. Activation/reset pages copy callback tokens into transient component state, then remove the parameter using history replacement before paint. Tokens and passwords are not stored in browser storage or React Query mutation state; reloading loses transient token state and permits manual token entry. The initial request may still be recorded by hosting infrastructure, so configure an HTTP `Referrer-Policy: no-referrer`, `Cache-Control: no-store`, and callback query-string redaction.

## Five roles and UX-only guards

The exact backend roles are:

- `SUPER_ADMIN`
- `COMPANY_ADMIN`
- `HR`
- `MANAGER`
- `EMPLOYEE`

The role navigation and `PermissionGuard` are UX boundaries only. HR does not inherit Company Admin-only settings/account operations. Manager access is direct-report scoped. The backend must enforce every request.

The account settings page uses `GET /auth/me` for the supported account
identity fields and does not infer a display name or account activation state.
`POST /auth/password` submits only the current/new password fields. On
success, the backend invalidates every token for that account; the frontend
clears the in-memory token, user context, and TanStack Query cache and requires
a new sign-in. Account provisioning responses are parsed down to the account
identity/role so optional development setup-token fields never enter UI state.

Company Admin can create HR/Manager accounts with the exact backend request
shapes. Company Admin and HR can create an Employee login for an active
employee. There is no account listing/status API, so reactivation and
invitation resend remain unavailable. HR is not granted Company Admin account
provisioning permissions.

## Password-reset verification gate

The frontend contract was reviewed against backend commit
`6d43d867ef4934178e684fee5f9f80c40448cc2d`. It includes asynchronous generic
request `202`, confirmation `200`, the `{token,newPassword}` DTO, 4 KiB
request limits, and HTTP-boundary test coverage for throttling, malformed
requests, expiry, replay, and revocation. This is not evidence that the backend
revision is deployed or operationally approved. Keep
`VITE_PASSWORD_RESET_ENABLED` unset or `false` until the compatible deployed
backend, worker/migration rollout, async queue, SMTP, CORS, hosting security
headers, and authorized staging verification are complete. Changing the flag
requires a new frontend build. Client-side validation is a usability aid, not
a security fix.

See the [backend security handoff](./BACKEND_SECURITY_HANDOFF.md) and the
full [authentication flow audit](./AUTHENTICATION_FLOW.md).
