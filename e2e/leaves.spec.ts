import type { Page } from "@playwright/test";
import { expect, mockTenantDashboard, test } from "./fixtures";

const employeeId = "11111111-1111-4111-8111-111111111111";
const leaveId = "22222222-2222-4222-8222-222222222222";
const companyId = "33333333-3333-4333-8333-333333333333";
const managerId = "44444444-4444-4444-8444-444444444444";
const timestamp = "2026-01-01T00:00:00Z";

function envelope(data: unknown) {
  return {
    success: true,
    message: "OK",
    data,
    timestamp,
  };
}

function pageResponse<T>(content: T[]) {
  return {
    content,
    pageNumber: 0,
    pageSize: 20,
    totalElements: content.length,
    totalPages: content.length ? 1 : 0,
    first: true,
    last: true,
  };
}

async function mockLogin(page: Page, role: string) {
  await page.route("**/auth/login", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        envelope({
          accessToken: "test-access-token",
          tokenType: "Bearer",
          expiresIn: 3600,
          user: {
            id: managerId,
            companyId: role === "SUPER_ADMIN" ? null : companyId,
            employeeId: role === "EMPLOYEE" ? employeeId : managerId,
            email: "workmark-user@example.test",
            role,
          },
        }),
      ),
    });
  });
}

async function signIn(page: Page, role: string) {
  await mockLogin(page, role);
  await page.goto("/login");
  await page.getByLabel("Email address").fill("workmark-user@example.test");
  await page.getByRole("textbox", { name: "Password" }).fill("test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/workspace");
}

const leaveRequest = {
  id: leaveId,
  companyId,
  employeeId,
  leaveType: "CASUAL",
  startDate: "2027-01-10",
  endDate: "2027-01-11",
  numberOfDays: 2,
  reason: "Personal",
  status: "PENDING",
  approvedBy: null,
  createdAt: timestamp,
};

test("employee can submit a self-scoped leave request", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockTenantDashboard(page, companyId, employeeId);
  await page.route("**/leaves/mine*", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(envelope(pageResponse([]))),
    });
  });
  await page.route("**/leaves/balances/mine*", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        envelope([
          {
            employeeId,
            leaveType: "CASUAL",
            balanceDays: 8,
            annualAllocationDays: 12,
            carryForwardLimitDays: 2,
            carryForwardExpiryMonths: 0,
            allowNegativeBalance: false,
          },
        ]),
      ),
    });
  });
  await page.route("**/leaves", async (route) => {
    if (route.request().method() !== "POST") {
      await route.fallback();
      return;
    }
    const requestBody = route.request().postDataJSON() as Record<
      string,
      unknown
    >;
    expect(requestBody).not.toHaveProperty("employeeId");
    await route.fulfill({
      status: 201,
      contentType: "application/json",
      body: JSON.stringify(envelope(leaveRequest)),
    });
  });

  await signIn(page, "EMPLOYEE");
  await page.getByRole("button", { name: "Open navigation" }).click();
  await page.getByRole("link", { name: "Leave", exact: true }).click();
  expect(
    await page.locator("body").evaluate((body) => body.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await expect(page.getByRole("heading", { name: "My leave" })).toBeVisible();
  await page.getByRole("button", { name: "Apply for leave" }).click();
  await page.getByLabel("Leave type").selectOption("CASUAL");
  await page.getByLabel("Start date").fill("2027-01-10");
  await page.getByLabel("End date").fill("2027-01-11");
  await page.getByLabel("Reason").fill("Personal");
  await page.getByRole("button", { name: "Submit request" }).click();

  await expect(page.getByText("Leave request submitted")).toBeVisible();
});

test("manager can approve a pending request with a required comment", async ({
  page,
}) => {
  await mockTenantDashboard(page, companyId, employeeId);
  let approved = false;
  await page.route("**/leaves/pending*", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        envelope(pageResponse(approved ? [] : [leaveRequest])),
      ),
    });
  });
  await page.route(`**/employees/${employeeId}`, async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        envelope({
          id: employeeId,
          companyId,
          employeeCode: "WM-001",
          firstName: "Morgan",
          lastName: "Reed",
          email: "morgan@example.test",
          phone: null,
          departmentId: null,
          managerId,
          designation: "Analyst",
          joiningDate: "2025-02-01",
          status: "ACTIVE",
        }),
      ),
    });
  });
  await page.route(`**/leaves/${leaveId}/history*`, async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(envelope(pageResponse([]))),
    });
  });
  await page.route(`**/leaves/${leaveId}/approve`, async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({
      comment: "Approved for coverage",
    });
    approved = true;
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        envelope({
          ...leaveRequest,
          status: "APPROVED",
          approvedBy: managerId,
        }),
      ),
    });
  });

  await signIn(page, "MANAGER");
  await page.getByRole("link", { name: "Leave", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Leave management" }),
  ).toBeVisible();
  await expect(page.getByRole("tab", { name: "Leave policies" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "View" }).click();
  await page.getByRole("button", { name: "Approve" }).click();
  await page.getByLabel("Approval comment").fill("Approved for coverage");
  await page.getByRole("button", { name: "Approve request" }).click();

  await expect(page.getByText("Leave request approved")).toBeVisible();
  await expect(page.getByText("No pending leave requests")).toBeVisible();
});

test("Super Admin cannot open tenant leave routes directly", async ({
  page,
}) => {
  await signIn(page, "SUPER_ADMIN");
  await page.evaluate(() => {
    window.history.pushState({}, "", "/leave");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(
    page.getByRole("heading", { name: "You don’t have access" }),
  ).toBeVisible();
});
