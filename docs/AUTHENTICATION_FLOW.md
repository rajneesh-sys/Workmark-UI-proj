# WorkMark authentication flow

**Audit date:** 2026-12-05  
**Source of truth:** `AuthController`, `AuthService`, `JwtService`, `JwtAuthenticationFilter`, `SecurityConfiguration`, auth DTO/entity classes, auth migrations, and backend README.

## Login and access token

1. The client submits `POST /api/v1/auth/login` with `{ "email": "...", "password": "..." }`.
2. The backend normalizes the email, applies login rate limits, authenticates the account, and checks that its company is active when a company is associated with it.
3. Success returns `ApiResponse<AuthResponse>` where `data` contains:

   ```text
   accessToken: string
   tokenType: "Bearer"
   expiresIn: number (seconds)
   user: { id, companyId, employeeId, email, role }
   ```

4. Send subsequent access tokens using `Authorization: Bearer <accessToken>`. The backend does not authenticate with a browser cookie.

The JWT is HMAC-signed and contains the account UUID as `sub`, token-version claim `ver`, issuer (`workmark` by default), audience (`workmark-api` by default), issued-at, and expiry. It does **not** contain trusted role or tenant authorization claims. Expiry defaults to 3600 seconds and must be positive and no greater than 86400 seconds. The signing secret is backend-only and must never be copied into the frontend.

Every request reloads the account and checks the token version. For company accounts it also checks that the company is active. The current role/company association is read from the backend account, so the browser must not treat a role or company ID received at login as authorization.

## Expiry, invalidation, and logout

- No refresh-token endpoint or refresh-token DTO exists. Do not implement an invented refresh flow.
- Missing, malformed, invalid, expired, old-version, or company-inactive bearer credentials do not authenticate; protected routes return the standard 401 response (`Authentication is required`). A valid token with insufficient permission returns 403.
- `POST /api/v1/auth/logout` requires authentication and increments the account's token version. It revokes **all** tokens for that account, including other active sessions.
- Changing password also increments token version. Employee deactivation deactivates linked accounts and increments their versions. Company deactivation causes the filter to reject company users' tokens; reactivation does not restore tokens invalidated for other reasons.
- There is no per-device/per-token revocation or backend session-list endpoint.

## Browser storage recommendation

The backend contract is Bearer-header JWT with `allowCredentials=false` CORS and does not issue HttpOnly cookies. Do not assume cookies are supported, and do not place secrets/signing keys in Vite environment variables.

Recommended initial integration: keep the access token in application memory and clear it on logout or any terminal 401; reauthenticate after a full page reload. This avoids persistent browser token storage but does not provide a persistent session. If product requirements later demand reload persistence, explicitly accept and document the XSS exposure of browser storage and choose the least-persistent option that meets the requirement; do not silently claim `localStorage` is secure. A more durable, HttpOnly-cookie/BFF design requires backend support and a separately reviewed CSRF/CORS contract.

The client should issue logout when possible and clear local user state even if the request fails. Since the endpoint invalidates every token, it may affect other user sessions.

## Account activation and password setup

- `POST /api/v1/auth/activate` accepts `{ token, password }`; the one-time token is high entropy, only its SHA-256 hash is stored, and the default activation TTL is 24 hours (`ACCOUNT_ACTIVATION_TTL`).
- Company onboarding creates a company and inactive first `COMPANY_ADMIN` in one transaction. In `dev`/`test`, setup token can be returned; in `staging`/`prod`, it is queued for SMTP delivery and omitted from the response.
- Employee login creation (`POST /auth/employee-account`) links an active employee and uses the configured activation TTL.
- HR/manager account creation (`POST /auth/company-account`) requires company-admin privileges. The current service uses `PASSWORD_RESET_TTL` (default 30 minutes) for its setup token, an implementation distinction that frontend messaging must not misstate.
- Account activation does not let the user choose or alter a role.
- Passwords must be at least 12 characters, at most 72 UTF-8 bytes, and must not be common, repetitive, or sequential. Use backend responses as final authority; client-side schema checks are only UX.
- Production delivery uses an encrypted transactional outbox and SMTP. The frontend does not receive production setup tokens in API responses and cannot assume a token-bearing response will exist.

## Password reset and change

- `POST /api/v1/auth/password-reset/request` accepts `{ email }` and returns HTTP 202 with a generic message, regardless of account eligibility. A development token may be present only in development/test. Production/staging deliver by the backend outbox.
- `POST /api/v1/auth/password-reset/confirm` accepts `{ token, newPassword }`; successful reset invalidates existing access tokens and the user must log in again.
- **Contract verification:** Backend commit `6d43d867ef4934178e684fee5f9f80c40448cc2d` documents request-body limits, confirmation throttling, and controller-boundary tests for malformed requests, expiry, replay, and revocation. The frontend accepts generic asynchronous `202` only as acknowledgement; it does not assert email delivery or poll for status. Reset confirmation is available only when the explicit `VITE_PASSWORD_RESET_ENABLED=true` build-time flag is set.
- **Deployment gate:** The backend security acceptance report says no deployed revision was tested. Keep the frontend flag unset or `false` until compatible deployment/migrations/workers, async intake, delivery, and authorized operational checks have been verified and release-approved.
- `POST /api/v1/auth/password` is for an authenticated current-password change; it invalidates all current account access tokens.
- Request throttling and cooldowns are backend-controlled. Client retries must be bounded and must not leak whether an account exists.

## Deactivation and account recovery

- Employee deactivation is `PATCH /api/v1/employees/{id}/status?status=INACTIVE`; it deactivates every linked account in the same transaction.
- Reactivating an employee record does not reactivate a user account. An explicit `POST /api/v1/auth/accounts/{accountId}/reactivate` exists for `COMPANY_ADMIN` only and has account/employee-state preconditions.
- No general self-service account deactivation endpoint was found.

## Security and integration requirements

- CORS allows exact configured origins only, permits `Authorization` and `Content-Type`, does not allow credentials, and is empty by default. Backend operators must add the actual frontend origins to `CORS_ALLOWED_ORIGINS`.
- Login rate limits, password-reset rate limits, proxy IP trust, outbox cryptographic key, SMTP settings, and JWT signing key are backend deployment settings. None belongs in the frontend.
- The backend exposes generated OpenAPI JSON at `/v3/api-docs` when `SWAGGER_ENABLED=true`. It is not enabled by default in production and requires authentication unless the backend operator explicitly sets `SWAGGER_PUBLIC=true`. Interactive Swagger UI was removed for security reasons and must not be restored; use Postman or IntelliJ HTTP Client for requests. Never commit bearer tokens or other credentials in collections or `.http` files.
- Error responses have no stable error code; distinguish HTTP status and show safe `message`/field validation data. Do not log access tokens, passwords, reset tokens, or activation tokens.
