import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "./api-client";
import {
  activateAccount,
  confirmPasswordReset,
  getCurrentUser,
  login,
  logout,
  requestPasswordReset,
} from "./auth-api";
import { ApiError } from "./ApiError";
import { UserRole } from "../../types/auth";

vi.mock("./api-client", () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const user = {
  id: "c074a7a5-4903-42de-aa76-b118c9e6d6c6",
  companyId: "c074a7a5-4903-42de-aa76-b118c9e6d6c7",
  employeeId: null,
  email: "admin@example.test",
  role: UserRole.CompanyAdmin,
};

function envelope(data: unknown, status = 200) {
  return {
    status,
    data: {
      success: true,
      message: "OK",
      data,
      timestamp: "2026-01-01T00:00:00Z",
    },
  };
}

describe("authentication API service", () => {
  beforeEach(() => {
    vi.mocked(apiClient.get).mockReset();
    vi.mocked(apiClient.post).mockReset();
  });

  it("uses the verified login path and validates the token/user contract", async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce(
      envelope({
        accessToken: "memory-only-test-token",
        tokenType: "Bearer",
        expiresIn: 3600,
        user,
      }) as never,
    );

    await expect(
      login({ email: "admin@example.test", password: "secret" }),
    ).resolves.toMatchObject({
      accessToken: "memory-only-test-token",
      tokenType: "Bearer",
      user: { role: UserRole.CompanyAdmin },
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      "/auth/login",
      {
        email: "admin@example.test",
        password: "secret",
      },
      { headers: { Authorization: false } },
    );
  });

  it("rejects unexpected login responses without accepting a token", async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce(
      envelope({
        accessToken: "token",
        tokenType: "Bearer",
        expiresIn: 0,
        user,
      }) as never,
    );

    await expect(
      login({ email: "admin@example.test", password: "secret" }),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it("rejects an activation response that is not a successful void envelope", async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce(envelope({}) as never);
    await expect(
      activateAccount("a".repeat(40), "StrongPassword2026"),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it("rejects password-reset bodies larger than the backend boundary limit", async () => {
    await expect(
      requestPasswordReset(`${"x".repeat(5000)}@example.test`),
    ).rejects.toMatchObject({
      message: "The password-reset request is too large to process.",
    });
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it("rejects reset acknowledgements that do not use HTTP 202", async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce(envelope({}) as never);
    await expect(
      requestPasswordReset("admin@example.test"),
    ).rejects.toMatchObject({
      status: 200,
      message: "The server returned an unexpected response. Please try again.",
    });
  });

  it("uses only the audited current-user, logout, recovery, activation and reset paths", async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce(envelope(user) as never);
    vi.mocked(apiClient.post)
      .mockResolvedValueOnce(envelope(null) as never)
      .mockResolvedValueOnce(envelope({}, 202) as never)
      .mockResolvedValueOnce(envelope(null) as never)
      .mockResolvedValueOnce(envelope(null) as never);

    await expect(getCurrentUser()).resolves.toEqual(user);
    await logout();
    await requestPasswordReset("admin@example.test");
    await activateAccount("a".repeat(40), "StrongPassword2026");
    await confirmPasswordReset("b".repeat(40), "OtherPassword2026");

    expect(apiClient.get).toHaveBeenCalledWith("/auth/me");
    expect(vi.mocked(apiClient.post).mock.calls).toEqual([
      ["/auth/logout"],
      [
        "/auth/password-reset/request",
        '{"email":"admin@example.test"}',
        {
          headers: {
            Authorization: false,
            "Content-Type": "application/json",
          },
        },
      ],
      [
        "/auth/activate",
        { token: "a".repeat(40), password: "StrongPassword2026" },
        { headers: { Authorization: false } },
      ],
      [
        "/auth/password-reset/confirm",
        JSON.stringify({
          token: "b".repeat(40),
          newPassword: "OtherPassword2026",
        }),
        {
          headers: {
            Authorization: false,
            "Content-Type": "application/json",
          },
        },
      ],
    ]);
  });
});
