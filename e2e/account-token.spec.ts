import { expect, test } from "@playwright/test";

const activationToken = "a".repeat(40);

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
  await page.getByRole("button", { name: "Activate account" }).click();

  await expect(
    page.getByRole("heading", { name: "Your account is ready" }),
  ).toBeVisible();
  await expect(page).toHaveURL("/activate?source=invitation");
});

test("removes development reset tokens from the URL without enabling production reset", async ({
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
