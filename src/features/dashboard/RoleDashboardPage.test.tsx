import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { queryClient } from "../../services/query/query-client";
import type {
  AttendanceView,
  CompanyView,
  DepartmentView,
  EmployeeView,
  LeaveBalanceView,
  LeaveView,
  PageResponse,
} from "../../types/api";
import { UserRole, type UserRole as Role } from "../../types/auth";
import { AuthProvider, useAuth } from "../auth/AuthProvider";
import { getMyCompany } from "../companies/companies-api";
import { listDepartments } from "../departments/departments-api";
import { getMyEmployee, listEmployees } from "../employees/employees-api";
import {
  listMyLeaveBalances,
  listMyLeaves,
  listPendingLeaves,
} from "./dashboard-api";
import {
  listDailyAttendance,
  listMyAttendance,
} from "../attendance/attendance-api";
import { RoleDashboardPage } from "./RoleDashboardPage";

vi.mock("../companies/companies-api", () => ({
  getMyCompany: vi.fn(),
}));
vi.mock("../departments/departments-api", () => ({
  listDepartments: vi.fn(),
}));
vi.mock("../employees/employees-api", () => ({
  getMyEmployee: vi.fn(),
  listEmployees: vi.fn(),
}));
vi.mock("./dashboard-api", () => ({
  listMyLeaveBalances: vi.fn(),
  listMyLeaves: vi.fn(),
  listPendingLeaves: vi.fn(),
}));
vi.mock("../attendance/attendance-api", () => ({
  listDailyAttendance: vi.fn(),
  listMyAttendance: vi.fn(),
}));

const company: CompanyView = {
  id: "company-id",
  companyName: "Northwind Studio",
  email: "hello@northwind.test",
  phone: null,
  address: null,
  timeZoneId: "UTC",
  status: "ACTIVE",
  createdAt: "2025-01-01T00:00:00Z",
  updatedAt: "2025-01-01T00:00:00Z",
};

const employee: EmployeeView = {
  id: "employee-id",
  companyId: "company-id",
  employeeCode: "WM-104",
  firstName: "Avery",
  lastName: "Lane",
  email: "avery@example.test",
  phone: null,
  departmentId: null,
  managerId: null,
  designation: "Designer",
  joiningDate: "2024-06-01",
  status: "ACTIVE",
};

const emptyPage = <T,>(): PageResponse<T> => ({
  content: [],
  pageNumber: 0,
  pageSize: 5,
  totalElements: 0,
  totalPages: 0,
  first: true,
  last: true,
});

function SessionDashboard({ role }: { role: Role }) {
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
              id: "user-id",
              companyId: role === UserRole.SuperAdmin ? null : "company-id",
              employeeId: role === UserRole.Employee ? employee.id : null,
              email: "user@example.test",
              role,
            },
          })
        }
      >
        Start role session
      </button>
    );
  }
  return <RoleDashboardPage />;
}

function renderDashboard(role: Role) {
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter>
          <SessionDashboard role={role} />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  queryClient.clear();
  vi.clearAllMocks();
  vi.mocked(getMyCompany).mockResolvedValue(company);
  vi.mocked(getMyEmployee).mockResolvedValue(employee);
  vi.mocked(listEmployees).mockResolvedValue(emptyPage<EmployeeView>());
  vi.mocked(listDepartments).mockResolvedValue(emptyPage<DepartmentView>());
  vi.mocked(listMyLeaves).mockResolvedValue(emptyPage<LeaveView>());
  vi.mocked(listPendingLeaves).mockResolvedValue(emptyPage<LeaveView>());
  vi.mocked(listMyLeaveBalances).mockResolvedValue([
    {
      employeeId: employee.id,
      leaveType: "CASUAL",
      balanceDays: 4,
      annualAllocationDays: 10,
      carryForwardLimitDays: 0,
      carryForwardExpiryMonths: 0,
      allowNegativeBalance: false,
    } satisfies LeaveBalanceView,
  ]);
  vi.mocked(listMyAttendance).mockResolvedValue(emptyPage<AttendanceView>());
  vi.mocked(listDailyAttendance).mockResolvedValue(emptyPage<AttendanceView>());
});

describe("role-specific dashboards", () => {
  it("renders the Super Admin workspace without invented platform metrics", async () => {
    const user = userEvent.setup();
    renderDashboard(UserRole.SuperAdmin);
    await user.click(
      screen.getByRole("button", { name: "Start role session" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Platform administration" }),
    ).toBeVisible();
    expect(
      screen.getByText("Platform analytics are unavailable"),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: /manage companies/i }),
    ).toHaveAttribute("href", "/platform/companies");
    expect(
      screen.getByRole("link", { name: /onboard a company/i }),
    ).toHaveAttribute("href", "/platform/companies/onboarding");
  });

  it("renders the employee's own profile and self-scoped leave data", async () => {
    const user = userEvent.setup();
    renderDashboard(UserRole.Employee);
    await user.click(
      screen.getByRole("button", { name: "Start role session" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Welcome, Avery Lane" }),
    ).toBeVisible();
    expect(await screen.findByText("WM-104")).toBeVisible();
    await waitFor(() => {
      expect(getMyEmployee).toHaveBeenCalledTimes(1);
      expect(listMyLeaveBalances).toHaveBeenCalledTimes(1);
      expect(listMyLeaves).toHaveBeenCalledWith(
        { page: 0, size: 5 },
        expect.any(AbortSignal),
      );
    });
  });

  it("uses the manager-scoped employee endpoint without caller-supplied tenant or employee IDs", async () => {
    const user = userEvent.setup();
    renderDashboard(UserRole.Manager);
    await user.click(
      screen.getByRole("button", { name: "Start role session" }),
    );

    expect(
      await screen.findByRole("heading", { level: 1, name: "Team overview" }),
    ).toBeVisible();
    await waitFor(() => {
      expect(listEmployees).toHaveBeenCalledWith(
        { page: 0, size: 5, sort: "lastName,asc" },
        expect.any(AbortSignal),
      );
    });
  });

  it("keeps the HR workspace distinct from Company Admin profile management", async () => {
    const user = userEvent.setup();
    renderDashboard(UserRole.HR);
    await user.click(
      screen.getByRole("button", { name: "Start role session" }),
    );

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "People operations",
      }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: /add employee/i })).toBeVisible();
    expect(screen.queryByRole("link", { name: "Company profile" })).toBeNull();
  });

  it("renders the Company Admin company-scoped workspace and profile link", async () => {
    const user = userEvent.setup();
    renderDashboard(UserRole.CompanyAdmin);
    await user.click(
      screen.getByRole("button", { name: "Start role session" }),
    );

    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Company overview",
      }),
    ).toBeVisible();
    expect(
      screen.getAllByRole("link", { name: /company profile/i })[0],
    ).toHaveAttribute("href", "/company/profile");
  });

  it.each([UserRole.Employee, UserRole.Manager, UserRole.HR] as const)(
    "shows an unavailable attendance state for an invalid timezone in %s",
    async (role) => {
      const user = userEvent.setup();
      vi.mocked(getMyCompany).mockResolvedValue({
        ...company,
        timeZoneId: "Not/A_Timezone",
      });
      renderDashboard(role);
      await user.click(
        screen.getByRole("button", { name: "Start role session" }),
      );

      expect(
        await screen.findByText("Attendance timezone unavailable"),
      ).toBeVisible();
    },
  );
});
