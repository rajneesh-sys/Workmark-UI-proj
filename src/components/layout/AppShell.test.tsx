import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { AppShell } from "./AppShell";
import { AuthProvider, useAuth } from "../../features/auth/AuthProvider";
import { UserRole } from "../../types/auth";
import { ToastProvider } from "../ui/Toast";
import { queryClient } from "../../services/query/query-client";

function SessionButton() {
  const { establishSession } = useAuth();

  return (
    <button
      type="button"
      onClick={() =>
        establishSession({
          accessToken: "test-session-token",
          tokenType: "Bearer",
          expiresIn: 3600,
          user: {
            id: "test-user",
            companyId: "test-company",
            employeeId: "test-employee",
            email: "manager@example.test",
            role: UserRole.Manager,
          },
        })
      }
    >
      Start test session
    </button>
  );
}

function renderShell() {
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={["/workspace"]}>
            <SessionButton />
            <Routes>
              <Route element={<AppShell />}>
                <Route
                  path="/workspace"
                  element={<p>Workspace test content</p>}
                />
              </Route>
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

describe("application shell", () => {
  it("renders role-aware navigation and the workspace", async () => {
    const user = userEvent.setup();
    renderShell();
    await user.click(
      screen.getByRole("button", { name: "Start test session" }),
    );

    expect(
      await screen.findByText("Workspace test content"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "People" })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Departments" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Company onboarding" }),
    ).not.toBeInTheDocument();
  });

  it("opens and closes mobile navigation", async () => {
    renderShell();
    fireEvent.click(screen.getByRole("button", { name: "Start test session" }));
    await screen.findByRole("navigation", { name: "Workspace pages" });

    const sidebar = screen.getByRole("complementary", {
      name: "Main navigation",
    });
    const openButton = screen.getByRole("button", { name: "Open navigation" });
    fireEvent.click(openButton);
    await waitFor(() => expect(sidebar).toHaveClass("sidebar--open"));

    fireEvent.click(
      screen.getByRole("button", { name: "Dismiss navigation overlay" }),
    );
    await waitFor(() => expect(sidebar).not.toHaveClass("sidebar--open"));
  });
});
