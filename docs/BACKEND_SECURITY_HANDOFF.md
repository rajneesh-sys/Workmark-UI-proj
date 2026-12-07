# Backend security handoff: password-reset request validation

## Status and scope

Production password-reset confirmation remains disabled in the frontend.
This handoff records an outstanding verification gate for backend owners; it
does not assert that a backend vulnerability is confirmed. No backend source,
configuration, or tests were changed in this frontend repository.

## Affected endpoint and request

- Endpoint: `POST /api/v1/auth/password-reset/confirm`
- Request DTO: `PasswordResetConfirmation { token, newPassword }`
- Successful response: `ApiResponse<Void>`

The audited [backend API inventory](./BACKEND_API_INVENTORY.md) documents a
token length of 40–64 characters and a new-password length of 12–72
characters, in addition to the backend password policy. The
[authentication flow audit](./AUTHENTICATION_FLOW.md) records that successful
resets invalidate existing access tokens.

## Existing evidence and verification gap

The backend audit documents report that the current controller applies
`@Valid`, the DTO declares field constraints, and the service validates the
password policy and reset-token validity. The same audits report service-level
reset tests but no controller/API regression tests proving invalid request
fields are rejected at the HTTP binding boundary. Therefore the presence of
annotations and service checks is documented evidence, not proof that
malformed HTTP requests are rejected before password-changing business logic.

This is a missing verification-coverage gap. It must not be described as a
confirmed exploitable backend vulnerability unless testing demonstrates
improper behavior.

Review of backend commit `57baa8743164e29f6a994411c6855466235c75a9`
confirmed the controller's `@Valid` and DTO constraints, expiry check, and a
service-level replay test. It did not establish passing HTTP-boundary tests
for malformed, missing, expired, and reused tokens, nor that the reviewed
commit is deployed. The production gate therefore remains closed.

## Required controller/API regression tests

Add tests through the controller/API boundary for:

1. Missing `token` and missing `newPassword`.
2. Blank or whitespace-only `token` and `newPassword`.
3. Malformed token lengths below 40 and above 64 characters.
4. Password lengths below 12 and above 72 characters.
5. Passwords that satisfy length limits but violate each applicable backend
   password-policy rule.
6. Boundary-valid token/password lengths and a policy-valid password with a
   valid reset token.
7. Expired and invalid reset tokens, asserting the backend's established
   failure status and safe response contract.

For every invalid DTO case, assert HTTP 400 and assert the reset service or
password-changing business logic is not invoked. Also verify that no
password state changes and that sensitive values are not included in logs or
returned error details. For expired/invalid tokens with a structurally valid
DTO, assert the backend's established failure status and safe response
contract; do not infer a new status or response envelope from this handoff.

The expected invalid-field response is HTTP 400 as documented by the
backend audit. The exact error body should match the backend's existing
validation exception contract and be verified by the backend tests rather
than invented by the frontend.

## Security acceptance criteria

- Keep request DTO validation active at the controller boundary.
- Missing, blank, malformed, too-short, too-long, and policy-violating input
  returns HTTP 400 before reset business logic executes.
- Invalid DTO input cannot change a password, consume a reset token, or
  trigger account-token invalidation.
- Boundary-valid DTO input reaches the service only after binding/validation;
  successful reset and expired/invalid token behavior are covered at the API
  boundary.
- Error responses follow the established backend contract and do not expose
  credentials, reset tokens, or internal exception details.
- Backend owners confirm the tests pass in the target release.

## Frontend release gate

Do not enable password-reset confirmation outside development until backend
owners provide evidence that the controller/API regression tests pass against
the target backend release and meet the criteria above. Client-side Zod
validation is for usability only and does not satisfy this gate.

See [authentication implementation](./AUTHENTICATION_IMPLEMENTATION.md),
[known limitations](./KNOWN_LIMITATIONS.md), and the
[security hardening register](./FRONTEND_SECURITY_HARDENING.md).
