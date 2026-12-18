import type { Page } from "@playwright/test";
import { expect, mockTenantDashboard, test } from "./fixtures";

const employeeId = "11111111-1111-4111-8111-111111111111";
const companyId = "22222222-2222-4222-8222-222222222222";
const timestamp = "2026-03-10T08:00:00Z";

function envelope(data: unknown) {
  return {
    success: true,
    message: "OK",
    data,
    timestamp,
  };
}

function emptyPage() {
  return {
    content: [],
    pageNumber: 0,
    pageSize: 20,
    totalElements: 0,
    totalPages: 0,
    first: true,
    last: true,
  };
}

async function signIn(page: Page, role: string) {
  await page.route("**/auth/login", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        envelope({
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
        }),
      ),
    });
  });
  await page.goto("/login");
  await page.getByLabel("Email address").fill("workmark-user@example.test");
  await page.getByRole("textbox", { name: "Password" }).fill("test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/workspace");
}

test("employee attendance is responsive and reads only self-scoped data", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockTenantDashboard(page, companyId, employeeId);
  await page.route("**/companies/me", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        envelope({
          id: companyId,
          companyName: "WorkMark Test",
          email: "company@example.test",
          phone: null,
          address: null,
          timeZoneId: "UTC",
          status: "ACTIVE",
          createdAt: timestamp,
          updatedAt: timestamp,
        }),
      ),
    });
  });
  await page.route("**/attendance/mine**", async (route) => {
    expect(route.request().url()).not.toContain("employeeId");
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(envelope(emptyPage())),
    });
  });
  await page.route("**/attendance/summary/monthly**", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        envelope({
          employeeId,
          year: 2026,
          month: 3,
          inProgressDays: 0,
          presentDays: 0,
          absentDays: 0,
          halfDays: 0,
          lateDays: 0,
          onLeaveDays: 0,
          totalWorkingMinutes: 0,
        }),
      ),
    });
  });

  await signIn(page, "EMPLOYEE");
  await page.evaluate(() => {
    window.history.pushState({}, "", "/attendance");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });

  await expect(
    page.getByRole("heading", { name: "My attendance" }),
  ).toBeVisible();
  expect(
    await page.locator("body").evaluate((body) => body.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("Super Admin cannot open tenant attendance routes directly", async ({
  page,
}) => {
  await signIn(page, "SUPER_ADMIN");
  await page.evaluate(() => {
    window.history.pushState({}, "", "/attendance");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });

  await expect(
    page.getByRole("heading", { name: "You don’t have access" }),
  ).toBeVisible();
});

test("employee can check out a legacy open session from an older date", async ({
  page,
}) => {
  await mockTenantDashboard(page, companyId, employeeId);
  const legacy = {
    id: "44444444-4444-4444-8444-444444444444",
    companyId,
    employeeId,
    attendanceDate: "2025-01-01",
    checkInTime: "2025-01-01T22:00:00Z",
    checkOutTime: null,
    totalWorkingMinutes: null,
    status: "PRESENT",
  };
  let open = true;
  await page.route("**/attendance/open**", async (route) => {
    expect(new URL(route.request().url()).searchParams.has("employeeId")).toBe(
      false,
    );
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(envelope(open ? legacy : null)),
    });
  });
  await page.route("**/attendance/summary/monthly**", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        envelope({
          employeeId,
          year: 2026,
          month: 1,
          inProgressDays: 0,
          presentDays: 0,
          absentDays: 0,
          halfDays: 0,
          lateDays: 0,
          onLeaveDays: 0,
          totalWorkingMinutes: 0,
        }),
      ),
    });
  });
  await page.route("**/attendance/check-out", async (route) => {
    open = false;
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        envelope({
          ...legacy,
          checkOutTime: "2025-01-02T06:00:00Z",
          totalWorkingMinutes: 480,
        }),
      ),
    });
  });
  await signIn(page, "EMPLOYEE");
  await page.evaluate(() => {
    window.history.pushState({}, "", "/attendance");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await page.getByRole("button", { name: "Check out", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Confirm check-out" })
    .click();
  await expect(
    page.getByRole("button", { name: "Check in", exact: true }),
  ).toBeVisible();
});

test("employee sees in-progress and final checkout status from the API", async ({
  page,
}) => {
  await mockTenantDashboard(page, companyId, employeeId);
  const date = new Date().toISOString().slice(0, 10);
  let record: Record<string, unknown> | null = null;
  await page.route("**/attendance/open**", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        envelope(record?.checkOutTime === null ? record : null),
      ),
    });
  });
  await page.route("**/attendance/mine**", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        envelope({
          ...emptyPage(),
          content: record ? [record] : [],
          totalElements: record ? 1 : 0,
          totalPages: record ? 1 : 0,
        }),
      ),
    });
  });
  await page.route("**/attendance/summary/monthly**", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        envelope({
          employeeId,
          year: Number(date.slice(0, 4)),
          month: Number(date.slice(5, 7)),
          inProgressDays: record?.status === "IN_PROGRESS" ? 1 : 0,
          presentDays: 0,
          absentDays: record?.status === "ABSENT" ? 1 : 0,
          halfDays: 0,
          lateDays: 0,
          onLeaveDays: 0,
          totalWorkingMinutes: record?.status === "ABSENT" ? 60 : 0,
        }),
      ),
    });
  });
  await page.route("**/attendance/check-in", async (route) => {
    record = {
      id: "44444444-4444-4444-8444-444444444444",
      companyId,
      employeeId,
      attendanceDate: date,
      checkInTime: `${date}T08:00:00Z`,
      checkOutTime: null,
      totalWorkingMinutes: null,
      status: "IN_PROGRESS",
    };
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(envelope(record)),
    });
  });
  await page.route("**/attendance/check-out", async (route) => {
    record = {
      ...record,
      checkOutTime: `${date}T09:00:00Z`,
      totalWorkingMinutes: 60,
      status: "ABSENT",
    };
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(envelope(record)),
    });
  });
  await signIn(page, "EMPLOYEE");
  await page.evaluate(() => {
    window.history.pushState({}, "", "/attendance");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await page.getByRole("button", { name: "Check in", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Confirm check-in" })
    .click();
  await expect(
    page.getByLabel("Attendance status: In progress").first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Check out", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Confirm check-out" })
    .click();
  await expect(
    page.getByLabel("Attendance status: Absent").first(),
  ).toBeVisible();
  await expect(page.getByText("Recorded duration: 1h")).toBeVisible();
});
