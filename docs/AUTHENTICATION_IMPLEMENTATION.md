# Authentication implementation

## Current state

Phase 2 implements login, logout, forgot-password request, account activation, and role-aware landing using the audited backend contract. Password-reset confirmation is wired for development only; production and preview builds show an unavailable message until backend request-validation behavior is independently verified.

There is no backend refresh-token endpoint and the backend does not issue HttpOnly cookies. The frontend does not invent either mechanism. No JWT signing key or credential is stored in browser code or Vite environment variables.

## In-memory trade-off

The access token exists only in module memory. Reloading or closing the page loses the token and the user must sign in again. This reduces persistence of a bearer token in browser storage but is not a complete XSS defense. Any change to persistence requires explicit security/product approval; cookie/BFF persistence also requires a backend contract and CSRF/CORS review.

On HTTP 401 from a request carrying the active Bearer token, the Axios interceptor clears the token once and emits `workmark:unauthorized`. Auth context clears the in-memory user and TanStack Query cache, causing protected routes to redirect to `/login`. Unauthenticated login 401 responses are not treated as expired sessions. HTTP 403 does not clear auth state. There is no refresh, retry loop, token logging, or logout request from the 401 interceptor.

Login calls `POST /auth/login`, validates the response envelope and DTO, stores the access token in memory, and uses the returned `user.role` for the landing route. The backend has no granular permission endpoint; route/navigation checks use the audited role matrix only. Logout calls `POST /auth/logout` and always clears the local session/cache afterward. Backend logout invalidates all active tokens for the account, not just this device.

Forgot password calls `POST /auth/password-reset/request` and always displays the generic success copy for a successful HTTP response. Activation calls `POST /auth/activate` with the supplied token and a new password. The frontend reads tokens from a `?token=` query parameter as a callback convention; the backend does not specify the email link format, so email templates and deployed frontend origins must be coordinated.

## Five roles and UX-only guards

The exact backend roles are:

- `SUPER_ADMIN`
- `COMPANY_ADMIN`
- `HR`
- `MANAGER`
- `EMPLOYEE`

The role navigation and `PermissionGuard` are UX boundaries only. HR does not inherit Company Admin-only settings/account operations. Manager access is direct-report scoped. The backend must enforce every request.

## Password-reset verification gate

The Phase 0 audit reported that `AuthController.resetPassword` did not activate DTO validation. In the backend source inspected for Phase 2, the controller now has `@Valid`, and `PasswordResetConfirmation` declares blank/length constraints. However, the backend test search found service-level reset tests but no controller/API regression test proving invalid or missing request fields produce HTTP 400 at the binding boundary. Therefore independent verification remains outstanding, and this UI submits reset confirmation only in development. Client-side checks are usability aids, not a security fix.

Backend acceptance criteria before enabling reset confirmation outside development:

1. Keep `@Valid` on `AuthController.resetPassword`.
2. Add controller/API-level tests for missing/blank token and password, password below the minimum, and boundary-valid input; assert malformed DTOs return HTTP 400 before service execution.
3. Verify valid reset and expired/invalid token behavior through the deployed backend contract.
4. Update this limitation only after backend owners confirm the fix and tests in the target release.

See the full [authentication flow audit](./AUTHENTICATION_FLOW.md).
