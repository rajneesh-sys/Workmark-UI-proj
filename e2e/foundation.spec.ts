import type { Page } from "@playwright/test";
import { expect, mockTenantDashboard, test } from "./fixtures";

const timestamp = "2026-03-10T08:00:00Z";
const companyId = "00000000-0000-4000-8000-000000000001";
const adminId = "00000000-0000-4000-8000-000000000002";
const superAdminId = "00000000-0000-4000-8000-000000000003";

async function signInAsSuperAdmin(page: Page) {
  await page.route("**/auth/login", async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({
      email: "admin@example.test",
      password: "test-password",
    });
    expect(route.request().headers()).not.toHaveProperty("authorization");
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
            id: superAdminId,
            companyId: null,
            employeeId: null,
            email: "admin@example.test",
            role: "SUPER_ADMIN",
          },
        },
        timestamp,
      }),
    });
  });
  await page.goto("/login");
  await page.getByLabel("Email address").fill("admin@example.test");
  await page.getByRole("textbox", { name: "Password" }).fill("test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/workspace");
  await expect(
    page.getByRole("heading", { name: "Platform administration" }),
  ).toBeVisible();
}

test("the public application route starts without showing fabricated data", async ({
  page,
}) => {
  await page.goto("/");

  await expect(
    page.getByRole("heading", { name: "Sign in to WorkMark" }),
  ).toBeVisible();
  await expect(page.getByLabel("Email address")).toBeVisible();
  await expect(page.getByText(/dashboard metrics/i)).toHaveCount(0);
});

test("the sign-in page remains usable on a mobile viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/login");

  await expect(
    page.getByRole("heading", { name: "Sign in to WorkMark" }),
  ).toBeVisible();
  expect(
    await page.locator("body").evaluate((body) => body.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("the mobile shell supports skip navigation and keyboard-operated drawer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signInAsSuperAdmin(page);

  await page.getByRole("button", { name: "Open navigation" }).focus();
  await page.keyboard.press("Shift+Tab");
  const skipLink = page.getByRole("link", { name: "Skip to main content" });
  await expect(skipLink).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();

  const menuButton = page.getByRole("button", { name: "Open navigation" });
  await menuButton.click();
  const drawer = page.getByRole("dialog", { name: "Main navigation" });
  await expect(drawer).toBeVisible();
  await expect(drawer.locator("a").first()).toBeFocused();

  await page.keyboard.press("Shift+Tab");
  await expect(drawer.locator("a").last()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(drawer).not.toBeVisible();
  await expect(menuButton).toBeFocused();
});

test("keeps the authenticated shell within common responsive viewports", async ({
  page,
}) => {
  await signInAsSuperAdmin(page);

  for (const width of [1440, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() =>
        page.evaluate(() =>
          Math.max(
            document.documentElement.scrollWidth,
            document.body.scrollWidth,
          ),
        ),
      )
      .toBeLessThanOrEqual(width);
    if (width <= 768) {
      await expect(
        page.getByRole("button", { name: "Open navigation" }),
      ).toBeVisible();
    } else {
      await expect(
        page.getByRole("link", { name: "Companies", exact: true }),
      ).toBeVisible();
    }
  }
});

test("shows backend-returned company records in the responsive Super Admin directory", async ({
  page,
}) => {
  const companyRecord = {
    id: companyId,
    companyName: "Northwind Studio",
    email: "hello@northwind.test",
    phone: null,
    address: "1 Market Street",
    timeZoneId: "UTC",
    status: "ACTIVE",
    createdAt: timestamp,
    updatedAt: timestamp,
    companyAdmin: {
      id: adminId,
      name: "Morgan Reed",
      email: "admin@northwind.test",
      activationStatus: "PENDING",
    },
    employeeCount: 8,
  };
  await page.route("**/api/v1/companies/summary", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "Summary",
        data: {
          totalCompanies: 1,
          activeCompanies: 1,
          suspendedCompanies: 0,
          archivedCompanies: 0,
          pendingAdminActivationCompanies: 1,
        },
        timestamp,
      }),
    });
  });
  await page.route(
    `**/api/v1/companies/${companyId}/history`,
    async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "History",
          data: [
            {
              id: "00000000-0000-4000-8000-000000000004",
              companyId,
              previousStatus: "ACTIVE",
              newStatus: "SUSPENDED",
              actorId: superAdminId,
              changedAt: timestamp,
              reason: "Policy review",
            },
          ],
          timestamp,
        }),
      });
    },
  );
  await page.route(`**/api/v1/companies/${companyId}`, async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "Company",
        data: companyRecord,
        timestamp,
      }),
    });
  });
  await page.route("**/api/v1/companies?**", async (route) => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get("page")).toBe("0");
    expect(url.searchParams.get("size")).toBe("20");
    expect(url.searchParams.get("sort")).toBe("createdAt,desc");
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "Companies",
        data: {
          content: [companyRecord],
          pageNumber: 0,
          pageSize: 20,
          totalElements: 1,
          totalPages: 1,
          first: true,
          last: true,
        },
        timestamp,
      }),
    });
  });
  await signInAsSuperAdmin(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Open navigation" }).click();
  const companies = page
    .getByRole("dialog", { name: "Main navigation" })
    .getByRole("link", { name: "Companies", exact: true });
  await companies.focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Companies", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Northwind Studio")).toBeVisible();
  await expect(page.getByText("Morgan Reed")).toBeVisible();
  await expect(page.getByText("Pending", { exact: true })).toBeVisible();
  for (const width of [1440, 1024, 768, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await expect
      .poll(() =>
        page.evaluate(() =>
          Math.max(
            document.documentElement.scrollWidth,
            document.body.scrollWidth,
          ),
        ),
      )
      .toBeLessThanOrEqual(width);
    await expect(page.getByText("Northwind Studio")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "View details" }),
    ).toBeVisible();
  }
  const detailsButton = page.getByRole("button", { name: "View details" });
  await detailsButton.focus();
  await page.keyboard.press("Enter");
  const details = page.getByRole("dialog", { name: "Northwind Studio" });
  await expect(details).toBeVisible();
  await expect(page.getByText("Policy review")).toBeVisible();
  await expect(
    details.getByRole("button", { name: "Resend activation" }),
  ).toBeVisible();
  expect(
    await page.locator("body").evaluate((body) => body.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.keyboard.press("Escape");
  await expect(details).not.toBeVisible();
  await expect(detailsButton).toBeFocused();
});

