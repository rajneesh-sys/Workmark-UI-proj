import assert from "node:assert/strict";
import { test } from "@playwright/test";
import { liveEnvironment } from "./live-environment";
import {
  liveTestRoles,
  type LiveTestRole,
} from "../../src/config/live-test-environment";

const roleLabels: Record<LiveTestRole, string> = {
  SUPER_ADMIN: "Super Admin",
  COMPANY_ADMIN: "Company Admin",
  HR: "HR",
  MANAGER: "Manager",
  EMPLOYEE: "Employee",
};

const expectedApi = new URL(liveEnvironment.apiBaseUrl);
const expectedApiPath = expectedApi.pathname.replace(/\/+$/, "");

for (const role of liveTestRoles) {
  test(`${roleLabels[role]} can authenticate and read its own account`, async ({
    page,
  }) => {
    const authResponses: Array<{
      origin: string;
      pathname: string;
      status: number;
    }> = [];

    page.on("response", (response) => {
      const url = new URL(response.url());
      if (
        url.pathname.endsWith("/auth/login") ||
        url.pathname.endsWith("/auth/me")
      ) {
        authResponses.push({
          origin: url.origin,
          pathname: url.pathname,
          status: response.status(),
        });
      }
    });

    try {
      await page.goto("/login");
      await page.evaluate(({ email, password }) => {
        const setInputValue = (id: string, value: string) => {
          const input = document.getElementById(id);
          if (!(input instanceof HTMLInputElement)) {
            throw new Error("Expected login field was not found.");
          }
          const setter = Object.getOwnPropertyDescriptor(
            HTMLInputElement.prototype,
            "value",
          )?.set;
          if (!setter) {
            throw new Error("Login field cannot be populated.");
          }
          setter.call(input, value);
          input.dispatchEvent(new Event("input", { bubbles: true }));
          input.dispatchEvent(new Event("change", { bubbles: true }));
        };

        setInputValue("login-email", email);
        setInputValue("login-password", password);
      }, liveEnvironment.identities[role]);
      await page.getByRole("button", { name: "Sign in" }).click();
      await page.waitForURL((url) => url.pathname === "/workspace");

      await page.goto("/account");
      await page
        .getByRole("heading", { name: "Account settings" })
        .waitFor({ state: "visible" });
      const displayedRole = await page
        .locator(".dashboard-details")
        .getByText(roleLabels[role], { exact: true })
        .textContent();
      assert.equal(
        displayedRole,
        roleLabels[role],
        "current-user role must match the configured test role",
      );

      const loginResponse = authResponses.find(
        (response) => response.pathname === `${expectedApiPath}/auth/login`,
      );
      const currentUserResponses = authResponses.filter(
        (response) => response.pathname === `${expectedApiPath}/auth/me`,
      );
      const currentUserResponse =
        currentUserResponses[currentUserResponses.length - 1];

      assert.equal(
        loginResponse?.origin,
        expectedApi.origin,
        "login must use the configured API origin",
      );
      assert.equal(loginResponse?.status, 200, "login must succeed");
      assert.equal(
        currentUserResponse?.origin,
        expectedApi.origin,
        "current-user lookup must use the configured API origin",
      );
      assert.equal(
        currentUserResponse?.status,
        200,
        "current-user lookup must succeed",
      );
    } finally {
      await page.close();
    }
  });
}
