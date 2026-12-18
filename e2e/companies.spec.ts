import { expect, test } from "./fixtures";

const timestamp = "2026-12-06T00:00:00Z";
const companyId = "00000000-0000-4000-8000-000000000001";
const adminId = "00000000-0000-4000-8000-000000000002";
const superAdminId = "00000000-0000-4000-8000-000000000003";

test("Super Admin manages company activation and lifecycle with audited reasons", async ({
  page,
}) => {
  let status: "ACTIVE" | "SUSPENDED" | "ARCHIVED" = "ACTIVE";
  let activationResends = 0;
  const history: Array<Record<string, string | null>> = [];
  const response = (data: unknown, message = "OK") => ({
    success: true,
    message,
    data,
    timestamp,
  });
  const company = () => ({
    id: companyId,
    companyName: "Northwind Studio",
    email: "hello@northwind.test",
    phone: null,
    address: "1 Market Street",
    timeZoneId: "UTC",
    status,
    createdAt: timestamp,
    updatedAt: timestamp,
    companyAdmin: {
      id: adminId,
      name: "Morgan Reed",
      email: "admin@northwind.test",
      activationStatus: "PENDING",
    },
    employeeCount: 8,
  });

  await page.route("**/api/v1/auth/login", async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({
      email: "admin@example.test",
      password: "test-password",
    });
    expect(route.request().headers()).not.toHaveProperty("authorization");
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        response({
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
        }),
      ),
    });
  });
  await page.route("**/api/v1/companies/summary", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        response({
          totalCompanies: 1,
          activeCompanies: status === "ACTIVE" ? 1 : 0,
          suspendedCompanies: status === "SUSPENDED" ? 1 : 0,
          archivedCompanies: status === "ARCHIVED" ? 1 : 0,
          pendingAdminActivationCompanies: 1,
        }),
      ),
    });
  });
  await page.route(
    `**/api/v1/companies/${companyId}/history`,
    async (route) => {
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(response(history)),
      });
    },
  );
  await page.route(
    `**/api/v1/companies/${companyId}/admin/activation/resend`,
    async (route) => {
      expect(route.request().method()).toBe("POST");
      expect(route.request().headers()["authorization"]).toBe(
        "Bearer test-access-token",
      );
      expect(route.request().postData()).toBeNull();
      activationResends += 1;
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify(response(null, "Activation queued")),
      });
    },
  );
  for (const action of [
    "suspend",
    "reactivate",
    "archive",
    "restore",
  ] as const) {
    await page.route(
      `**/api/v1/companies/${companyId}/${action}`,
      async (route) => {
        expect(route.request().method()).toBe("POST");
        const request = route.request().postDataJSON() as { reason: string };
        expect(request.reason.trim().length).toBeGreaterThan(0);
        const previousStatus = status;
        if (action === "suspend") {
          expect(status).toBe("ACTIVE");
          status = "SUSPENDED";
        } else if (action === "reactivate") {
          expect(status).toBe("SUSPENDED");
          status = "ACTIVE";
        } else if (action === "archive") {
          expect(["ACTIVE", "SUSPENDED"]).toContain(status);
          status = "ARCHIVED";
        } else {
          expect(status).toBe("ARCHIVED");
          status = "SUSPENDED";
        }
        history.unshift({
          id: `00000000-0000-4000-8000-${String(history.length + 1).padStart(12, "0")}`,
          companyId,
          previousStatus,
          newStatus: status,
          actorId: superAdminId,
          changedAt: timestamp,
          reason: request.reason,
        });
        await route.fulfill({
          contentType: "application/json",
          body: JSON.stringify(
            response({
              id: companyId,
              companyName: "Northwind Studio",
              email: "hello@northwind.test",
              phone: null,
              address: "1 Market Street",
              timeZoneId: "UTC",
              status: status === "SUSPENDED" ? "INACTIVE" : status,
              createdAt: timestamp,
              updatedAt: timestamp,
            }),
          ),
        });
      },
    );
  }
  await page.route(`**/api/v1/companies/${companyId}`, async (route) => {
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(response(company())),
    });
  });
  await page.route("**/api/v1/companies?**", async (route) => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get("sort")).toBe("createdAt,desc");
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(
        response({
          content:
            status === "ARCHIVED" &&
            url.searchParams.get("status") !== "ARCHIVED"
              ? []
              : [company()],
          pageNumber: Number(url.searchParams.get("page") ?? 0),
          pageSize: Number(url.searchParams.get("size") ?? 20),
          totalElements:
            status === "ARCHIVED" &&
            url.searchParams.get("status") !== "ARCHIVED"
              ? 0
              : 1,
          totalPages:
            status === "ARCHIVED" &&
            url.searchParams.get("status") !== "ARCHIVED"
              ? 0
              : 1,
          first: true,
          last: true,
        }),
      ),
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
  await page.getByRole("link", { name: "Companies", exact: true }).click();
  await expect(page.getByText("Northwind Studio")).toBeVisible();
  await page.getByRole("button", { name: "View details" }).click();
  const details = page.getByRole("dialog").first();
  await expect(details.getByText("Pending", { exact: true })).toBeVisible();

  const resendButton = details.getByRole("button", {
    name: "Resend activation",
  });
  await resendButton.focus();
  await page.keyboard.press("Enter");
  const resendDialog = page.getByRole("dialog", {
    name: "Resend activation email?",
  });
  await expect(resendDialog).toBeVisible();
  await expect(
    resendDialog.getByRole("button", { name: "Cancel" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(resendDialog).not.toBeVisible();
  await expect(details).toBeVisible();
  await expect(resendButton).toBeFocused();
  await resendButton.click();
  await page
    .getByRole("dialog")
    .last()
    .getByRole("button", { name: "Resend activation" })
    .click();
  await expect.poll(() => activationResends).toBe(1);

  const suspendButton = details.getByRole("button", { name: "Suspend" });
  await suspendButton.focus();
  await page.keyboard.press("Enter");
  const reasonDialog = page.getByRole("dialog", { name: "Suspend company?" });
  await reasonDialog.getByRole("button", { name: "Suspend" }).click();
  await expect(
    reasonDialog.getByText("Enter a reason of 1 to 1000 characters."),
  ).toBeVisible();
  expect(history).toHaveLength(0);
  await page.keyboard.press("Escape");
  await expect(reasonDialog).not.toBeVisible();
  await expect(details).toBeVisible();
  await expect(suspendButton).toBeFocused();

  for (const [actionName, reason] of [
    ["Suspend", "Approved suspension review"],
    ["Reactivate", "Approved reactivation review"],
    ["Archive", "Approved archive review"],
    ["Restore to Suspended", "Approved restoration review"],
  ] as const) {
    await details.getByRole("button", { name: actionName }).click();
    const confirmation = page.getByRole("dialog").last();
    await confirmation.getByLabel("Reason (required)").fill(reason);
    await confirmation.getByRole("button", { name: actionName }).click();
    if (actionName === "Suspend") {
      await expect(
        page.getByRole("dialog", { name: "Suspend company?" }),
      ).not.toBeVisible();
      await expect(details).toBeFocused();
    }
  }

  await expect(details.getByText("Suspended", { exact: true })).toBeVisible();
  await expect(
    details.getByRole("button", { name: "Reactivate" }),
  ).toBeVisible();
  expect(history).toHaveLength(4);
  expect(history[0]?.newStatus).toBe("SUSPENDED");
  expect(history[0]?.reason).toBe("Approved restoration review");
  await page.keyboard.press("Escape");
  await expect(details).not.toBeVisible();
});
