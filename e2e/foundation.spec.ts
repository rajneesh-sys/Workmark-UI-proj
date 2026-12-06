import { expect, test, type Page } from "@playwright/test";

const timestamp = "2026-03-10T08:00:00Z";

async function signInAsSuperAdmin(page: Page) {
  await page.route("**/auth/login", async (route) => {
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
            id: "super-admin-id",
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
  await page.waitForURL("**/workspace");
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
    expect(
      await page.locator("body").evaluate((body) => body.scrollWidth),
    ).toBeLessThanOrEqual(width);
  }
});

test("shows backend-returned company records in the responsive Super Admin directory", async ({
  page,
}) => {
  const companyRecord = {
    id: "company-id",
    companyName: "Northwind Studio",
    email: "hello@northwind.test",
    phone: null,
    address: "1 Market Street",
    timeZoneId: "UTC",
    status: "ACTIVE",
    createdAt: timestamp,
    updatedAt: timestamp,
    companyAdmin: {
      id: "admin-id",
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
  await page.route("**/api/v1/companies/company-id/history", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "History",
        data: [
          {
            id: "history-id",
            companyId: "company-id",
            previousStatus: "ACTIVE",
            newStatus: "SUSPENDED",
            actorId: "admin-id",
            changedAt: timestamp,
            reason: "Policy review",
          },
        ],
        timestamp,
      }),
    });
  });
  await page.route("**/api/v1/companies/company-id", async (route) => {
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
  await expect(page.getByRole("heading", { name: "Companies" })).toBeVisible();
  await expect(page.getByText("Northwind Studio")).toBeVisible();
  await expect(page.getByText("Morgan Reed")).toBeVisible();
  await expect(page.getByText("Pending", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "View details" }).click();
  await expect(page.getByText("Policy review")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Resend activation" }),
  ).toBeVisible();
  expect(
    await page.locator("body").evaluate((body) => body.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("rejects tenant users who navigate directly to platform companies", async ({
  page,
}) => {
  await page.route("**/api/v1/**", async (route) => {
    if (route.request().url().endsWith("/auth/login")) {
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
              id: "tenant-user",
              companyId: "tenant",
              employeeId: null,
              email: "admin@example.test",
              role: "COMPANY_ADMIN",
            },
          },
          timestamp,
        }),
      });
    } else {
      await route.abort();
    }
  });
  await page.goto("/login");
  await page.getByLabel("Email address").fill("admin@example.test");
  await page.getByRole("textbox", { name: "Password" }).fill("test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/workspace");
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
  await page.route("**/CompanyOnboardingPage.tsx*", async (route) => {
    onboardingModuleRequests += 1;
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.continue();
  });

  await signInAsSuperAdmin(page);
  expect(onboardingModuleRequests).toBe(0);

  await page
    .getByRole("link", { name: "Company onboarding", exact: true })
    .click();
  await expect(
    page.getByRole("status").getByText("Loading page…"),
  ).toBeVisible();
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
