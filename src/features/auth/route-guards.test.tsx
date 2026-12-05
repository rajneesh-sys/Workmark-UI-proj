import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { PermissionGuard } from "./PermissionGuard";
import { ProtectedRoute } from "./ProtectedRoute";
import { AuthProvider, useAuth } from "./AuthProvider";
import { UserRole } from "../../types/auth";
import { UNAUTHORIZED_EVENT } from "../../services/api/api-client";
import { queryClient } from "../../services/query/query-client";
import { PublicRoute } from "./PublicRoute";
import { getRoleLandingPath } from "./permissions";

describe("route protection", () => {
  it("redirects unauthenticated users to sign in", async () => {
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/private"]}>
          <Routes>
            <Route
              path="/private"
              element={
                <ProtectedRoute>
                  <p>Private content</p>
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<p>Sign in route</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    expect(await screen.findByText("Sign in route")).toBeInTheDocument();
    expect(screen.queryByText("Private content")).not.toBeInTheDocument();
  });

  it("sends a signed-in role without permission to the forbidden route", async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/setup"]}>
          <SessionSetup />
          <Routes>
            <Route path="/setup" element={<p>Session setup</p>} />
            <Route
              path="/admin"
              element={
                <PermissionGuard roles={[UserRole.SuperAdmin]}>
                  <p>Admin content</p>
                </PermissionGuard>
              }
            />
            <Route path="/forbidden" element={<p>Forbidden route</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await user.click(
      screen.getByRole("button", { name: "Set manager session" }),
    );
    expect(await screen.findByText("Forbidden route")).toBeInTheDocument();
  });

  it("redirects a signed-in user to sign in after a 401 session event", async () => {
    const user = userEvent.setup();
    render(
      <AuthProvider>
        <MemoryRouter initialEntries={["/setup"]}>
          <SessionSetup destination="/private" />
          <Routes>
            <Route path="/setup" element={<p>Session setup</p>} />
            <Route
              path="/private"
              element={
                <ProtectedRoute>
                  <ExpiredSessionTrigger />
                </ProtectedRoute>
              }
            />
            <Route path="/login" element={<p>Sign in route</p>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>,
    );

    await user.click(
      screen.getByRole("button", { name: "Set manager session" }),
    );
    await user.click(
      await screen.findByRole("button", { name: "Trigger 401" }),
    );

    expect(await screen.findByText("Sign in route")).toBeInTheDocument();
    expect(queryClient.getQueryData(["sensitive-user-data"])).toBeUndefined();
  });

  it.each([
    [UserRole.SuperAdmin, "/workspace"],
    [UserRole.CompanyAdmin, "/workspace"],
    [UserRole.HR, "/workspace"],
    [UserRole.Manager, "/workspace"],
    [UserRole.Employee, "/workspace"],
  ] as const)(
    "routes %s to its authorized landing page",
    async (role, landingPath) => {
      const user = userEvent.setup();
      render(
        <AuthProvider>
          <MemoryRouter initialEntries={["/login"]}>
            <RoleSessionSetup role={role} />
            <Routes>
              <Route
                path="/login"
                element={
                  <PublicRoute>
                    <p>Sign in route</p>
                  </PublicRoute>
                }
              />
              <Route path={landingPath} element={<p>Role landing</p>} />
            </Routes>
          </MemoryRouter>
        </AuthProvider>,
      );

      await user.click(
        screen.getByRole("button", { name: "Set role session" }),
      );
      expect(await screen.findByText("Role landing")).toBeVisible();
      expect(getRoleLandingPath(role)).toBe(landingPath);
    },
  );
});

function SessionSetup({ destination = "/admin" }: { destination?: string }) {
  const { establishSession } = useAuth();
  const navigate = useNavigate();
  return (
    <button
      type="button"
      onClick={() => {
        establishSession({
          accessToken: "test-token",
          tokenType: "Bearer",
          expiresIn: 3600,
          user: {
            id: "manager",
            companyId: "company",
            employeeId: "employee",
            email: "manager@example.test",
            role: UserRole.Manager,
          },
        });
        queryClient.setQueryData(["sensitive-user-data"], "private");
        navigate(destination);
      }}
    >
      Set manager session
    </button>
  );
}

function RoleSessionSetup({ role }: { role: UserRole }) {
  const { establishSession } = useAuth();
  return (
    <button
      type="button"
      onClick={() =>
        establishSession({
          accessToken: "test-token",
          tokenType: "Bearer",
          expiresIn: 3600,
          user: {
            id: "role-user",
            companyId: role === UserRole.SuperAdmin ? null : "company",
            employeeId: null,
            email: "user@example.test",
            role,
          },
        })
      }
    >
      Set role session
    </button>
  );
}

function ExpiredSessionTrigger() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(UNAUTHORIZED_EVENT))}
    >
      Trigger 401
    </button>
  );
}
