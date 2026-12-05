import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../components/ui/Toast";
import { UserRole } from "../../types/auth";
import type {
  EmployeeView,
  LeaveBalanceView,
  LeavePolicyView,
  LeaveView,
  PageResponse,
} from "../../types/api";
import { AuthProvider, useAuth } from "../auth/AuthProvider";
import * as employeesApi from "../employees/employees-api";
import * as companiesApi from "../companies/companies-api";
import * as leavesApi from "./leaves-api";
import { LeavesPage } from "./pages/LeavesPage";

vi.mock("./leaves-api", () => ({
  addLeaveBalanceTransaction: vi.fn(),
  applyForLeave: vi.fn(),
  cancelLeave: vi.fn(),
  getLeaveHistory: vi.fn(),
  listEmployeeLeaveBalances: vi.fn(),
  listEmployeeLeaveLedger: vi.fn(),
  listEmployeeLeaves: vi.fn(),
  listLeavePolicies: vi.fn(),
  listMyLeaveBalances: vi.fn(),
  listMyLeaves: vi.fn(),
  listPendingLeaves: vi.fn(),
  reviewLeave: vi.fn(),
  updateLeavePolicy: vi.fn(),
}));

vi.mock("../employees/employees-api", () => ({
  getEmployee: vi.fn(),
  listEmployees: vi.fn(),
}));

vi.mock("../companies/companies-api", () => ({
  getMyCompany: vi.fn(),
}));

const employeeId = "11111111-1111-4111-8111-111111111111";
const leaveId = "22222222-2222-4222-8222-222222222222";
const companyId = "33333333-3333-4333-8333-333333333333";
const actorId = "44444444-4444-4444-8444-444444444444";
const timestamp = "2026-01-01T00:00:00Z";
const leave: LeaveView = {
  id: leaveId,
  companyId,
  employeeId,
  leaveType: "CASUAL",
  startDate: "2027-01-10",
  endDate: "2027-01-11",
  numberOfDays: 2,
  reason: "Personal",
  status: "PENDING",
  approvedBy: null,
  createdAt: timestamp,
};
const employee: EmployeeView = {
  id: employeeId,
  companyId,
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
const balance: LeaveBalanceView = {
  employeeId,
  leaveType: "CASUAL",
  balanceDays: 8,
  annualAllocationDays: 12,
  carryForwardLimitDays: 2,
  carryForwardExpiryMonths: 0,
  allowNegativeBalance: false,
};
const policy: LeavePolicyView = {
  id: actorId,
  companyId,
  leaveType: "CASUAL",
  annualAllocationDays: 12,
  carryForwardLimitDays: 2,
  carryForwardExpiryMonths: 0,
  allowNegativeBalance: false,
  active: true,
};

function emptyPage<T>(): PageResponse<T> {
  return {
    content: [],
    pageNumber: 0,
    pageSize: 20,
    totalElements: 0,
    totalPages: 0,
    first: true,
    last: true,
  };
}

function pageOf<T>(item: T): PageResponse<T> {
  return {
    content: [item],
    pageNumber: 0,
    pageSize: 20,
    totalElements: 1,
    totalPages: 1,
    first: true,
    last: true,
  };
}

function SessionSetup({ role }: { role: UserRole }) {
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
            id: actorId,
            companyId: role === UserRole.SuperAdmin ? null : companyId,
            employeeId: role === UserRole.Employee ? employeeId : actorId,
            email: "user@example.test",
            role,
          },
        });
        navigate("/leave");
      }}
    >
      Enter {role} leave
    </button>
  );
}

function renderLeavePage(role: UserRole) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={["/setup"]}>
            <Routes>
              <Route path="/setup" element={<SessionSetup role={role} />} />
              <Route path="/leave" element={<LeavesPage />} />
              <Route path="/forbidden" element={<p>Forbidden page</p>} />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(leavesApi.listMyLeaves).mockResolvedValue(emptyPage());
  vi.mocked(leavesApi.listMyLeaveBalances).mockResolvedValue([balance]);
  vi.mocked(leavesApi.listPendingLeaves).mockResolvedValue(emptyPage());
  vi.mocked(leavesApi.getLeaveHistory).mockResolvedValue(emptyPage());
  vi.mocked(leavesApi.listEmployeeLeaves).mockResolvedValue(emptyPage());
  vi.mocked(leavesApi.listEmployeeLeaveBalances).mockResolvedValue([balance]);
  vi.mocked(leavesApi.listEmployeeLeaveLedger).mockResolvedValue(emptyPage());
  vi.mocked(leavesApi.listLeavePolicies).mockResolvedValue([]);
  vi.mocked(leavesApi.applyForLeave).mockResolvedValue(leave);
  vi.mocked(leavesApi.reviewLeave).mockResolvedValue({
    ...leave,
    status: "APPROVED",
    approvedBy: actorId,
  });
  vi.mocked(leavesApi.cancelLeave).mockResolvedValue({
    ...leave,
    status: "CANCELLED",
  });
  vi.mocked(leavesApi.updateLeavePolicy).mockResolvedValue(policy);
  vi.mocked(employeesApi.listEmployees).mockResolvedValue(pageOf(employee));
  vi.mocked(employeesApi.getEmployee).mockResolvedValue(employee);
  vi.mocked(companiesApi.getMyCompany).mockResolvedValue({
    id: companyId,
    companyName: "WorkMark Test",
    email: "company@example.test",
    phone: null,
    address: null,
    timeZoneId: "UTC",
    status: "ACTIVE",
    createdAt: timestamp,
    updatedAt: timestamp,
  });
});

