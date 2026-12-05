import { QueryClientProvider } from "@tanstack/react-query";
import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "../../services/api/ApiError";
import { getAccessToken } from "../../services/api/access-token";
import { queryClient } from "../../services/query/query-client";
import { AuthProvider, useAuth } from "../../features/auth/AuthProvider";
import { UserRole } from "../../types/auth";
import { ToastProvider } from "../ui/Toast";
import { AppHeader } from "./AppHeader";
import { logout } from "../../services/api/auth-api";

vi.mock("../../services/api/auth-api", () => ({
  logout: vi.fn(),
}));

function SessionSetup() {
  const { establishSession } = useAuth();
  return (
    <button
      type="button"
      onClick={() => {
        establishSession({
          accessToken: "logout-test-token",
          tokenType: "Bearer",
          expiresIn: 3600,
          user: {
            id: "manager-id",
            companyId: "company-id",
            employeeId: "employee-id",
            email: "manager@example.test",
            role: UserRole.Manager,
          },
        });
        queryClient.setQueryData(["sensitive-user-data"], "private");
      }}
    >
      Start session
    </button>
  );
}

function renderHeader() {
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={["/workspace"]}>
            <SessionSetup />
            <Routes>
              <Route
                path="/workspace"
                element={
                  <>
                    <AppHeader
                      onMenuClick={() => undefined}
                      onCollapseClick={() => undefined}
                      mobileMenuButtonRef={createRef<HTMLButtonElement>()}
                      collapsed={false}
                      mobileOpen={false}
                    />
                    <p>Workspace content</p>
                  </>
                }
              />
              <Route path="/login" element={<p>Sign-in page</p>} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe("application header sign-out", () => {
  beforeEach(() => {
    queryClient.clear();
    vi.mocked(logout).mockReset();
  });

  it("calls backend logout, clears token and sensitive cache, and redirects", async () => {
    const user = userEvent.setup();
    vi.mocked(logout).mockResolvedValueOnce();
    renderHeader();

    await user.click(screen.getByRole("button", { name: "Start session" }));
    await user.click(
      screen.getByRole("button", { name: /manager@example.test/ }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Sign out" }));

    expect(await screen.findByText("Sign-in page")).toBeVisible();
    expect(logout).toHaveBeenCalledOnce();
    expect(getAccessToken()).toBeNull();
    expect(queryClient.getQueryData(["sensitive-user-data"])).toBeUndefined();
  });

  it("clears the local session and warns when server-side logout cannot be confirmed", async () => {
    const user = userEvent.setup();
    vi.mocked(logout).mockRejectedValueOnce(
      new ApiError({
        status: null,
        message:
          "We couldn’t connect to WorkMark. Check your connection and try again.",
        fieldErrors: {},
        kind: "network",
      }),
    );
    renderHeader();

    await user.click(screen.getByRole("button", { name: "Start session" }));
    await user.click(
      screen.getByRole("button", { name: /manager@example.test/ }),
    );
    await user.click(screen.getByRole("menuitem", { name: "Sign out" }));

    expect(await screen.findByText("Sign-in page")).toBeVisible();
    expect(await screen.findByText("Signed out on this device")).toBeVisible();
    expect(getAccessToken()).toBeNull();
    expect(queryClient.getQueryData(["sensitive-user-data"])).toBeUndefined();
  });
});
