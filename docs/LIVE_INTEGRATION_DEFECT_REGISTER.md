# Live integration defect register

**Status:** Live verification has not run. No live defects are confirmed.

| ID                 | Severity             | Observation                                                                                                                  | Evidence                                                                | Status / next action                                                                                                   |
| ------------------ | -------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| LIVE-BLOCK-01      | Release blocker      | No approved frontend/API target, role credentials, test tenants, or explicit test-data authorization are available           | Phase 8 preflight; see [test report](./LIVE_INTEGRATION_TEST_REPORT.md) | Open. Obtain authorized isolated environment details; do not send requests before approval                             |
| LIVE-UNVERIFIED-02 | Unverified           | Tenant isolation, manager direct-report restrictions, and employee self-scope have not been tested against a running backend | No live requests were made                                              | Open. Execute approved negative/positive scenarios in [tenant verification](./TENANT_ISOLATION_VERIFICATION.md)        |
| LIVE-UNVERIFIED-03 | Unverified           | CORS, deployed TLS, callback headers/log redaction, and backend health are not verified for a target deployment              | No target deployment supplied                                           | Open. Verify against the approved deployment and attach sanitized evidence                                             |
| LIVE-GATE-04       | Backend release gate | Password-reset request binding lacks the controller/API regression evidence required by the existing security handoff        | See [backend security handoff](./BACKEND_SECURITY_HANDOFF.md)           | Keep production reset confirmation disabled until backend owners meet and independently verify the acceptance criteria |

The first entry is an environment/authorization blocker, not an observed
product defect. The remaining entries are explicitly unverified or
backend-dependent; they must not be reported as confirmed vulnerabilities.
Update this table only with reproducible evidence from an authorized target.
