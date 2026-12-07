# Backend password-reset integration handoff

## Status and evidence boundary

The frontend integration follows backend commit
`6d43d867ef4934178e684fee5f9f80c40448cc2d`, which is the head of
[backend PR #2](https://github.com/rajneesh-sys/WorkMark/pull/2). GitHub
reports that PR as merged. This proves neither that the commit is deployed nor
that the production rollout and operational checks have passed. The backend
security acceptance report explicitly says no deployed revision was tested and
keeps frontend reset enablement unauthorized. The frontend flag therefore
defaults to disabled.

No backend source, configuration, migration, or tests were changed in this
frontend repository.

## Verified frontend contract

The reviewed backend [frontend API contract](https://github.com/rajneesh-sys/WorkMark/blob/6d43d867ef4934178e684fee5f9f80c40448cc2d/docs/integration/FRONTEND_API_CONTRACT.md),
[OpenAPI document](https://github.com/rajneesh-sys/WorkMark/blob/6d43d867ef4934178e684fee5f9f80c40448cc2d/docs/integration/openapi.yaml),
and [password-reset acceptance report](https://github.com/rajneesh-sys/WorkMark/blob/6d43d867ef4934178e684fee5f9f80c40448cc2d/docs/integration/PASSWORD_RESET_SECURITY_ACCEPTANCE.md)
define:

- Public `POST /api/v1/auth/password-reset/request` with `{ "email": "..." }`.
  An HTTP `202` is a generic acknowledgement and does not prove email
  delivery. Eligible, unknown, inactive, suspended, archived, cooldown, and
  account-throttled cases must not be distinguished in frontend UI. Valid
  production/staging intake can return `503` while async intake is disabled
  or the queue is full.
- Public `POST /api/v1/auth/password-reset/confirm` with exactly
  `{ "token": "...", "newPassword": "..." }`. HTTP `200` means confirmation
  succeeded; success invalidates prior JWTs and requires a separate login.
- Email is nonblank, valid, and at most 254 characters. Tokens are nonblank
  and 40–64 characters. Passwords are nonblank, 12–72 Java characters and at
  most 72 UTF-8 bytes; the backend also enforces its common/repetitive/
  sequential password policy.
- Both endpoints enforce a 4 KiB request-body cap. The request boundary
  documents `400`, `413`, `429` for confirmation, `503` for unavailable reset
  intake, and `500`. Confirmation attempts are rate-limited by IP. Reset
  tokens expire, are single-use, and are revoked by password/account/tenant
  security changes.
- `developmentToken` may appear in development/test only. The frontend ignores
  it and never renders or logs it.

The backend PR includes controller-boundary integration tests for malformed
and replayed confirmation requests, reset expiry/revocation, throttling,
request-body limits (including chunked/multibyte bodies), and generic
asynchronous intake behavior. These tests are evidence for the reviewed
backend commit, not for the deployed service.

## Exact prerequisites before enabling the frontend flag

Do not set `VITE_PASSWORD_RESET_ENABLED=true` until backend and release owners
confirm all of the following against the intended deployment:

1. The compatible backend image and migrations are deployed and healthy, and
   no legacy reset workers can process the new queue format.
2. The documented queue drain, migration, token revocation when required,
   backup/restore, and rollback procedure has been rehearsed and completed.
3. Async intake is enabled only on compatible replicas; queue capacity,
   worker progress, outbox failures, and SMTP delivery are monitored.
4. Authorized staging checks verify actual CORS/HTTPS, generic request
   acknowledgements, throttling, expiry, replay, revoked tokens, JWT
   invalidation, tenant isolation, and reset-email links using an authorized
   test mailbox.
5. Hosting and proxy controls redact callback query strings and provide
   `Referrer-Policy: no-referrer` and `Cache-Control: no-store`; no third-party
   tracking runs on callback pages.
6. Release/security owners approve the exact deployed backend image/revision
   and explicitly authorize a new frontend build with the gate enabled.

Do not send automated reset email to real production users as part of browser
tests. Frontend validation and mocked API tests do not satisfy these backend
or deployment prerequisites.

See [deployment readiness](./DEPLOYMENT_READINESS.md),
[frontend security hardening](./FRONTEND_SECURITY_HARDENING.md), and the
backend acceptance report linked above.