test("rejects tenant users who navigate directly to platform companies", async ({
  page,
}) => {
  await mockTenantDashboard(
    page,
    "22222222-2222-4222-8222-222222222222",
    "11111111-1111-4111-8111-111111111111",
  );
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
            companyId: "22222222-2222-4222-8222-222222222222",
            employeeId: null,
            email: "admin@example.test",
            role: "COMPANY_ADMIN",
          },
        },
        timestamp,
      }),
    });
  });
  await page.goto("/login");
  await page.getByLabel("Email address").fill("admin@example.test");
  await page.getByRole("textbox", { name: "Password" }).fill("test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL("/workspace");
  await page.evaluate(() => {
    history.pushState(null, "", "/platform/companies");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await expect(page).toHaveURL("/forbidden");
  await expect(page.getByRole("heading", { name: "Companies" })).toHaveCount(0);
});

test("loads protected route modules on demand and shows a loading fallback", async ({
  page,
}) => {
  let onboardingModuleRequests = 0;
  let releaseModule: () => void = () => undefined;
  const moduleGate = new Promise<void>((resolve) => {
    releaseModule = resolve;
  });
  await page.route("**/CompanyOnboardingPage.tsx*", async (route) => {
    onboardingModuleRequests += 1;
    await moduleGate;
    await route.fallback();
  });

  await signInAsSuperAdmin(page);
  expect(onboardingModuleRequests).toBe(0);

  await page
    .getByRole("link", { name: "Company onboarding", exact: true })
    .click();
  try {
    await expect(
      page.getByRole("status").getByText("Loading page…"),
    ).toBeVisible();
  } finally {
    releaseModule();
  }
  await expect(
    page.getByRole("heading", { name: "Company onboarding" }),
  ).toBeVisible();
  expect(onboardingModuleRequests).toBe(1);
});

test("shows a safe recovery page when a lazy route chunk fails", async ({
  page,
}) => {
  await page.route("**/CompanyOnboardingPage.tsx*", async (route) => {
    await route.fulfill({
      status: 500,
      contentType: "text/javascript",
      body: "throw new Error('simulated chunk load failure')",
    });
  });

  await signInAsSuperAdmin(page);
  await page
    .getByRole("link", { name: "Company onboarding", exact: true })
    .click();

  await expect(
    page.getByRole("heading", { name: "We couldn’t load this page" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Reload page" })).toBeVisible();
  await expect(page.getByText("simulated chunk load failure")).toHaveCount(0);
});
