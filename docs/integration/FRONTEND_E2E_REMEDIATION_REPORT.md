# Phase 8 frontend E2E remediation

## Scope and evidence

The reported baseline was 16 passed and 4 failed. Its original failure
artifacts were not available, so the exact cause of that particular run
cannot be proven. The investigation ran the full original suite and each
reported test individually with a loopback API origin, and inspected
Playwright error contexts, trace network records, console errors and
screenshots/trace snapshots. No backend source was changed.

| Reported test                  | Controlled reproduction and classification                                                                                                                                                                                                                           |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Company lifecycle              | With an API base lacking `/api/v1`, the login mock did not match `POST /auth/login`; Vite returned 404 and the UI remained on login. This is a mock/environment mismatch, not a validation or navigation defect.                                                     |
| Responsive authenticated shell | Passed individually and in both controlled baseline suites. The reported failure could not be reproduced or attributed; no original artifact was available.                                                                                                          |
| Responsive company directory   | Login matched, but `/companies` and `/companies/summary` did not match mocks requiring `/api/v1`. The list and summary returned 404; the non-exact Companies heading also collided with the error heading in one run. This is a mock/environment and selector issue. |
| Tenant access restriction      | The login request missed the `/api/v1/**` mock and returned 404 before the authorization check. This is a mock/environment mismatch. The direct navigation guard passes when authenticated.                                                                          |

With `http://127.0.0.1:4173/api/v1`, the original suite passed 20/20.
With `http://127.0.0.1:4173` it passed 17/20, with the three failures
described above; the same three failed individually. A 404 console error
accompanied each unmatched request. The reports' original failures cannot
be equated conclusively with these controlled reproductions.

**Network incident:** During one baseline run an empty PowerShell environment
assignment removed the override instead of overriding `.env.local`; Vite
therefore used the configured Azure API URL. Trace records show two unmocked
GET attempts to `/companies/me` and `/employees/me` ending in
`net::ERR_ABORTED`, with no server address recorded. The trace cannot prove
whether either reached the backend. The remaining observed API requests were
fulfilled or aborted by existing mocks. Subsequent runs used an explicit
loopback base, and the new guard blocks unmatched external requests.

## Contract and security

The backend's `docs/integration/FRONTEND_API_CONTRACT.md`,
`openapi.yaml`, and implementation handoff were reviewed alongside the
frontend inventory. The mocks use the documented success envelope, directory
page and summary shapes, detail/history objects, no-body resend, and
reason-bearing lifecycle requests. The mocked transitions preserve the
documented restore-to-Suspended and `INACTIVE` response mapping. Existing
component and API tests exercise pagination, search, filters and sorting.
The browser test checks blank reasons, audited transitions and the Bearer
header; resend and history remain covered.

Login submits email/password, does not send a Bearer token, and validates the
mocked response before establishing the memory-only session. `/workspace`
remains the role landing route; `/auth/me` is used by account settings, not
as an extra login initialization call. The Super Admin directory is guarded
in the frontend; actual authorization and tenant isolation remain backend
responsibilities and have not been live-verified. Token persistence,
authorization rules, and the production password-reset confirmation gate were
not weakened.

## Remediation

- `playwright.config.ts`: start a fresh test Vite server with an explicit
  loopback `/api/v1` base, prevent reuse of another server, block service
  workers, and retain failure screenshots and traces.
- `e2e/fixtures.ts`, `e2e/network-guard.spec.ts`: install an isolated
  per-context guard before navigation, abort unmatched local API/fetch and
  external traffic, report external requests even when a page mock fulfills
  them, and test the guard. All existing mocked specs import this fixture.
  Page mocks must use `route.fallback()` rather than bypassing the guard with
  `route.continue()`.
- `e2e/attendance.spec.ts`, `e2e/leaves.spec.ts`,
  `e2e/foundation.spec.ts`: mock the role dashboard requests that can race
  with navigation; remove the tenant test's broad silent abort. Company
  tests assert login payloads and role landing readiness.
- `e2e/companies.spec.ts`, `e2e/foundation.spec.ts`: strengthen mandatory
  reason, keyboard, dialog, navigation and document-level overflow checks.
  The directory and shell were checked at 1440, 1024, 768 and 390 CSS pixels;
  the directory retains its horizontally scrollable table. The lazy-loading
  check uses an explicit request gate rather than a timed delay.
- `src/features/companies/CompaniesPage.tsx`: fix a newly confirmed UI
  defect: the controlled details and nested confirmation dialogs did not
  return focus to their invokers. If a successful transition removes an
  action, focus falls back to the details dialog.
- `.github/workflows/ci.yml`: set an inherited invalid API URL in the mocked
  browser job to exercise test-server precedence. Existing quality gates are
  unchanged. `tsconfig.node.json` now typechecks all mocked E2E files.
- `docs/DEVELOPMENT_GUIDE.md`, `docs/FRONTEND_ACCESSIBILITY.md`, and
  `docs/LIVE_INTEGRATION_DEFECT_REGISTER.md` document the isolation and
  accessibility changes. The pre-existing local Azure deployment workflow
  change was preserved, not modified by this remediation.

## Verification

| Check                                                       | Result                                                                                                                     |
| ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`                                                    | Passed; 0 vulnerabilities reported                                                                                         |
| `npm run lint`, `npm run typecheck`, `npm run format:check` | Passed                                                                                                                     |
| `npm run test`                                              | 27 files, 158 tests passed when run alone                                                                                  |
| Playwright, two workers                                     | Two complete runs: 21 passed each, including all 20 original tests and one new guard test; none skipped                    |
| `npm run build`                                             | Passed; local configured HTTPS API base and Azure config present in output. Rollup emitted dependency annotation warnings. |
| `npm audit --audit-level=low`                               | 0 vulnerabilities                                                                                                          |
| Azure config                                                | JSON parsed and validated against the Azure Static Web Apps CLI draft-04 schema                                            |

One concurrent unit run alongside the browser suite and production build had
six timeouts in unrelated dashboard, onboarding and leave tests. The baseline
unit run and a subsequent isolated full run both passed 158/158; no timeout
or retry settings were changed.

## Remaining limitations

- The original reported shell failure and its exact cause remain unverified.
- Guarding requires the shared fixture and correct route usage in future
  mocked tests; the live suite is intentionally separate.
- Only Chromium and the stated viewport widths were checked; no formal
  assistive-technology or WCAG audit was performed.
- Production build verification used the local HTTPS configuration, not the
  deployed Azure variable, CORS or runtime. The backend handoff revision
  mismatch and live integration gates remain open. No deployment, commit,
  push, or Phase 9 work was performed.
