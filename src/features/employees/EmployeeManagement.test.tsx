import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryClient } from "../../services/query/query-client";
import { ApiError } from "../../services/api/ApiError";
import type {
  DepartmentView,
  EmployeeView,
  PageResponse,
} from "../../types/api";
import { UserRole, type UserRole as Role } from "../../types/auth";
import { AuthProvider, useAuth } from "../auth/AuthProvider";
import { createEmployeeAccount } from "../accounts/accounts-api";
import { listDepartments } from "../departments/departments-api";
import { EmployeeDirectoryPage } from "./EmployeeDirectoryPage";
import { EmployeeDetailPage } from "./EmployeeDetailPage";
import { EmployeeFormPage } from "./EmployeeFormPage";
import {
  createEmployee,
  getEmployee,
  listEmployees,
  updateEmployee,
} from "./employees-api";

vi.mock("../departments/departments-api", () => ({
  listDepartments: vi.fn(),
  getDepartment: vi.fn(),
}));
vi.mock("./employees-api", () => ({
  createEmployee: vi.fn(),
  getEmployee: vi.fn(),
  listEmployees: vi.fn(),
  getMyEmployee: vi.fn(),
  updateEmployee: vi.fn(),
  updateEmployeeStatus: vi.fn(),
}));
vi.mock("../accounts/accounts-api", () => ({
  createEmployeeAccount: vi.fn(),
}));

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

