import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { extname, resolve } from "node:path";
import { expect, test } from "@playwright/test";

const apiOrigin = "https://api.example.test";
const frontendOrigin = "http://frontend.example.test";

test("the built frontend enforces its CSP while allowing the configured API", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const build = (enabled: boolean) =>
    execFileSync(process.execPath, ["node_modules/vite/bin/vite.js", "build"], {
      env: {
        ...process.env,
        VITE_API_BASE_URL: `${apiOrigin}/api/v1`,
        EXPECTED_API_ORIGIN: apiOrigin,
        VITE_PASSWORD_RESET_ENABLED: String(enabled),
      },
      stdio: "pipe",
    });
  build(false);
  const dist = resolve("dist");
  const config = JSON.parse(
    readFileSync(resolve(dist, "staticwebapp.config.json"), "utf8"),
  ) as { globalHeaders: Record<string, string> };
  const csp = config.globalHeaders["Content-Security-Policy"];
  expect(csp).toBeTruthy();
  expect(csp).not.toContain("*");
  expect(config.globalHeaders["Referrer-Policy"]).toBe("no-referrer");
  expect(config.globalHeaders["Cache-Control"]).toBe("no-store");

  let allowedRequests = 0;
  let unexpectedRequests = 0;
  const consoleMessages: string[] = [];
  page.on("console", (message) => consoleMessages.push(message.text()));
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === apiOrigin) {
      allowedRequests++;
      if (route.request().method() === "OPTIONS") {
        await route.fulfill({
          status: 204,
          headers: {
            "Access-Control-Allow-Origin": frontendOrigin,
            "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
            "Access-Control-Allow-Headers": "content-type",
          },
        });
        return;
      }
      if (url.pathname.endsWith("/auth/password-reset/request")) {
        expect(route.request().headers()["authorization"]).toBeUndefined();
        await route.fulfill({
          status: 202,
          contentType: "application/json",
          headers: { "Access-Control-Allow-Origin": frontendOrigin },
          body: JSON.stringify({
            success: true,
            message: "If the account is eligible, instructions will be sent",
            data: { developmentToken: "private-development-token" },
            timestamp: "2026-01-01T00:00:00Z",
          }),
        });
        return;
      }
      if (url.pathname.endsWith("/auth/login")) {
        await route.fulfill({
          contentType: "application/json",
          headers: { "Access-Control-Allow-Origin": frontendOrigin },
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
            timestamp: "2026-01-01T00:00:00Z",
          }),
        });
        return;
      }
      if (url.pathname.endsWith("/auth/password-reset/confirm")) {
        expect(route.request().headers()["authorization"]).toBeUndefined();
        expect(route.request().postDataJSON()).toEqual({
          token: "c".repeat(40),
          newPassword: "DifferentPassword2026",
        });
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          headers: { "Access-Control-Allow-Origin": frontendOrigin },
          body: JSON.stringify({
            success: true,
            message: "Password reset; sign in again",
            data: null,
            timestamp: "2026-01-01T00:00:00Z",
          }),
        });
        return;
      }
      await route.fulfill({
        status: 200,
        headers: { "Access-Control-Allow-Origin": frontendOrigin },
        body: "ok",
      });
    } else if (url.origin === frontendOrigin) {
      const path = url.pathname.startsWith("/assets/")
        ? url.pathname.slice(1)
        : "index.html";
      const contentTypes: Record<string, string> = {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
      };
      await route.fulfill({
        body: readFileSync(resolve(dist, path)),
        headers: {
          "Content-Type":
            contentTypes[extname(path)] ?? "application/octet-stream",
          ...config.globalHeaders,
        },
      });
    } else {
      unexpectedRequests++;
      await route.abort();
    }
  });

  await page.goto(`${frontendOrigin}/login`);
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
  const result = await page.evaluate(async (origin) => {
    const allowed = await fetch(`${origin}/api/v1/probe`).then((r) => r.text());
    const blocked = await fetch("https://blocked.example.test/probe").then(
      () => false,
      () => true,
    );
    const script = document.createElement("script");
    script.textContent = "window.cspInlineScriptRan = true";
    document.body.appendChild(script);
    const styled = document.createElement("div");
    styled.setAttribute("style", "color: rgb(1, 2, 3)");
    document.body.appendChild(styled);
    return {
      allowed,
      blocked,
      inlineRan: "cspInlineScriptRan" in window,
      style: getComputedStyle(styled).color,
    };
  }, apiOrigin);

  expect(result).toEqual({
    allowed: "ok",
    blocked: true,
    inlineRan: false,
    style: "rgb(1, 2, 3)",
  });
  expect(allowedRequests).toBe(1);
  expect(unexpectedRequests).toBe(0);

  await page.goto(`${frontendOrigin}/reset-password?token=${"b".repeat(40)}`);
  await expect(page).toHaveURL(`${frontendOrigin}/reset-password`);
  await expect(page.getByRole("status")).toContainText(
    "temporarily unavailable until the deployed backend has been verified",
  );
  await expect(page.getByLabel("New password")).toHaveCount(0);

  build(true);
  await page.goto(`${frontendOrigin}/forgot-password`);
  await page.getByLabel("Email address").fill("person@example.test");
  await page.getByRole("button", { name: "Send instructions" }).click();
  await expect(page.getByRole("status").first()).toContainText(
    "Email delivery may take some time",
  );
  const recoveryStorage = await page.evaluate(() =>
    JSON.stringify({ ...localStorage, ...sessionStorage }),
  );
  expect(recoveryStorage).not.toContain("private-development-token");
  expect(consoleMessages.join("\n")).not.toContain("private-development-token");

  const resetToken = "c".repeat(40);
  await page.goto(
    `${frontendOrigin}/reset-password?token=${resetToken}&source=recovery`,
  );
  await expect(page).toHaveURL(
    `${frontendOrigin}/reset-password?source=recovery`,
  );
  await page.getByLabel("New password").fill("DifferentPassword2026");
  await page.getByLabel("Confirm password").fill("DifferentPassword2026");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page).toHaveURL(`${frontendOrigin}/login`);
  await expect(page.getByText("Password reset complete")).toBeVisible();
  const browserStorage = await page.evaluate(() =>
    JSON.stringify({ ...localStorage, ...sessionStorage }),
  );
  expect(browserStorage).not.toContain(resetToken);
  expect(browserStorage).not.toContain("DifferentPassword2026");

  await page.getByLabel("Email address").fill("admin@example.test");
  await page.getByLabel("Password", { exact: true }).fill("existing-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(`${frontendOrigin}/workspace`);
  await page.evaluate((token) => {
    history.pushState(null, "", `/reset-password?token=${token}`);
    window.dispatchEvent(new PopStateEvent("popstate"));
  }, resetToken);
  await expect(page).toHaveURL(`${frontendOrigin}/reset-password`);
  await page.getByLabel("New password").fill("DifferentPassword2026");
  await page.getByLabel("Confirm password").fill("DifferentPassword2026");
  await page.getByRole("button", { name: "Update password" }).click();
  await expect(page).toHaveURL(`${frontendOrigin}/login`);
  expect(allowedRequests).toBeGreaterThan(1);
});
