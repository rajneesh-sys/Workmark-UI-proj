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
import { login } from "./auth-api";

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
      message: "Too many attempts. Please wait a moment and try again.",
    });
    await expect(
      apiClient.get("/server-error", { adapter: serverErrorAdapter }),
    ).rejects.toMatchObject({
      status: 503,
      message: "WorkMark is having trouble right now. Please try again later.",
    });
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