function page<T>(
  content: T[],
  pageNumber = 0,
  totalPages = 1,
  totalElements = content.length,
): PageResponse<T> {
  return {
    content,
    pageNumber,
    pageSize: 20,
    totalElements,
    totalPages,
    first: pageNumber === 0,
    last: pageNumber >= totalPages - 1,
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
              id: "user-1",
              companyId: "company-1",
              employeeId: null,
              email: "user@example.test",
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

function renderDirectory(role: Role) {
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter>
          <Session role={role}>
            <EmployeeDirectoryPage />
          </Session>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

function renderCreateForm() {
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter>
          <Session role={UserRole.HR}>
            <EmployeeFormPage />
          </Session>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

function renderEditForm() {
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={["/team/employee-1/edit"]}>
          <Session role={UserRole.HR}>
            <Routes>
              <Route
                path="/team/:employeeId/edit"
                element={<EmployeeFormPage />}
              />
            </Routes>
          </Session>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

function renderEmployeeDetail(role: Role) {
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={["/team/employee-1"]}>
          <Session role={role}>
            <Routes>
              <Route
                path="/team/:employeeId"
                element={<EmployeeDetailPage />}
              />
            </Routes>
          </Session>
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  queryClient.clear();
  vi.clearAllMocks();
  vi.mocked(listEmployees).mockResolvedValue(page([employee], 0, 2, 21));
  vi.mocked(listDepartments).mockResolvedValue(
    page<DepartmentView>([], 0, 1, 0),
  );
  vi.mocked(createEmployee).mockResolvedValue(employee);
  vi.mocked(getEmployee).mockResolvedValue(employee);
  vi.mocked(updateEmployee).mockResolvedValue(employee);
  vi.mocked(createEmployeeAccount).mockResolvedValue({
    id: "account-1",
    companyId: "company-1",
    employeeId: employee.id,
    email: employee.email,
    role: UserRole.Employee,
  });
});

describe("employee management", () => {
  it("renders backend-scoped directory data with pagination", async () => {
    const user = userEvent.setup();
    renderDirectory(UserRole.Manager);
    await user.click(screen.getByRole("button", { name: "Start session" }));

    expect(await screen.findByText("Morgan Reed")).toBeVisible();
    expect(
      screen.getByText("21 records returned for this search and access scope."),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Next page" }));

    await waitFor(() => {
      expect(listEmployees).toHaveBeenLastCalledWith(
        { page: 1, size: 20, sort: "lastName,asc" },
        expect.any(AbortSignal),
      );
    });
    expect(screen.queryByRole("link", { name: "Add employee" })).toBeNull();
  });

  it("submits only the supported search parameter", async () => {
    const user = userEvent.setup();
    renderDirectory(UserRole.HR);
    await user.click(screen.getByRole("button", { name: "Start session" }));
    await user.type(
      screen.getByRole("searchbox", { name: "Search employees" }),
      "Morgan",
    );
    await user.click(screen.getByRole("button", { name: "Search" }));

    await waitFor(() => {
      expect(listEmployees).toHaveBeenLastCalledWith(
        { page: 0, size: 20, sort: "lastName,asc", search: "Morgan" },
        expect.any(AbortSignal),
      );
    });
    expect(screen.getByRole("link", { name: "Add employee" })).toBeVisible();
  });

  it("renders a loading skeleton and then displays results", async () => {
    const user = userEvent.setup();
    let resolveEmployees: (
      value: PageResponse<EmployeeView>,
    ) => void = () => {};
    vi.mocked(listEmployees).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveEmployees = resolve;
        }),
    );
    renderDirectory(UserRole.CompanyAdmin);
    await user.click(screen.getByRole("button", { name: "Start session" }));

    expect(
      screen.getByRole("status", { name: "Loading employees" }),
    ).toBeInTheDocument();
    resolveEmployees(page([employee]));
    expect(await screen.findByText("Morgan Reed")).toBeVisible();
  });

  it("shows a safe error state when the directory request fails", async () => {
    const user = userEvent.setup();
    vi.mocked(listEmployees).mockRejectedValue(
      new ApiError({
        status: null,
        message:
          "We couldn’t connect to WorkMark. Check your connection and try again.",
        fieldErrors: {},
        kind: "network",
      }),
    );
    renderDirectory(UserRole.HR);
    await user.click(screen.getByRole("button", { name: "Start session" }));

    expect(
      await screen.findByRole("alert", {}, { timeout: 5000 }),
    ).toHaveTextContent("We couldn’t connect to WorkMark.");
  });

  it("creates an employee using the audited request shape and invalidates employee data", async () => {
    const user = userEvent.setup();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    renderCreateForm();
    await user.click(screen.getByRole("button", { name: "Start session" }));

    await user.type(screen.getByLabelText("Employee code"), "WM-300");
    await user.type(screen.getByLabelText("First name"), "Taylor");
    await user.type(screen.getByLabelText("Last name"), "Wong");
    await user.type(screen.getByLabelText("Email"), "taylor@example.test");
    fireEvent.change(screen.getByLabelText("Joining date"), {
      target: { value: "2025-09-10" },
    });

    await user.click(screen.getByRole("button", { name: "Save employee" }));

    await waitFor(() => {
      expect(createEmployee).toHaveBeenCalledWith({
        employeeCode: "WM-300",
        firstName: "Taylor",
        lastName: "Wong",
        email: "taylor@example.test",
        phone: null,
        departmentId: null,
        managerId: null,
        designation: null,
        joiningDate: "2025-09-10",
      });
    });
    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ["employees"],
    });
  });

  it("updates an employee while preserving existing company assignment fields", async () => {
    const user = userEvent.setup();
    renderEditForm();
    await user.click(screen.getByRole("button", { name: "Start session" }));

    const designation = await screen.findByLabelText("Designation");
    await user.clear(designation);
    await user.type(designation, "Senior Analyst");
    await user.click(screen.getByRole("button", { name: "Save employee" }));

    await waitFor(() => {
      expect(updateEmployee).toHaveBeenCalledWith(employee.id, {
        employeeCode: employee.employeeCode,
        firstName: employee.firstName,
        lastName: employee.lastName,
        email: employee.email,
        phone: null,
        departmentId: null,
        managerId: null,
        designation: "Senior Analyst",
        joiningDate: employee.joiningDate,
      });
    });
  });

  it("lets HR create a login only for the active employee record", async () => {
    const user = userEvent.setup();
    renderEmployeeDetail(UserRole.HR);
    await user.click(screen.getByRole("button", { name: "Start session" }));

    expect(await screen.findByText("Morgan Reed")).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: "Create employee login" }),
    );
    await user.click(screen.getByRole("button", { name: "Create login" }));

    await waitFor(() => {
      expect(vi.mocked(createEmployeeAccount).mock.calls[0]?.[0]).toBe(
        employee.id,
      );
    });
    expect(
      await screen.findByText(/Login account morgan@example.test was created/),
    ).toBeVisible();
  });
});
