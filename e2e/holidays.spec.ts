import type { Page } from "@playwright/test";
import { expect, mockTenantDashboard, test } from "./fixtures";

const companyId = "33333333-3333-4333-8333-333333333333";
const calendarId = "11111111-1111-4111-8111-111111111111";
const actorId = "44444444-4444-4444-8444-444444444444";
const timestamp = "2026-01-01T00:00:00Z";

async function mockLogin(page: Page) {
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
            id: actorId,
            companyId,
            employeeId: null,
            email: "hr@example.test",
            role: "HR",
          },
        },
        timestamp,
      }),
    });
  });
}

async function signInAsHr(page: Page) {
  await mockTenantDashboard(page, companyId, actorId);
  await mockLogin(page);
  await page.goto("/login");
  await page.getByLabel("Email address").fill("hr@example.test");
  await page.getByRole("textbox", { name: "Password" }).fill("test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/workspace");
  await page.getByRole("link", { name: "Holidays", exact: true }).click();
}

test("HR creates, publishes, and archives a company holiday calendar", async ({
  page,
}) => {
  const year = new Date().getFullYear();
  let calendar: Record<string, unknown> | null = null;
  let holidays: Array<Record<string, unknown>> = [];

  await page.route(
    `**/companies/${companyId}/holiday-calendars`,
    async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({
          contentType: "application/json",
          body: JSON.stringify(calendar ? [calendar] : []),
        });
        return;
      }
      expect(route.request().method()).toBe("POST");
      const request = route.request().postDataJSON() as Record<string, unknown>;
      expect(request).toEqual({
        calendarName: "Company holidays",
        year,
        effectiveFrom: `${year}-01-01`,
        effectiveTo: null,
      });
      calendar = {
        id: calendarId,
        companyId,
        calendarName: request["calendarName"],
        year: request["year"],
        status: "DRAFT",
        effectiveFrom: request["effectiveFrom"],
        effectiveTo: null,
        createdBy: actorId,
        updatedBy: actorId,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify(calendar),
      });
    },
  );
  await page.route(
    `**/companies/${companyId}/holiday-calendars/${calendarId}`,
    async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(calendar),
      });
    },
  );
  await page.route(
    `**/companies/${companyId}/holiday-calendars/${calendarId}/holidays`,
    async (route) => {
      if (route.request().method() === "GET") {
        await route.fulfill({
          contentType: "application/json",
          body: JSON.stringify(holidays),
        });
        return;
      }
      expect(route.request().postDataJSON()).toEqual({
        holidayDate: `${year}-01-01`,
        holidayName: "New Year",
        holidayType: "MANDATORY",
        description: null,
      });
      const holiday = {
        id: actorId,
        calendarId,
        holidayDate: `${year}-01-01`,
        holidayName: "New Year",
        holidayType: "MANDATORY",
        description: null,
        createdAt: timestamp,
      };
      holidays = [holiday];
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify(holiday),
      });
    },
  );
  await page.route(
    `**/companies/${companyId}/holiday-calendars/${calendarId}/publish`,
    async (route) => {
      expect(route.request().method()).toBe("POST");
      calendar = { ...calendar!, status: "PUBLISHED" };
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(calendar),
      });
    },
  );
  await page.route(
    `**/companies/${companyId}/holiday-calendars/${calendarId}/archive`,
    async (route) => {
      expect(route.request().method()).toBe("POST");
      calendar = { ...calendar!, status: "ARCHIVED" };
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(calendar),
      });
    },
  );

  await signInAsHr(page);
  await expect(
    page.getByRole("heading", { name: "Holiday calendars" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Create calendar" }).click();
  await page.getByLabel("Calendar name").fill("Company holidays");
  await page.getByRole("button", { name: "Create draft" }).click();
  await expect(
    page.getByText("Holiday calendar created as draft"),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: `Company holidays · ${year}` }),
  ).toBeVisible();

  await page.getByRole("button", { name: "Add holiday" }).click();
  await page.getByLabel("Date").fill(`${year}-01-01`);
  await page.getByLabel("Holiday name").fill("New Year");
  await page.getByRole("button", { name: "Add holiday", exact: true }).click();
  await expect(page.getByText("New Year")).toBeVisible();

  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await page.getByRole("button", { name: "Publish calendar" }).click();
  await expect(page.getByText("Holiday calendar published")).toBeVisible();
  await expect(page.getByText("PUBLISHED").first()).toBeVisible();
  await expect(page.getByRole("button", { name: "Add holiday" })).toHaveCount(
    0,
  );

  await page.getByRole("button", { name: "Archive" }).click();
  await page.getByRole("button", { name: "Archive calendar" }).click();
  await expect(page.getByText("Holiday calendar archived")).toBeVisible();
  await expect(page.getByText("ARCHIVED").first()).toBeVisible();
});
