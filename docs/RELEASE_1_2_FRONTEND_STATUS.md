# WorkMark Release 1.2 frontend status

## Audit basis

This audit compares the current frontend with the checked-out backend source,
not the Release 1.2 design documents. The backend contains the V19 holiday
calendar migration and `HolidayCalendarController`. Its general integration
OpenAPI file does not describe the holiday endpoints; the controller
annotations and DTOs are the available implementation contract.

The Release 1.2 planning documents describe future leave-policy, attendance
policy, and regularization work. The current backend tree has no regularization
controller, DTOs, service, tables, or migration beyond V19. Its attendance
correction endpoint remains an HR/Company Admin operation and is not an
employee regularization workflow.

## Implemented frontend scope

| Capability              | Backend contract                                                                                                                                   | Frontend behavior                                                                                                                                                                                          |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| List company calendars  | `GET /companies/{companyId}/holiday-calendars`                                                                                                     | Reads the authenticated tenant's company ID from `GET /companies/me`; can filter returned calendars by year.                                                                                               |
| Calendar details        | `GET /companies/{companyId}/holiday-calendars/{calendarId}`                                                                                        | Reads and runtime-validates the selected calendar.                                                                                                                                                         |
| Create a draft calendar | `POST /companies/{companyId}/holiday-calendars` with `calendarName`, `year`, `effectiveFrom`, and optional `effectiveTo`                           | HR and Company Admin only; supplies the company ID returned by `/companies/me`; validates DTO lengths, date shape/order and year range. Backend caller-to-company verification is a release blocker below. |
| List holidays           | `GET /companies/{companyId}/holiday-calendars/{calendarId}/holidays`                                                                               | Displays mandatory/optional type, date, and description.                                                                                                                                                   |
| Add a holiday           | `POST /companies/{companyId}/holiday-calendars/{calendarId}/holidays` with `holidayDate`, `holidayName`, `holidayType`, and optional `description` | HR and Company Admin only; draft calendars only; validation and duplicate/state conflicts are shown.                                                                                                       |
| Publish a calendar      | `POST /companies/{companyId}/holiday-calendars/{calendarId}/publish`                                                                               | HR and Company Admin only; requires at least one holiday; confirmation before publish. Published calendar is shown read-only.                                                                              |
| Archive a calendar      | `POST /companies/{companyId}/holiday-calendars/{calendarId}/archive`                                                                               | HR and Company Admin only; confirmation; archived calendar remains visible.                                                                                                                                |

These endpoints return direct JSON DTO/list bodies (not the usual
`ApiResponse.data` envelope). The holiday API service validates those response
shapes at runtime. Authentication, HTTP status normalization, and 401 handling
continue through the shared Axios client. TanStack Query caches data by
company/calendar and invalidates after successful mutations and 409 conflicts.

## RBAC and tenant presentation

| Role          | Holiday calendar read                                                      | Holiday calendar write                                                                            | Route       |
| ------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ----------- |
| SUPER_ADMIN   | Not exposed: this is a tenant-scoped UI and has no current-company context | Backend controller permits write operations, but the UI does not expose a target-company selector | Hidden      |
| COMPANY_ADMIN | Yes                                                                        | Create/add/publish/archive                                                                        | `/holidays` |
| HR            | Yes                                                                        | Create/add/publish/archive                                                                        | `/holidays` |
| MANAGER       | Yes                                                                        | No                                                                                                | `/holidays` |
| EMPLOYEE      | Yes                                                                        | No                                                                                                | `/holidays` |

The UI always obtains the company ID from the authenticated `/companies/me`
response; it does not accept a tenant ID from a route or form. Frontend role
checks are only presentation controls: backend authorization and tenant checks
remain authoritative. HTTP 400/401/403/404/409/429 responses use the existing
shared API error handling and are displayed without success-shaped fallbacks.

**Tenant-isolation blocker:** the checked-in holiday service verifies that a
calendar belongs to the `companyId` supplied in the URL, but it does not
compare that ID with the authenticated user's company. `HolidaySecurityContext`
exposes the principal company ID but the controller/service do not use it for
that comparison; several read routes are only protected by the global
authenticated-request rule. The frontend sends only the company ID from
`/companies/me`, which is appropriate UX scoping but cannot enforce tenant
security. Backend enforcement and authorized cross-tenant integration tests
are required before release. The backend repository was not modified.

## Verified backend limitations / blocked work

- **Holiday updates and deletion:** no `PUT`, `PATCH`, or `DELETE` calendar or
  holiday endpoints exist. Published calendars and their holidays are
  immutable. The frontend does not show edit/delete controls.
- **Weekly-off configuration and employee assignments:** backend write/check
  operations exist, but there is no corresponding list API, the calendar
  mapper does not return those collections, and company/department/location
  assignment endpoints are absent. They are not represented as fully
  manageable frontend workflows.
- **Leave policies:** current request/view DTOs only support annual allocation,
  carry-forward limit/expiry, negative balance, and active state. The current
  frontend already submits these exact fields. The backend README says
  non-zero carry-forward expiry is rejected; no accrual, policy versioning,
  assignment, holiday-adjusted quote, or holiday-aware authoritative leave
  calculation API exists in this tree. Leave days remain backend-provided;
  the frontend does not calculate holiday adjustments.
- **Attendance regularization:** no employee request/history/review endpoints
  or Release 1.2 tables exist. No regularization UI is fabricated. Existing
  `/attendance/{id}/corrections` is explicitly separate and remains limited to
  Company Admin and HR.
- **Holiday/calendar exports and live integration:** no holiday export
  endpoint or authorized staging target/credentials were provided. No live
  backend test is claimed.

## Validation and release readiness

Frontend unit/API contract tests cover exact holiday paths, request shapes,
direct response validation, role-specific controls, and form validation.
Playwright tests cover browser workflows using local route fixtures only.
Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run e2e`, and
`npm run build` in the frontend repository. Live staging verification and
tenant-boundary integration tests need an authorized staging environment,
which was not provided. This session has no GitHub PR-creation capability.
The feature branch was created from `WM-UI-0001`, which is two commits ahead
of `main`; a PR base must be selected deliberately to avoid including those
earlier reporting commits.

**Assessment:** holiday calendar read and lifecycle management is implemented
against the delivered controller contract, but Release 1.2 as a whole is not
production-ready. Backend holiday tenant enforcement, leave/attendance
features planned but absent from the backend, auxiliary holiday
assignment/weekly-off management, and live integration remain blockers.
