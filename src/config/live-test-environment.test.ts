import { describe, expect, it } from "vitest";
import { parseLiveTestEnvironment } from "./live-test-environment";

const validEnvironment = {
  WORKMARK_LIVE_TESTS: "true",
  WORKMARK_LIVE_ENVIRONMENT: "dedicated-test",
  WORKMARK_LIVE_DATA_AUTHORIZATION: "I_CONFIRM_DEDICATED_TEST_DATA",
  WORKMARK_LIVE_API_BASE_URL: "https://workmark.test.example/api/v1",
  WORKMARK_LIVE_FRONTEND_URL: "https://workmark.test.example",
  WORKMARK_LIVE_SUPER_ADMIN_EMAIL: "super-admin@test.example",
  WORKMARK_LIVE_SUPER_ADMIN_PASSWORD: "safe-test-password",
  WORKMARK_LIVE_COMPANY_ADMIN_EMAIL: "company-admin@test.example",
  WORKMARK_LIVE_COMPANY_ADMIN_PASSWORD: "safe-test-password",
  WORKMARK_LIVE_HR_EMAIL: "hr@test.example",
  WORKMARK_LIVE_HR_PASSWORD: "safe-test-password",
  WORKMARK_LIVE_MANAGER_EMAIL: "manager@test.example",
  WORKMARK_LIVE_MANAGER_PASSWORD: "safe-test-password",
  WORKMARK_LIVE_EMPLOYEE_EMAIL: "employee@test.example",
  WORKMARK_LIVE_EMPLOYEE_PASSWORD: "safe-test-password",
};

describe("parseLiveTestEnvironment", () => {
  it("accepts explicitly authorized dedicated HTTPS test targets and five roles", () => {
    const configuration = parseLiveTestEnvironment(validEnvironment);

    expect(configuration.apiBaseUrl).toBe(
      "https://workmark.test.example/api/v1",
    );
    expect(Object.keys(configuration.identities)).toHaveLength(5);
    expect(configuration.identities.HR.email).toBe("hr@test.example");
  });

  it("allows local HTTP targets only for local development hosts", () => {
    const configuration = parseLiveTestEnvironment({
      ...validEnvironment,
      WORKMARK_LIVE_API_BASE_URL: "http://localhost:8080/api/v1",
      WORKMARK_LIVE_FRONTEND_URL: "http://127.0.0.1:4173",
    });

    expect(configuration.apiBaseUrl).toBe("http://localhost:8080/api/v1");
    expect(configuration.frontendUrl).toBe("http://127.0.0.1:4173");
  });

  it.each([
    ["missing explicit opt-in", { WORKMARK_LIVE_TESTS: undefined }],
    [
      "missing test-data authorization",
      {
        WORKMARK_LIVE_DATA_AUTHORIZATION: undefined,
      },
    ],
    ["non-test environment", { WORKMARK_LIVE_ENVIRONMENT: "production" }],
    [
      "non-HTTPS remote API",
      {
        WORKMARK_LIVE_API_BASE_URL: "http://api.test.example/api/v1",
      },
    ],
    [
      "API URL with query",
      {
        WORKMARK_LIVE_API_BASE_URL:
          "https://workmark.test.example/api/v1?tenant=unsafe",
      },
    ],
    [
      "API URL without audited prefix",
      {
        WORKMARK_LIVE_API_BASE_URL: "https://workmark.test.example",
      },
    ],
    [
      "frontend URL with a path prefix",
      {
        WORKMARK_LIVE_FRONTEND_URL: "https://workmark.test.example/app",
      },
    ],
    [
      "example placeholder target",
      {
        WORKMARK_LIVE_API_BASE_URL: "https://workmark.test.invalid/api/v1",
      },
    ],
    [
      "missing role credential",
      {
        WORKMARK_LIVE_HR_PASSWORD: undefined,
      },
    ],
    [
      "reused role account",
      {
        WORKMARK_LIVE_HR_EMAIL: "employee@test.example",
      },
    ],
  ])(
    "rejects %s before the test runner can make requests",
    (_case, overrides) => {
      expect(() =>
        parseLiveTestEnvironment({
          ...validEnvironment,
          ...overrides,
        }),
      ).toThrow(/Live E2E is blocked/);
    },
  );

  it("does not include supplied credentials in configuration errors", () => {
    const secret = "do-not-print-this-password";
    let error = "";

    try {
      parseLiveTestEnvironment({
        ...validEnvironment,
        WORKMARK_LIVE_TESTS: "false",
        WORKMARK_LIVE_EMPLOYEE_PASSWORD: secret,
      });
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught);
    }

    expect(error).toContain("WORKMARK_LIVE_TESTS=true");
    expect(error).not.toContain(secret);
  });
});
