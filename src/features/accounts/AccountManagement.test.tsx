import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../components/ui/Toast";
import { AuthProvider, useAuth } from "../auth/AuthProvider";
import { UserRole, type UserRole as Role } from "../../types/auth";
import type { AuthUserView, EmployeeView, PageResponse } from "../../types/api";
import { getCurrentUser } from "../../services/api/auth-api";
import { queryClient } from "../../services/query/query-client";
import { getMyCompany } from "../companies/companies-api";
import { changePassword, createCompanyAccount } from "./accounts-api";
import { AccountPage } from "./AccountPage";
import { CompanyAccountPage } from "./CompanyAccountPage";
import { listEmployees } from "../employees/employees-api";

vi.mock("../../services/api/auth-api", () => ({
  getCurrentUser: vi.fn(),
}));
vi.mock("../companies/companies-api", () => ({
  getMyCompany: vi.fn(),
}));
vi.mock("./accounts-api", () => ({
  changePassword: vi.fn(),
  createCompanyAccount: vi.fn(),
}));
vi.mock("../employees/employees-api", () => ({
  listEmployees: vi.fn(),
}));

const companyUser: AuthUserView = {
  id: "account-1",
  companyId: "company-1",
  employeeId: null,
  email: "admin@example.test",
  role: UserRole.CompanyAdmin,
};
const employee: EmployeeView = {
  id: "employee-1",
  companyId: "company-1",
  employeeCode: "WM-001",
  firstName: "Morgan",
  lastName: "Reed",
  email: "morgan@example.test",
  phone: null,
  departmentId: null,
  managerId: null,
  designation: "Analyst",
  joiningDate: "2025-02-01",
  status: "ACTIVE",
};

function page<T>(content: T[]): PageResponse<T> {
  return {
    content,
    pageNumber: 0,
    pageSize: 20,
    totalElements: content.length,
    totalPages: 1,
    first: true,
    last: true,
  };
}

function Session({ role, children }: { role: Role; children: ReactNode }) {
  const { user, establishSession } = useAuth();
  if (!user) {
    return (
      <button
        type="button"
        onClick={() =>
          establishSession({
            accessToken: "test-token",
            tokenType: "Bearer",
            expiresIn: 3600,
            user: {
              id: "account-1",
              companyId: "company-1",
              employeeId: null,
              email: "admin@example.test",
              role,
            },
          })
        }
      >
        Start session
      </button>
    );
  }
  return children;
}

function renderPage(element: ReactNode, role: Role) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <ToastProvider>
          <MemoryRouter>
            <Session role={role}>{element}</Session>
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  queryClient.clear();
  vi.clearAllMocks();
  vi.mocked(getCurrentUser).mockResolvedValue(companyUser);
  vi.mocked(getMyCompany).mockResolvedValue({
    id: "company-1",
    companyName: "Northwind Studio",
    email: "hello@northwind.test",
    phone: null,
    address: null,
    timeZoneId: "UTC",
    status: "ACTIVE",
    createdAt: "2025-01-01T00:00:00Z",
    updatedAt: "2025-01-01T00:00:00Z",
  });
  vi.mocked(listEmployees).mockResolvedValue(page([employee]));
  vi.mocked(createCompanyAccount).mockResolvedValue({
    id: "account-2",
    companyId: "company-1",
    employeeId: null,
    email: "hr@example.test",
    role: UserRole.HR,
  });
  vi.mocked(changePassword).mockResolvedValue(undefined);
});

describe("account administration", () => {
  it("loads the current account contract and clears session/cache after password change", async () => {
    const user = userEvent.setup();
    const view = render(
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <ToastProvider>
            <MemoryRouter>
              <Session role={UserRole.CompanyAdmin}>
                <AccountPage />
              </Session>
            </MemoryRouter>
          </ToastProvider>
        </AuthProvider>
      </QueryClientProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Start session" }));

    expect(await screen.findByText("admin@example.test")).toBeVisible();
    expect(await screen.findByText("Northwind Studio")).toBeVisible();
    await user.type(
      screen.getByLabelText("Current password"),
      "CurrentPassword1",
    );
    await user.type(
      screen.getByLabelText("New password"),
      "DifferentPassword2",
    );
    queryClient.setQueryData(["sensitive"], { value: "private" });
    await user.click(screen.getByRole("button", { name: "Change password" }));

    await waitFor(() => {
      expect(vi.mocked(changePassword).mock.calls[0]?.[0]).toEqual({
        currentPassword: "CurrentPassword1",
        newPassword: "DifferentPassword2",
      });
      expect(queryClient.getQueryData(["sensitive"])).toBeUndefined();
    });
    expect(
      await screen.findByText(
        "All current sessions were invalidated. Please sign in again.",
      ),
    ).toBeVisible();
    view.unmount();
  });

  it("creates only an HR account from the company account form", async () => {
    const user = userEvent.setup();
    renderPage(<CompanyAccountPage />, UserRole.CompanyAdmin);
    await user.click(screen.getByRole("button", { name: "Start session" }));
    await user.type(screen.getByLabelText("Display name"), "Morgan Reed");
    await user.type(screen.getByLabelText("Email address"), "hr@example.test");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(vi.mocked(createCompanyAccount).mock.calls[0]?.[0]).toEqual({
        role: "HR",
        displayName: "Morgan Reed",
        email: "hr@example.test",
      });
    });
    expect(await screen.findByText("Account created")).toBeVisible();
    expect(screen.queryByText("one-time-secret")).toBeNull();
  });

  it("links Manager account creation only to an active returned employee", async () => {
    const user = userEvent.setup();
    vi.mocked(createCompanyAccount).mockResolvedValue({
      id: "account-2",
      companyId: "company-1",
      employeeId: employee.id,
      email: employee.email,
      role: UserRole.Manager,
    });
    renderPage(<CompanyAccountPage />, UserRole.CompanyAdmin);
    await user.click(screen.getByRole("button", { name: "Start session" }));
    const roleSelect = screen.getByRole("combobox", { name: "Account role" });
    roleSelect.focus();
    await user.keyboard("{Enter}{ArrowDown}{Enter}");

    const employeeSelect = await screen.findByRole("combobox", {
      name: "Active employee",
    });
    employeeSelect.focus();
    await user.keyboard("{Enter}{Enter}");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    await waitFor(() => {
      expect(vi.mocked(createCompanyAccount).mock.calls[0]?.[0]).toEqual({
        role: "MANAGER",
        employeeId: employee.id,
        email: employee.email,
      });
    });
    expect(await screen.findByText("Account created")).toBeVisible();
  });
});
