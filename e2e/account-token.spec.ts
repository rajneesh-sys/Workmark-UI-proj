import { expect, test } from "./fixtures";

const activationToken = "a".repeat(40);

test("recovery can be requested repeatedly and respects a Retry-After response", async ({
  page,
}) => {
  let requests = 0;
  await page.route("**/auth/password-reset/request", async (route) => {
    requests += 1;
    expect(route.request().headers()["authorization"]).toBeUndefined();
    expect(route.request().postDataJSON()).toEqual({
      email: "person@example.test",
    });
    if (requests === 2) {
      await route.fulfill({
        status: 429,
        headers: {
          "Retry-After": "30",
          "Access-Control-Expose-Headers": "Retry-After",
        },
        body: "{}",
      });
    } else {
      await route.fulfill({
        status: 202,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          message: "OK",
          data: {},
          timestamp: "2026-03-10T08:00:00Z",
        }),
      });
    }
  });
  await page.goto("/forgot-password");
  await page.getByLabel("Email address").fill("person@example.test");
  await page.getByRole("button", { name: "Send instructions" }).click();
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "password-reset instructions may be sent" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Request instructions again" })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "temporarily rate-limited",
  );
  await expect(
    page.getByText(/wait \d+ seconds before trying again/i),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Send instructions" }),
  ).toBeDisabled();
  expect(requests).toBe(2);
});

test("asynchronous reset acknowledgements keep responses generic across emails", async ({
  page,
}) => {
  let requests = 0;
  await page.route("**/auth/password-reset/request", async (route) => {
    requests += 1;
    expect(route.request().headers()["authorization"]).toBeUndefined();
    expect(route.request().method()).toBe("POST");
    await route.fulfill({
      status: 202,
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "If the account is eligible, instructions will be sent",
        data: {},
        timestamp: "2026-03-10T08:00:00Z",
      }),
    });
  });
  await page.goto("/forgot-password");
  await page.getByLabel("Email address").fill("person@example.test");
  await page.getByRole("button", { name: "Send instructions" }).click();
  const acknowledgement = page
    .getByRole("status")
    .filter({ hasText: "A 202 acknowledgement" });
  const firstResponse = await acknowledgement.innerText();
  await page.getByLabel("Email address").fill("unknown@example.test");
  const secondRequest = page.waitForResponse(
    (response) =>
      response.url().endsWith("/auth/password-reset/request") &&
      response.status() === 202,
  );
  await page
    .getByRole("button", { name: "Request instructions again" })
    .click();
  await secondRequest;
  expect(await acknowledgement.innerText()).toBe(firstResponse);
  expect(requests).toBe(2);
});

test("removes activation tokens from the URL before submitting", async ({
  page,
}) => {
  await page.route("**/auth/activate", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      token: activationToken,
      password: "StrongPassword2026",
    });
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "OK",
        data: null,
        timestamp: "2026-03-10T08:00:00Z",
      }),
    });
  });

  await page.goto(`/activate?token=${activationToken}&source=invitation`);
  await expect(
    page.getByRole("heading", { name: "Activate your account" }),
  ).toBeVisible();
  await expect(page).toHaveURL("/activate?source=invitation");

  await page.getByLabel("Create password").fill("StrongPassword2026");
  await page.getByLabel("Confirm password").fill("StrongPassword2026");
  await page.getByRole("button", { name: "Activate account" }).click();

  await expect(
    page.getByRole("heading", { name: "Your account is ready" }),
  ).toBeVisible();
  await expect(page).toHaveURL("/activate?source=invitation");
  await page.getByRole("link", { name: "Continue to sign in" }).click();
  await expect(page).toHaveURL("/login");
});

test("reload after token removal asks for a token rather than reusing it", async ({
  page,
}) => {
  await page.goto(`/activate?token=${activationToken}`);
  await expect(page).toHaveURL("/activate");
  await page.reload();
  await expect(
    page.getByText(/activation link is missing or invalid/i),
  ).toBeVisible();
  await expect(page.getByLabel("Activation token")).toBeVisible();
  await expect(page.getByLabel("Create password")).toHaveCount(0);
});

test("authenticated visitors can activate without sending their bearer token", async ({
  page,
}) => {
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
        timestamp: "2026-03-10T08:00:00Z",
      }),
    });
  });
  let activationRequests = 0;
  await page.route("**/auth/activate", async (route) => {
    activationRequests += 1;
    expect(route.request().headers()["authorization"]).toBeUndefined();
    expect(route.request().postDataJSON()).toEqual({
      token: activationToken,
      password: "StrongPassword2026",
    });
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        success: true,
        message: "OK",
        data: null,
        timestamp: "2026-03-10T08:00:00Z",
      }),
    });
  });
  await page.goto("/login");
  await page.getByLabel("Email address").fill("admin@example.test");
  await page
    .getByRole("textbox", { name: "Password", exact: true })
    .fill("test-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/workspace");

  await page.evaluate((token) => {
    history.pushState(null, "", `/activate?token=${token}`);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, activationToken);
  await expect(
    page.getByRole("heading", { name: "Activate your account" }),
  ).toBeVisible();
  await expect(page).toHaveURL("/activate");
  await page.getByLabel("Create password").fill("StrongPassword2026");
  await page.getByLabel("Confirm password").fill("StrongPassword2026");
  await page.getByRole("button", { name: "Activate account" }).click();
  await expect(
    page.getByRole("heading", { name: "Your account is ready" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Continue to workspace" }),
  ).toBeVisible();
  expect(activationRequests).toBe(1);
});

test("a failed activation does not navigate to login", async ({ page }) => {
  await page.route("**/auth/activate", async (route) => {
    await route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({
        success: false,
        message: "Not authorized",
        data: null,
        timestamp: "2026-03-10T08:00:00Z",
      }),
    });
  });
  await page.goto(`/activate?token=${activationToken}`);
  await page.getByLabel("Create password").fill("StrongPassword2026");
  await page.getByLabel("Confirm password").fill("StrongPassword2026");
  await page.getByRole("button", { name: "Activate account" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "couldn’t verify this activation request",
  );
  await expect(page).toHaveURL("/activate");
  await expect(
    page.getByText("The email or password is incorrect."),
  ).toHaveCount(0);
});

test("removes reset tokens from the URL before showing confirmation", async ({
  page,
}) => {
  const resetToken = "b".repeat(40);
  await page.goto(`/reset-password?token=${resetToken}&source=recovery`);

  await expect(
    page.getByRole("heading", { name: "Choose a new password" }),
  ).toBeVisible();
  await expect(page).toHaveURL("/reset-password?source=recovery");
  await expect(page.getByLabel("New password")).toBeVisible();
});

for (const path of ["/activate", "/reset-password"]) {
  test(`${path} keeps action tokens out of storage and console`, async ({
    page,
  }) => {
    const token = "private-token-".repeat(4);
    const messages: string[] = [];
    page.on("console", (message) => messages.push(message.text()));
    await page.goto(`${path}?token=${token}`);
    await expect(page).toHaveURL(path);
    const storage = await page.evaluate(() =>
      JSON.stringify({ ...localStorage, ...sessionStorage }),
    );
    expect(storage).not.toContain(token);
    expect(messages.join("\n")).not.toContain(token);
  });
}
