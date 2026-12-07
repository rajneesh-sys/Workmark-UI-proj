import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { extname, resolve } from "node:path";
import { expect, test } from "@playwright/test";

const apiOrigin = "https://api.example.test";
const frontendOrigin = "http://frontend.example.test";

test("the built frontend enforces its CSP while allowing the configured API", async ({
  page,
}) => {
  execFileSync(process.execPath, ["node_modules/vite/bin/vite.js", "build"], {
    env: {
      ...process.env,
      VITE_API_BASE_URL: `${apiOrigin}/api/v1`,
      EXPECTED_API_ORIGIN: apiOrigin,
    },
    stdio: "pipe",
  });
  const dist = resolve("dist");
  const config = JSON.parse(
    readFileSync(resolve(dist, "staticwebapp.config.json"), "utf8"),
  ) as { globalHeaders: Record<string, string> };
  const csp = config.globalHeaders["Content-Security-Policy"];
  expect(csp).toBeTruthy();
  expect(csp).not.toContain("*");

  let allowedRequests = 0;
  let unexpectedRequests = 0;
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin === apiOrigin) {
      allowedRequests++;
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
    "Password reset confirmation is unavailable",
  );
  await expect(page.getByLabel("New password")).toHaveCount(0);
});
