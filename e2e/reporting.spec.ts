import { expect, mockTenantDashboard, test } from "./fixtures";

const companyId = "22222222-2222-4222-8222-222222222222";
const employeeId = "11111111-1111-4111-8111-111111111111";
const timestamp = "2026-03-10T08:00:00Z";
const emptyPage = {
  content: [],
  pageNumber: 0,
  pageSize: 20,
  totalElements: 0,
  totalPages: 0,
  first: true,
  last: true,
};

const testRoles = [
  "COMPANY_ADMIN",
  "HR",
  "MANAGER",
  "EMPLOYEE",
  "SUPER_ADMIN",
] as const;

for (const role of testRoles) {
  test(`reporting route and navigation for ${role}`, async ({ page }) => {
    await mockTenantDashboard(page, companyId, employeeId);
    let exportFailure: number | null = null;
    await page.route("**/api/v1/**", async (route) => {
      const { pathname } = new URL(route.request().url());
      let data: unknown = emptyPage;

      if (pathname === "/api/v1/companies/summary") {
        data = {
          totalCompanies: 0,
          activeCompanies: 0,
          suspendedCompanies: 0,
          archivedCompanies: 0,
          pendingAdminActivationCompanies: 0,
        };
      } else if (pathname === "/api/v1/reporting/workforce/summary") {
        data = {
          total: 0,
          active: 0,
          inactive: 0,
          departments: emptyPage,
        };
      } else if (pathname.startsWith("/api/v1/reporting/")) {
        data =
          pathname === "/api/v1/reporting/leave/upcoming"
            ? { requestCount: 0, employeeCount: 0, page: emptyPage }
            : pathname === "/api/v1/reporting/leave/pending"
              ? {
                  pendingRequestCount: 0,
                  activeEmployeeRequestCount: 0,
                  unknownSubmissionCount: 0,
                  page: emptyPage,
                }
              : { page: emptyPage };
      }

      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "OK",
          data,
          timestamp,
        }),
      });
    });
    await page.route("**/api/v1/auth/login", async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "OK",
          data: {
            accessToken: "test-access-token",
            tokenType: "Bearer",
            expiresIn: 3600,
            user: {
              id: "33333333-3333-4333-8333-333333333333",
              companyId: role === "SUPER_ADMIN" ? null : companyId,
              employeeId: role === "EMPLOYEE" ? employeeId : null,
              email: "workmark-user@example.test",
              role,
            },
          },
          timestamp,
        }),
      });
    });
    await page.route("**/api/v1/reporting/exports/**", async (route) => {
      const url = new URL(route.request().url());
      const type = url.pathname.split("/").at(-1);
      if (exportFailure) {
        await route.fulfill({ status: exportFailure, body: "{}" });
        return;
      }
      const format = url.searchParams.get("format");
      await route.fulfill({
        contentType:
          format === "csv"
            ? "text/csv"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers: {
          "Content-Disposition": `attachment; filename="workmark-${type}.${format}"`,
        },
        body: "mock report",
      });
    });

    await page.goto("/login");
    await page.getByLabel("Email address").fill("workmark-user@example.test");
    await page.getByRole("textbox", { name: "Password" }).fill("test-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/workspace$/);

    if (role === "SUPER_ADMIN") {
      await expect(
        page.getByRole("link", { name: "Reports", exact: true }),
      ).toHaveCount(0);
      await page.evaluate(() => {
        history.pushState(null, "", "/reporting");
        window.dispatchEvent(new PopStateEvent("popstate"));
      });
      await expect(page).toHaveURL(/\/forbidden$/);
      return;
    }

    await page.getByRole("link", { name: "Reports", exact: true }).click();
    await expect(page).toHaveURL(/\/reporting$/);
    await expect(
      page.getByRole("heading", { name: "Reports & analytics" }),
    ).toBeVisible();
    await expect(page.getByRole("tab", { name: "Attendance" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Leave" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Overview" })).toHaveCount(
      role === "EMPLOYEE" ? 0 : 1,
    );
    const reportSelect = page.getByLabel("Export report");
    const exportButton = page.getByRole("button", {
      name: "Export",
      exact: true,
    });
    const restrictedReports = [
      "workforce-summary",
      "employee-directory",
      "leave-pending",
    ];
    if (role === "EMPLOYEE") {
      for (const type of restrictedReports) {
        await expect(
          reportSelect.locator(`option[value="${type}"]`),
        ).toHaveCount(0);
      }
      exportFailure = 403;
      await exportButton.click();
      await expect(page.locator("p.reporting-note[role=status]")).toContainText(
        "You don’t have permission",
      );
      return;
    }

    await page.getByLabel("From", { exact: true }).fill("");
    await page.getByLabel("To", { exact: true }).fill("");
    await expect(exportButton).toBeDisabled();
    for (const type of restrictedReports) {
      await reportSelect.selectOption(type);
      await expect(exportButton).toBeEnabled();
      for (const format of ["csv", "xlsx"]) {
        await page.getByLabel("Format").selectOption(format);
        const requestPromise = page.waitForRequest((request) =>
          new URL(request.url()).pathname.endsWith(`/exports/${type}`),
        );
        const downloadPromise = page.waitForEvent("download");
        await exportButton.click();
        const request = await requestPromise;
        const download = await downloadPromise;
        expect([...new URL(request.url()).searchParams.entries()]).toEqual([
          ["format", format],
        ]);
        expect(download.suggestedFilename()).toBe(`workmark-${type}.${format}`);
        await expect(exportButton).toBeEnabled();
      }
    }
    await page.getByLabel("From", { exact: true }).fill("2026-03-01");
    await page.getByLabel("To", { exact: true }).fill("2026-03-31");
    for (const type of [
      "joining-trend",
      "attendance-records",
      "attendance-monthly",
      "leave-requests",
      "leave-upcoming",
    ]) {
      await reportSelect.selectOption(type);
      for (const format of ["csv", "xlsx"]) {
        await page.getByLabel("Format").selectOption(format);
        const requestPromise = page.waitForRequest((request) =>
          new URL(request.url()).pathname.endsWith(`/exports/${type}`),
        );
        const downloadPromise = page.waitForEvent("download");
        await exportButton.click();
        const request = await requestPromise;
        await downloadPromise;
        expect(Object.fromEntries(new URL(request.url()).searchParams)).toEqual(
          {
            from: "2026-03-01",
            to: "2026-03-31",
            format,
          },
        );
        await expect(exportButton).toBeEnabled();
      }
    }
    exportFailure = 413;
    await exportButton.click();
    await expect(page.locator("p.reporting-note[role=status]")).toContainText(
      "The export exceeds the report size limit",
    );
  });
}
