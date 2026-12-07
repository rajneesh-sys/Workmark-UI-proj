import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "axios";
import { describe, expect, it, vi } from "vitest";
import { environment } from "../../config/environment";
import { getAccessToken, setAccessToken } from "./access-token";
import { apiClient, UNAUTHORIZED_EVENT } from "./api-client";
import {
  activateAccount,
  confirmPasswordReset,
  login,
  requestPasswordReset,
} from "./auth-api";

describe("central API client", () => {
  it("uses the configured base URL, JSON headers, and request timeout", () => {
    expect(apiClient.defaults.baseURL).toBe(environment.apiBaseUrl);
    expect(apiClient.defaults.timeout).toBe(15_000);
  });

  it("sends login to the configured API prefix and parses the success envelope", async () => {
    const previousBaseUrl = apiClient.defaults.baseURL;
    const previousAdapter = apiClient.defaults.adapter;
    apiClient.defaults.baseURL = "https://api.example.test/api/v1";
    apiClient.defaults.adapter = async (config) => {
      expect(apiClient.getUri(config)).toBe(
        "https://api.example.test/api/v1/auth/login",
      );
      return {
        config,
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
        data: {
          success: true,
          message: "OK",
          timestamp: "2026-01-01T00:00:00Z",
          data: {
            accessToken: "test-token",
            tokenType: "Bearer",
            expiresIn: 3600,
            user: {
              id: "test-user",
              companyId: null,
              employeeId: null,
              email: "admin@example.test",
              role: "SUPER_ADMIN",
            },
          },
        },
      };
    };

    try {
      await expect(
        login({ email: "admin@example.test", password: "test-password" }),
      ).resolves.toMatchObject({
        accessToken: "test-token",
        tokenType: "Bearer",
        user: { role: "SUPER_ADMIN" },
      });
    } finally {
      if (previousBaseUrl === undefined) {
        delete apiClient.defaults.baseURL;
      } else {
        apiClient.defaults.baseURL = previousBaseUrl;
      }
      if (previousAdapter === undefined) {
        delete apiClient.defaults.adapter;
      } else {
        apiClient.defaults.adapter = previousAdapter;
      }
    }
  });

  it("does not send requests when the production API URL is invalid", async () => {
    const descriptor = Object.getOwnPropertyDescriptor(
      environment,
      "apiBaseUrlError",
    );
    Object.defineProperty(environment, "apiBaseUrlError", {
      configurable: true,
      value: "WorkMark is not configured to connect securely.",
    });
    const adapter: AxiosAdapter = vi.fn();

    try {
      await expect(
        apiClient.get("/protected", { adapter }),
      ).rejects.toMatchObject({
        kind: "configuration",
        message: "WorkMark is not configured to connect securely.",
      });
      expect(adapter).not.toHaveBeenCalled();
    } finally {
      if (descriptor) {
        Object.defineProperty(environment, "apiBaseUrlError", descriptor);
      }
    }
  });

  it("keeps the bearer token in memory rather than browser storage", () => {
    setAccessToken("private-test-token");

    expect(getAccessToken()).toBe("private-test-token");
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);

    setAccessToken(null);
  });

  it("attaches the in-memory bearer token and clears it after HTTP 401", async () => {
    setAccessToken("private-test-token");
    const unauthorized = vi.fn();
    window.addEventListener(UNAUTHORIZED_EVENT, unauthorized);
    const adapter: AxiosAdapter = (config) => {
      expect(config.headers.get("Authorization")).toBe(
        "Bearer private-test-token",
      );
      expect(config.headers.get("Accept")).toBe("application/json");
      return Promise.reject(
        new AxiosError("Unauthorized", "ERR_BAD_REQUEST", config, undefined, {
          status: 401,
          statusText: "Unauthorized",
          headers: new AxiosHeaders(),
          config,
          data: {
            success: false,
            message: "Authentication is required",
            data: null,
            timestamp: "2026-01-01T00:00:00Z",
          },
        }),
      );
    };

    await expect(
      apiClient.get("/protected", { adapter }),
    ).rejects.toMatchObject({
      name: "ApiError",
      status: 401,
    });
    expect(getAccessToken()).toBeNull();
    expect(unauthorized).toHaveBeenCalledTimes(1);
    window.removeEventListener(UNAUTHORIZED_EVENT, unauthorized);
  });

  it("normalizes network failures without exposing low-level error details", async () => {
    const adapter: AxiosAdapter = (config) =>
      Promise.reject(
        new AxiosError("socket secret detail", "ERR_NETWORK", config),
      );

    await expect(
      apiClient.get("/unavailable", { adapter }),
    ).rejects.toMatchObject({
      name: "ApiError",
      status: null,
      kind: "network",
      message:
        "We couldn’t connect to WorkMark. Check your connection and try again.",
    });
  });

  it("normalizes request timeouts without exposing adapter details", async () => {
    const adapter: AxiosAdapter = (config) =>
      Promise.reject(new AxiosError("timeout detail", "ECONNABORTED", config));

    await expect(apiClient.get("/timeout", { adapter })).rejects.toMatchObject({
      status: null,
      kind: "network",
      message:
        "We couldn’t connect to WorkMark. Check your connection and try again.",
    });
  });

  it("does not clear the session or emit expiry for HTTP 403", async () => {
    setAccessToken("still-valid-token");
    const unauthorized = vi.fn();
    window.addEventListener(UNAUTHORIZED_EVENT, unauthorized);
    const adapter: AxiosAdapter = (config) =>
      Promise.reject(createHttpError(config, 403, "Forbidden"));

    await expect(
      apiClient.get("/forbidden", { adapter }),
    ).rejects.toMatchObject({
      status: 403,
      message: "You don’t have permission to complete this action.",
    });
    expect(getAccessToken()).toBe("still-valid-token");
    expect(unauthorized).not.toHaveBeenCalled();
    window.removeEventListener(UNAUTHORIZED_EVENT, unauthorized);
  });

  it("does not treat unauthenticated login 401 responses as an expired session", async () => {
    const unauthorized = vi.fn();
    window.addEventListener(UNAUTHORIZED_EVENT, unauthorized);
    const adapter: AxiosAdapter = (config) =>
      Promise.reject(createHttpError(config, 401, "Unauthorized"));

    await expect(
      apiClient.post("/auth/login", {}, { adapter }),
    ).rejects.toMatchObject({
      status: 401,
    });
    expect(unauthorized).not.toHaveBeenCalled();
    window.removeEventListener(UNAUTHORIZED_EVENT, unauthorized);
  });

  it.each([
    [
      "login",
      () => login({ email: "user@example.test", password: "password" }),
    ],
    ["activation", () => activateAccount("a".repeat(40), "StrongPassword2026")],
    ["reset request", () => requestPasswordReset("user@example.test")],
    [
      "reset confirmation",
      () => confirmPasswordReset("a".repeat(40), "StrongPassword2026"),
    ],
  ])(
    "does not attach a bearer token or expire the session for public %s 401",
    async (_name, request) => {
      setAccessToken("existing-session-token");
      const unauthorized = vi.fn();
      window.addEventListener(UNAUTHORIZED_EVENT, unauthorized);
      const previousAdapter = apiClient.defaults.adapter;
      apiClient.defaults.adapter = (config) => {
        expect(config.headers.get("Authorization")).toBe(false);
        expect(config.headers.toJSON()).not.toHaveProperty("Authorization");
        return Promise.reject(createHttpError(config, 401, "Unauthorized"));
      };

      try {
        await expect(request()).rejects.toMatchObject({ status: 401 });
        expect(getAccessToken()).toBe("existing-session-token");
        expect(unauthorized).not.toHaveBeenCalled();
      } finally {
        window.removeEventListener(UNAUTHORIZED_EVENT, unauthorized);
        if (previousAdapter === undefined) {
          delete apiClient.defaults.adapter;
        } else {
          apiClient.defaults.adapter = previousAdapter;
        }
      }
    },
  );

  it("sends the activation DTO as JSON to the audited endpoint without bearer authentication", async () => {
    setAccessToken("existing-session-token");
    const previousBaseUrl = apiClient.defaults.baseURL;
    const previousAdapter = apiClient.defaults.adapter;
    apiClient.defaults.baseURL = "https://api.example.test/api/v1";
    apiClient.defaults.adapter = async (config) => {
      expect(apiClient.getUri(config)).toBe(
        "https://api.example.test/api/v1/auth/activate",
      );
      expect(config.method).toBe("post");
      expect(config.headers.get("Content-Type")).toMatch(/^application\/json/);
      expect(config.headers.toJSON()).not.toHaveProperty("Authorization");
      expect(JSON.parse(config.data as string)).toEqual({
        token: "a".repeat(40),
        password: "StrongPassword2026",
      });
      return {
        config,
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
        data: {
          success: true,
          message: "OK",
          data: null,
          timestamp: "2026-01-01T00:00:00Z",
        },
      };
    };
    try {
      await expect(
        activateAccount("a".repeat(40), "StrongPassword2026"),
      ).resolves.toBeUndefined();
    } finally {
      if (previousBaseUrl === undefined) delete apiClient.defaults.baseURL;
      else apiClient.defaults.baseURL = previousBaseUrl;
      if (previousAdapter === undefined) delete apiClient.defaults.adapter;
      else apiClient.defaults.adapter = previousAdapter;
    }
  });

  it("accepts generic asynchronous reset acknowledgements without a bearer token", async () => {
    setAccessToken("existing-session-token");
    const previousAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = async (config) => {
      expect(apiClient.getUri(config)).toContain(
        "/auth/password-reset/request",
      );
      expect(config.method).toBe("post");
      expect(config.headers.get("Authorization")).toBe(false);
      expect(config.headers.get("Content-Type")).toMatch(/^application\/json/);
      expect(JSON.parse(config.data as string)).toEqual({
        email: "person@example.test",
      });
      return {
        config,
        status: 202,
        statusText: "Accepted",
        headers: new AxiosHeaders(),
        data: {
          success: true,
          message: "If the account is eligible, instructions will be sent",
          data: { developmentToken: "must-not-reach-ui" },
          timestamp: "2026-01-01T00:00:00Z",
        },
      };
    };

    try {
      await expect(
        requestPasswordReset("person@example.test"),
      ).resolves.toBeUndefined();
      expect(getAccessToken()).toBe("existing-session-token");
    } finally {
      if (previousAdapter === undefined) delete apiClient.defaults.adapter;
      else apiClient.defaults.adapter = previousAdapter;
      setAccessToken(null);
    }
  });

  it("serializes the exact public reset-confirmation DTO without bearer authentication", async () => {
    setAccessToken("existing-session-token");
    const previousAdapter = apiClient.defaults.adapter;
    apiClient.defaults.adapter = async (config) => {
      expect(apiClient.getUri(config)).toContain(
        "/auth/password-reset/confirm",
      );
      expect(config.headers.get("Authorization")).toBe(false);
      expect(JSON.parse(config.data as string)).toEqual({
        token: "r".repeat(40),
        newPassword: "  DifferentPassword2026  ",
      });
      return {
        config,
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
        data: {
          success: true,
          message: "Password reset; sign in again",
          data: null,
          timestamp: "2026-01-01T00:00:00Z",
        },
      };
    };
    try {
      await expect(
        confirmPasswordReset("r".repeat(40), "  DifferentPassword2026  "),
      ).resolves.toBeUndefined();
      expect(getAccessToken()).toBe("existing-session-token");
    } finally {
      if (previousAdapter === undefined) delete apiClient.defaults.adapter;
      else apiClient.defaults.adapter = previousAdapter;
      setAccessToken(null);
    }
  });

  it("clears an invalid token and emits only one expiry event for concurrent 401s", async () => {
    setAccessToken("expired-token");
    const unauthorized = vi.fn();
    window.addEventListener(UNAUTHORIZED_EVENT, unauthorized);
    const adapter: AxiosAdapter = (config) =>
      Promise.reject(createHttpError(config, 401, "Unauthorized"));

    await Promise.allSettled([
      apiClient.get("/private/one", { adapter }),
      apiClient.get("/private/two", { adapter }),
    ]);

    expect(getAccessToken()).toBeNull();
    expect(unauthorized).toHaveBeenCalledTimes(1);
    window.removeEventListener(UNAUTHORIZED_EVENT, unauthorized);
  });

  it("returns generic feedback for rate limits and server errors", async () => {
    const rateLimitAdapter: AxiosAdapter = (config) =>
      Promise.reject(createHttpError(config, 429, "Rate limited"));
    const serverErrorAdapter: AxiosAdapter = (config) =>
      Promise.reject(createHttpError(config, 503, "internal details"));

    await expect(
      apiClient.get("/rate-limited", { adapter: rateLimitAdapter }),
    ).rejects.toMatchObject({
      status: 429,
      message:
        "This action is temporarily rate-limited. Please wait and try again.",
    });
    await expect(
      apiClient.get("/server-error", { adapter: serverErrorAdapter }),
    ).rejects.toMatchObject({
      status: 503,
      message:
        "This service is temporarily unavailable. Please try again later.",
    });
  });

  it.each([
    "30",
    "Wed, 21 Oct 2037 07:28:00 GMT",
    "Sunday, 21-Oct-37 07:28:00 GMT",
    "Sun Oct 21 07:28:00 2037",
  ])("exposes a valid 429 Retry-After deadline", async (header) => {
    const start = Date.now();
    const adapter: AxiosAdapter = (config) => {
      const error = createHttpError(config, 429, "Rate limited");
      if (error.response) error.response.headers["retry-after"] = header;
      return Promise.reject(error);
    };
    const error = await apiClient
      .get("/rate-limited", { adapter })
      .catch((value: unknown) => value);
    expect(error).toMatchObject({ status: 429 });
    expect(error).toHaveProperty("retryAt", expect.any(Number));
    const expected = header === "30" ? start + 30_000 : Date.parse(header);
    expect(
      Math.abs((error as { retryAt: number }).retryAt - expected),
    ).toBeLessThan(1000);
  });

  it("ignores malformed Retry-After values", async () => {
    const adapter: AxiosAdapter = (config) => {
      const error = createHttpError(config, 429, "Rate limited");
      if (error.response) error.response.headers["retry-after"] = "-1";
      return Promise.reject(error);
    };
    await expect(
      apiClient.get("/rate-limited", { adapter }),
    ).rejects.toMatchObject({ retryAt: null });
  });

  it("is configured without Axios credentials", () => {
    expect(apiClient.defaults.withCredentials).not.toBe(true);
    expect(axios.defaults.withCredentials).not.toBe(true);
  });
});

function createHttpError(
  config: InternalAxiosRequestConfig,
  status: number,
  statusText: string,
) {
  return new AxiosError(statusText, "ERR_BAD_REQUEST", config, undefined, {
    status,
    statusText,
    headers: new AxiosHeaders(),
    config,
    data: {
      success: false,
      message: "sensitive server message",
      data: null,
      timestamp: "2026-01-01T00:00:00Z",
    },
  });
}
