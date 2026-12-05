import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../services/api/api-client";
import { UserRole } from "../../types/auth";
import { ApiError } from "../../services/api/ApiError";
import {
  changePassword,
  createCompanyAccount,
  createEmployeeAccount,
} from "./accounts-api";

vi.mock("../../services/api/api-client", () => ({
  apiClient: {
    post: vi.fn(),
  },
}));

const employeeAccount = {
  id: "account-1",
  companyId: "company-1",
  employeeId: "employee-1",
  email: "morgan@example.test",
  role: UserRole.Employee,
};

function envelope(data: unknown) {
  return {
    data: {
      success: true,
      message: "OK",
      data,
      timestamp: "2026-01-01T00:00:00Z",
    },
  };
}

describe("account API service", () => {
  beforeEach(() => {
    vi.mocked(apiClient.post).mockReset();
  });

  it("uses the employee-account contract and drops setup-token fields", async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce(
      envelope({
        user: employeeAccount,
        passwordSetupToken: "one-time-secret",
        passwordSetupExpiresAt: "2026-01-01T00:30:00Z",
      }) as never,
    );

    await expect(createEmployeeAccount("employee-1")).resolves.toEqual(
      employeeAccount,
    );
    expect(apiClient.post).toHaveBeenCalledWith("/auth/employee-account", {
      employeeId: "employee-1",
    });
  });

  it("sends the exact HR account request and rejects a mismatched response role", async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce(
      envelope({
        user: { ...employeeAccount, employeeId: null, role: UserRole.HR },
        passwordSetupToken: "one-time-secret",
      }) as never,
    );
    await expect(
      createCompanyAccount({
        role: "HR",
        displayName: "Morgan Reed",
        email: "morgan@example.test",
      }),
    ).resolves.toMatchObject({ role: UserRole.HR });
    expect(apiClient.post).toHaveBeenCalledWith("/auth/company-account", {
      role: "HR",
      displayName: "Morgan Reed",
      email: "morgan@example.test",
    });

    vi.mocked(apiClient.post).mockResolvedValueOnce(
      envelope({
        user: { ...employeeAccount, role: UserRole.Manager },
      }) as never,
    );
    await expect(
      createCompanyAccount({
        role: "HR",
        displayName: "Morgan Reed",
        email: "morgan@example.test",
      }),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it("changes the current account password using the audited endpoint", async () => {
    vi.mocked(apiClient.post).mockResolvedValueOnce(envelope(null) as never);

    await expect(
      changePassword({
        currentPassword: "CurrentPassword1",
        newPassword: "DifferentPassword2",
      }),
    ).resolves.toBeUndefined();
    expect(apiClient.post).toHaveBeenCalledWith("/auth/password", {
      currentPassword: "CurrentPassword1",
      newPassword: "DifferentPassword2",
    });
  });
});
