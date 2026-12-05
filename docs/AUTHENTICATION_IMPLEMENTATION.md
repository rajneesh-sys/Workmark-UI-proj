# Authentication implementation

## Current state

Phase 2 implements login, logout, forgot-password request, account activation, and role-aware landing using the audited backend contract. Password-reset confirmation is wired for development only; production and preview builds show an unavailable message until backend request-validation behavior is independently verified.

There is no backend refresh-token endpoint and the backend does not issue HttpOnly cookies. The frontend does not invent either mechanism. No JWT signing key or credential is stored in browser code or Vite environment variables.

## In-memory trade-off

The access token exists only in module memory. Reloading or closing the page loses the token and the user must sign in again. This reduces persistence of a bearer token in browser storage but is not a complete XSS defense. Any change to persistence requires explicit security/product approval; cookie/BFF persistence also requires a backend contract and CSRF/CORS review.

On HTTP 401 from a protected request carrying the active Bearer token, the Axios interceptor clears the token once and emits `workmark:unauthorized`. Auth context clears the in-memory user and TanStack Query cache, causing protected routes to redirect to `/login`. Public login, activation, and password-recovery requests do not send the active Bearer token and cannot expire the existing session on their own 401 responses. HTTP 403 does not clear auth state. There is no refresh, retry loop, token logging, or logout request from the 401 interceptor.

Login calls `POST /auth/login`, validates the response envelope and DTO, stores the access token in memory, and uses the returned `user.role` for the landing route. The backend has no granular permission endpoint; route/navigation checks use the audited role matrix only. Logout calls `POST /auth/logout` and always clears the local session/cache afterward. Backend logout invalidates all active tokens for the account, not just this device.

Forgot password calls `POST /auth/password-reset/request` and always displays the generic success copy for a successful HTTP response. The public frontend route `/activate` works for both signed-in and signed-out visitors. It accepts a `?token=` callback or an emailed raw token entered into a masked field, asks for a password and confirmation, and sends only `{ token, password }` to `POST /api/v1/auth/activate`. It displays success only after the backend success envelope is validated; an existing session is left unchanged. Activation/reset pages copy a callback token into transient component state, then remove the parameter using replace navigation before paint. Tokens are not stored in browser storage, and reloading loses transient state. This avoids leaving the action token in the current address or subsequent same-page navigation, but the initial request may still be recorded by hosting infrastructure. The audited backend SMTP source sends a raw token and API instructions rather than a frontend link; coordinate deployed email content and frontend origin with backend owners. Configure an HTTP `Referrer-Policy: no-referrer` header and redact token query values in deployment logs.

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

The Phase 0 audit reported that `AuthController.resetPassword` did not activate DTO validation. In the backend source inspected for Phase 2, the controller now has `@Valid`, and `PasswordResetConfirmation` declares blank/length constraints. However, the backend test search found service-level reset tests but no controller/API regression test proving invalid or missing request fields produce HTTP 400 at the binding boundary. Therefore independent verification remains outstanding, and this UI submits reset confirmation only in development. Client-side checks are usability aids, not a security fix.

Backend acceptance criteria before enabling reset confirmation outside development:

1. Keep `@Valid` on `AuthController.resetPassword`.
2. Add controller/API-level tests for missing, blank, malformed, too-short,
   too-long, and policy-violating fields; assert HTTP 400 before service
   execution and verify no password state changes.
3. Verify boundary-valid input and expired/invalid token behavior through the
   backend contract.
4. Update this limitation only after backend owners confirm the tests pass in
   the target release.

See the [backend security handoff](./BACKEND_SECURITY_HANDOFF.md) and the
full [authentication flow audit](./AUTHENTICATION_FLOW.md).