describe("role-aware leave pages", () => {
  it("allows an employee to submit a self-service request without an employee ID", async () => {
    const user = userEvent.setup();
    renderLeavePage(UserRole.Employee);

    await user.click(
      screen.getByRole("button", { name: "Enter EMPLOYEE leave" }),
    );
    expect(
      await screen.findByRole("heading", { name: "My leave" }),
    ).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Apply for leave" }));
    await user.selectOptions(screen.getByLabelText("Leave type"), "CASUAL");
    await user.type(screen.getByLabelText("Start date"), "2027-01-10");
    await user.type(screen.getByLabelText("End date"), "2027-01-11");
    await user.type(screen.getByLabelText("Reason"), "Personal");
    await user.click(screen.getByRole("button", { name: "Submit request" }));

    expect(await screen.findByText("Leave request submitted")).toBeVisible();
    expect(leavesApi.applyForLeave).toHaveBeenCalledWith({
      leaveType: "CASUAL",
      startDate: "2027-01-10",
      endDate: "2027-01-11",
      reason: "Personal",
    });
    expect(leavesApi.applyForLeave).not.toHaveBeenCalledWith(
      expect.objectContaining({ employeeId: expect.anything() }),
    );
    await waitFor(() =>
      expect(leavesApi.listMyLeaves).toHaveBeenCalledTimes(2),
    );
  });

  it("does not offer actions for an unknown future status", async () => {
    const user = userEvent.setup();
    vi.mocked(leavesApi.listMyLeaves).mockResolvedValue(
      pageOf({ ...leave, status: "FUTURE_STATUS" }),
    );
    renderLeavePage(UserRole.Employee);

    await user.click(
      screen.getByRole("button", { name: "Enter EMPLOYEE leave" }),
    );
    await user.click(await screen.findByRole("button", { name: "View" }));

    expect(await screen.findAllByText("Unknown status")).not.toHaveLength(0);
    expect(
      screen.queryByRole("button", { name: "Cancel request" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Reject" })).toBeNull();
  });

  it("allows an employee to cancel an approved future request with a comment", async () => {
    const user = userEvent.setup();
    vi.mocked(leavesApi.listMyLeaves).mockResolvedValue(
      pageOf({ ...leave, status: "APPROVED" }),
    );
    renderLeavePage(UserRole.Employee);

    await user.click(
      screen.getByRole("button", { name: "Enter EMPLOYEE leave" }),
    );
    await user.click(await screen.findByRole("button", { name: "View" }));
    await user.click(
      await screen.findByRole("button", { name: "Cancel request" }),
    );
    await user.type(
      screen.getByLabelText("Cancellation comment"),
      "Plans changed",
    );
    await user.click(screen.getByRole("button", { name: "Cancel request" }));

    expect(await screen.findByText("Leave request cancelled")).toBeVisible();
    expect(leavesApi.cancelLeave).toHaveBeenCalledWith(leaveId, {
      comment: "Plans changed",
    });
  });

  it("requires a review comment and submits manager decisions through the API service", async () => {
    const user = userEvent.setup();
    vi.mocked(leavesApi.listPendingLeaves).mockResolvedValue(pageOf(leave));
    renderLeavePage(UserRole.Manager);

    await user.click(
      screen.getByRole("button", { name: "Enter MANAGER leave" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Leave management" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("tab", { name: "Leave policies" }),
    ).not.toBeInTheDocument();
    await user.click(await screen.findByRole("button", { name: "View" }));
    await user.click(await screen.findByRole("button", { name: "Approve" }));
    await user.click(screen.getByRole("button", { name: "Approve request" }));

    expect(await screen.findByText("Enter a comment.")).toBeVisible();
    expect(leavesApi.reviewLeave).not.toHaveBeenCalled();

    await user.type(
      screen.getByLabelText("Approval comment"),
      "Approved for coverage",
    );
    await user.click(screen.getByRole("button", { name: "Approve request" }));

    expect(await screen.findByText("Leave request approved")).toBeVisible();
    expect(leavesApi.reviewLeave).toHaveBeenCalledWith(leaveId, "approve", {
      comment: "Approved for coverage",
    });
  });

  it("allows rejection but not approval when the requested employee is inactive", async () => {
    const user = userEvent.setup();
    vi.mocked(leavesApi.listPendingLeaves).mockResolvedValue(pageOf(leave));
    vi.mocked(employeesApi.getEmployee).mockResolvedValue({
      ...employee,
      status: "INACTIVE",
    });
    renderLeavePage(UserRole.Manager);

    await user.click(
      screen.getByRole("button", { name: "Enter MANAGER leave" }),
    );
    await user.click(await screen.findByRole("button", { name: "View" }));

    expect(
      await screen.findByText(
        "Inactive employees' requests cannot be approved.",
      ),
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Approve" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Reject" }));
    expect(await screen.findByLabelText("Rejection comment")).toBeVisible();
  });

  it.each([UserRole.HR, UserRole.CompanyAdmin])(
    "%s receives policy and balance administration tabs",
    async (role) => {
      const user = userEvent.setup();
      renderLeavePage(role);

      await user.click(
        screen.getByRole("button", { name: `Enter ${role} leave` }),
      );
      await screen.findByRole("heading", { name: "Leave management" });
      expect(screen.getByRole("tab", { name: "Leave policies" })).toBeVisible();
      expect(screen.getByRole("tab", { name: "Balances" })).toBeVisible();
    },
  );

  it("lets HR create a policy with only the backend-supported expiry value", async () => {
    const user = userEvent.setup();
    renderLeavePage(UserRole.HR);

    await user.click(screen.getByRole("button", { name: "Enter HR leave" }));
    await user.click(
      await screen.findByRole("tab", { name: "Leave policies" }),
    );
    await user.click(screen.getAllByRole("button", { name: "Configure" })[0]!);
    await user.type(screen.getByLabelText("Annual allocation (days)"), "12");
    await user.type(screen.getByLabelText("Carry-forward limit (days)"), "2");
    await user.selectOptions(
      screen.getByLabelText("Allow negative balance"),
      "false",
    );
    await user.selectOptions(screen.getByLabelText("Policy status"), "true");
    await user.click(screen.getByRole("button", { name: "Save policy" }));

    expect(await screen.findByText("CASUAL policy saved")).toBeVisible();
    expect(leavesApi.updateLeavePolicy).toHaveBeenCalledWith("CASUAL", {
      annualAllocationDays: 12,
      carryForwardLimitDays: 2,
      carryForwardExpiryMonths: 0,
      allowNegativeBalance: false,
      active: true,
    });
  });

  it("lets HR record a balance transaction for a selected active employee", async () => {
    const user = userEvent.setup();
    vi.mocked(leavesApi.addLeaveBalanceTransaction).mockResolvedValue({
      id: actorId,
      employeeId,
      leaveType: "CASUAL",
      transactionType: "ALLOCATION",
      deltaDays: 2,
      leaveRequestId: null,
      actorId,
      reason: "Additional allocation",
      effectiveAt: timestamp,
      expiresAt: null,
    });
    renderLeavePage(UserRole.HR);

    await user.click(screen.getByRole("button", { name: "Enter HR leave" }));
    await user.click(await screen.findByRole("tab", { name: "Balances" }));
    await user.selectOptions(
      await screen.findByLabelText("Employee"),
      employeeId,
    );
    await user.selectOptions(
      await screen.findByLabelText("Leave type"),
      "CASUAL",
    );
    await user.selectOptions(
      screen.getByLabelText("Transaction"),
      "ALLOCATION",
    );
    await user.type(screen.getByLabelText("Amount (days)"), "2");
    await user.type(screen.getByLabelText("Reason"), "Additional allocation");
    await user.click(
      screen.getByRole("button", { name: "Record transaction" }),
    );

    expect(
      await screen.findByText("Leave balance transaction recorded"),
    ).toBeVisible();
    expect(leavesApi.addLeaveBalanceTransaction).toHaveBeenCalledWith({
      employeeId,
      leaveType: "CASUAL",
      transactionType: "ALLOCATION",
      deltaDays: 2,
      reason: "Additional allocation",
    });
  });

  it("blocks Super Admin from tenant leave routes", async () => {
    const user = userEvent.setup();
    renderLeavePage(UserRole.SuperAdmin);

    await user.click(
      screen.getByRole("button", { name: "Enter SUPER_ADMIN leave" }),
    );

    expect(await screen.findByText("Forbidden page")).toBeVisible();
    expect(leavesApi.listPendingLeaves).not.toHaveBeenCalled();
  });
});
