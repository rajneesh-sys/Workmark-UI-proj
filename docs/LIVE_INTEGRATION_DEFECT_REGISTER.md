# Live integration defect register

**Status:** The user reported Azure connectivity, Super Admin login, onboarding,
and activation-email delivery, followed by an activation failure. These
reports were not independently reproduced in this task. No live activation
or other live mutation was performed during this investigation.

| ID                 | Severity             | Observation                                                                                                                  | Evidence                                                                | Status / next action                                                                                                   |
| ------------------ | -------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| LIVE-BLOCK-01      | Release blocker      | No approved frontend/API target, role credentials, test tenants, or explicit test-data authorization are available           | Phase 8 preflight; see [test report](./LIVE_INTEGRATION_TEST_REPORT.md) | Open. Obtain authorized isolated environment details; do not send requests before approval                             |
| LIVE-UNVERIFIED-02 | Unverified           | Tenant isolation, manager direct-report restrictions, and employee self-scope have not been tested against a running backend | No live requests were made                                              | Open. Execute approved negative/positive scenarios in [tenant verification](./TENANT_ISOLATION_VERIFICATION.md)        |
| LIVE-UNVERIFIED-03 | Unverified           | CORS, deployed TLS, callback headers/log redaction, and backend health are not verified for a target deployment              | No target deployment supplied                                           | Open. Verify against the approved deployment and attach sanitized evidence                                             |
| LIVE-GATE-04       | Backend release gate | Password-reset request binding lacks the controller/API regression evidence required by the existing security handoff        | See [backend security handoff](./BACKEND_SECURITY_HANDOFF.md)           | Keep production reset confirmation disabled until backend owners meet and independently verify the acceptance criteria |

## Account activation investigation

| ID          | Classification                 | Evidence and remediation                                                                                                                                                                                                                                                                                                                              | Status                                                                                                              |
| ----------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| LIVE-ACT-01 | Confirmed frontend defect      | The frontend `/activate` route was under `PublicRoute`, which redirected already-authenticated visitors to `/workspace` before the activation page could capture the token. The route now permits both signed-in and signed-out visitors, while protected routes remain unchanged.                                                                    | Fixed in frontend; mocked browser verification only                                                                 |
| LIVE-ACT-02 | Confirmed frontend defect      | The Axios interceptor attached the active Bearer token to all auth calls, including public activation. A 401 on such a request could clear the current session. Public login, activation, and password recovery calls now explicitly suppress Bearer injection; protected-request 401 handling is unchanged.                                          | Fixed in frontend; mocked interceptor verification only                                                             |
| LIVE-ACT-03 | Backend integration dependency | The inspected backend `SmtpAccountTokenDelivery` source sends a raw one-time token and instructs the recipient to call the API; it does not provide a frontend activation link. The frontend now accepts an emailed token through a transient, masked input at `/activate`. The actual deployed email template/build was not independently inspected. | Coordinate delivery of an approved frontend `/activate` link or instructions with backend owners; not live-verified |
| LIVE-ACT-04 | User-reported live failure     | The actual email contents, navigation URL, failed activation request/status, and deployed backend version have not been independently observed. The frontend defects above are reproducible but cannot be asserted as the sole cause of this specific incident.                                                                                       | Pending authorized live verification with sanitized evidence                                                        |

`LIVE-BLOCK-01` and the initial lack-of-target observations describe the
earlier preparation run, not the current user's reported live activity. Tenant
isolation, complete role coverage, and deployment controls remain unverified.

## Recovery and company-management contract reconciliation (superseded)

The supplied backend handoff describes implementation based on
`cfa337f0234c67a8a7819e1a905bc80bf833dcdc`, while the local backend checkout
is clean at `af68e3a7e1463529d272ebc7481de37565be1c19`. This is a handoff
revision-metadata mismatch; confirm the deployed revision contains the
documented implementation before live integration.

| ID           | Classification          | Evidence and action                                                                                                                                                                                                                                       | Status                                             |
| ------------ | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| LIVE-REC-01  | Recovery UX             | Reset requests return the same HTTP 202 for eligible, ineligible, throttled, cooldown, and existing-token cases. The frontend permits another request, prevents simultaneous submissions, and does not infer delivery.                                    | Implemented; mocked tests only                     |
| LIVE-REC-02  | Gateway integration     | The inspected backend does not return 429 for reset throttling or a Retry-After header. If an intermediary returns 429 with an exposed valid Retry-After, the UI waits until its deadline; absent or invalid headers do not create an invented countdown. | Implemented; mocked tests only                     |
| LIVE-COMP-01 | Backend integration gap | No company list, arbitrary detail, admin activation-status, activation-resend, archive, restore, or deletion API exists in this commit.                                                                                                                   | Open; requires backend APIs and verified contracts |
| LIVE-COMP-02 | Backend integration gap | Company status supports ACTIVE and INACTIVE only, with no dedicated suspension workflow. The existing confirmed action remains limited to the company returned by onboarding.                                                                             | Supported subset only; no live mutations performed |

## Phase 8 company-management integration update

The supplied backend handoff describes implementation based on
`cfa337f0234c67a8a7819e1a905bc80bf833dcdc`, while the local backend checkout
is clean at `af68e3a7e1463529d272ebc7481de37565be1c19`. This is a handoff
revision-metadata mismatch; confirm the deployed revision contains the
documented implementation before live integration.

The new contract supports the platform directory, summary, company details,
lifecycle history, reason-required suspend/reactivate/archive/restore, and
eligible Company Admin activation resend. The frontend implements these
operations with mocked tests only. Permanent deletion/purge and company codes
remain unsupported. Restore returns a company to Suspended, not Active.

Required live integration: in an authorized isolated environment, verify
Super Admin-only list/detail/history, allowed filter/sort/page behavior,
status transitions and mandatory reasons, token invalidation, restore-to-
suspended semantics, activation resend/cooldown and delivered `/activate`
links, SMTP/outbox behavior, and error responses. Do not test these against
production/customer data or trigger resend/mutations without authorization.
Keep the password-reset confirmation release gate open until staging security
and deployment checks in the backend handoff are independently satisfied.

## Phase 8 mocked E2E remediation

| ID          | Classification                | Evidence and status                                                                                                                                                                                                                                                                                                                                        |
| ----------- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E2E-ENV-01  | Test isolation defect         | Mocks depended on the API base path and a reused or locally configured Vite server; unmatched requests could escape. The mocked suite now starts its own loopback server and blocks/report unexpected requests. See the [remediation report](./integration/FRONTEND_E2E_REMEDIATION_REPORT.md) for reproduction results and the baseline network incident. |
| E2E-A11Y-02 | Frontend accessibility defect | Company details and nested action confirmations did not restore focus to their invoking controls. Fixed and covered by keyboard E2E checks.                                                                                                                                                                                                                |
| E2E-RESP-03 | Unverified reported failure   | The reported shell overflow failure did not reproduce in controlled baseline runs. The expanded viewport checks pass; the original failure cause remains unknown.                                                                                                                                                                                          |

These mocked results do not close any live backend, tenant isolation,
deployment, or password-reset security gate above.
