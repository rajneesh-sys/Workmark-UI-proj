import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import type { ReactNode } from "react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../../components/ui/Toast";
import type {
  AttendanceSummary,
  AttendanceView,
  CompanyView,
  EmployeeView,
  PageResponse,
} from "../../types/api";
import { UserRole } from "../../types/auth";
import { queryKeys } from "../../services/query/query-keys";
import { AuthProvider, useAuth } from "../auth/AuthProvider";
import * as companiesApi from "../companies/companies-api";
import * as employeesApi from "../employees/employees-api";
import * as attendanceApi from "./attendance-api";
import { useCheckIn } from "./attendance-query";
import { AttendancePage } from "./pages/AttendancePage";

vi.mock("./attendance-api", () => ({
  checkIn: vi.fn(),
  checkOut: vi.fn(),
  correctAttendance: vi.fn(),
  getOpenAttendance: vi.fn(),
  getMonthlyAttendanceSummary: vi.fn(),
  listAttendanceCorrections: vi.fn(),
  listDailyAttendance: vi.fn(),
  listEmployeeAttendance: vi.fn(),
  listMyAttendance: vi.fn(),
}));

vi.mock("../companies/companies-api", () => ({
  getMyCompany: vi.fn(),
}));

vi.mock("../employees/employees-api", () => ({
  listEmployees: vi.fn(),
}));

const employeeId = "11111111-1111-4111-8111-111111111111";
const companyId = "22222222-2222-4222-8222-222222222222";
const actorId = "33333333-3333-4333-8333-333333333333";
const timestamp = "2026-03-10T08:00:00Z";
const employee: EmployeeView = {
  id: employeeId,
  companyId,
  employeeCode: "WM-001",
  firstName: "Morgan",
  lastName: "Reed",
  email: "morgan@example.test",
  phone: null,
  departmentId: null,
  managerId: actorId,
  designation: "Analyst",
  joiningDate: "2025-02-01",
  status: "ACTIVE",
};
const company: CompanyView = {
  id: companyId,
  companyName: "WorkMark Test",
  email: "company@example.test",
  phone: null,
  address: null,
  timeZoneId: "UTC",
  status: "ACTIVE",
  createdAt: timestamp,
  updatedAt: timestamp,
};
const attendance: AttendanceView = {
  id: "attendance-1",
  companyId,
  employeeId,
  attendanceDate: "2026-03-10",
  checkInTime: timestamp,
  checkOutTime: "2026-03-10T17:00:00Z",
  totalWorkingMinutes: 540,
  status: "PRESENT",
};
const summary: AttendanceSummary = {
  employeeId,
  year: 2026,
  month: 3,
  inProgressDays: 0,
  presentDays: 1,
  absentDays: 0,
  halfDays: 0,
  lateDays: 0,
  onLeaveDays: 0,
  totalWorkingMinutes: 540,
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
    ...emptyPage<T>(),
    content: [item],
    totalElements: 1,
    totalPages: 1,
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
            companyId,
            employeeId,
            email: "user@example.test",
            role,
          },
        });
        navigate("/attendance");
      }}
    >
      Enter {role} attendance
    </button>
  );
}

function renderAttendancePage(role: UserRole) {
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
              <Route path="/attendance" element={<AttendancePage />} />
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
  vi.mocked(companiesApi.getMyCompany).mockResolvedValue(company);
  vi.mocked(employeesApi.listEmployees).mockResolvedValue(pageOf(employee));
  vi.mocked(attendanceApi.listMyAttendance).mockResolvedValue(emptyPage());
  vi.mocked(attendanceApi.listDailyAttendance).mockResolvedValue(
    pageOf(attendance),
  );
  vi.mocked(attendanceApi.listEmployeeAttendance).mockResolvedValue(
    pageOf(attendance),
  );
  vi.mocked(attendanceApi.getMonthlyAttendanceSummary).mockResolvedValue(
    summary,
  );
  vi.mocked(attendanceApi.listAttendanceCorrections).mockResolvedValue(
    emptyPage(),
  );
  vi.mocked(attendanceApi.checkIn).mockResolvedValue(attendance);
  vi.mocked(attendanceApi.getOpenAttendance).mockResolvedValue(null);
});

describe("role-aware attendance pages", () => {
  it("uses the authenticated employee's self endpoint without an employee ID", async () => {
    const user = userEvent.setup();
    renderAttendancePage(UserRole.Employee);

    await user.click(
      screen.getByRole("button", { name: "Enter EMPLOYEE attendance" }),
    );
    expect(
      await screen.findByRole("heading", { name: "My attendance" }),
    ).toBeVisible();
    await waitFor(() =>
      expect(attendanceApi.listMyAttendance).toHaveBeenCalled(),
    );
    const request = vi.mocked(attendanceApi.listMyAttendance).mock
      .calls[0]?.[0];
    expect(request).toBeDefined();
    expect(request).not.toHaveProperty("employeeId");
  });

  it("offers checkout for a legacy open PRESENT record", async () => {
    const legacy = {
      ...attendance,
      checkOutTime: null,
      totalWorkingMinutes: null,
    };
    vi.mocked(attendanceApi.getOpenAttendance).mockResolvedValue(legacy);
    vi.mocked(attendanceApi.checkOut).mockResolvedValue({
      ...legacy,
      checkOutTime: "2026-03-10T10:00:00Z",
      totalWorkingMinutes: 120,
      status: "ABSENT",
    });
    const user = userEvent.setup();
    renderAttendancePage(UserRole.Employee);
    await user.click(
      screen.getByRole("button", { name: "Enter EMPLOYEE attendance" }),
    );
    await user.click(await screen.findByRole("button", { name: "Check out" }));
    await user.click(screen.getByRole("button", { name: "Confirm check-out" }));
    await waitFor(() =>
      expect(attendanceApi.checkOut).toHaveBeenCalledWith(undefined),
    );
  });

  it("withholds attendance actions when the open-session request fails", async () => {
    vi.mocked(attendanceApi.getOpenAttendance).mockRejectedValue(
      new Error("Open session unavailable"),
    );
    const user = userEvent.setup();
    renderAttendancePage(UserRole.Employee);
    await user.click(
      screen.getByRole("button", { name: "Enter EMPLOYEE attendance" }),
    );
    expect(
      await screen.findByText("Unable to confirm attendance state"),
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Check in" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Check out" }),
    ).not.toBeInTheDocument();
  });

  it("keeps correction controls hidden from managers", async () => {
    const user = userEvent.setup();
    renderAttendancePage(UserRole.Manager);

    await user.click(
      screen.getByRole("button", { name: "Enter MANAGER attendance" }),
    );
    await user.click(
      await screen.findByRole("button", { name: "View details" }),
    );

    expect(
      await screen.findByRole("heading", { name: "Attendance details" }),
    ).toBeVisible();
    expect(screen.queryByText("Correction history")).not.toBeInTheDocument();
    expect(screen.queryByText("Correct attendance")).not.toBeInTheDocument();
  });

  it("offers correction history and correction forms to HR", async () => {
    const user = userEvent.setup();
    renderAttendancePage(UserRole.HR);

    await user.click(
      screen.getByRole("button", { name: "Enter HR attendance" }),
    );
    await user.click(
      await screen.findByRole("button", { name: "View details" }),
    );

    expect(await screen.findByText("Correction history")).toBeVisible();
    expect(screen.getByText("Correct attendance")).toBeVisible();
    expect(attendanceApi.listAttendanceCorrections).toHaveBeenCalledWith(
      attendance.id,
      expect.objectContaining({ page: 0, size: 20 }),
      expect.anything(),
    );
  });

  it("only offers correction statuses eligible for the entered times", async () => {
    const user = userEvent.setup();
    renderAttendancePage(UserRole.HR);
    await user.click(
      screen.getByRole("button", { name: "Enter HR attendance" }),
    );
    await user.click(
      await screen.findByRole("button", { name: "View details" }),
    );
    const status = await screen.findByLabelText("Status");
    const checkout = screen.getByLabelText("Check-out time (optional)");
    expect(status.querySelector('option[value="PRESENT"]')).not.toBeNull();
    fireEvent.change(checkout, { target: { value: "2026-03-10T11:00:00" } });
    await waitFor(() =>
      expect(status.querySelector('option[value="PRESENT"]')).toBeNull(),
    );
    expect(status.querySelector('option[value="HALF_DAY"]')).not.toBeNull();
    fireEvent.change(checkout, { target: { value: "2026-03-10T11:00:01" } });
    await waitFor(() =>
      expect(status.querySelector('option[value="PRESENT"]')).not.toBeNull(),
    );
    fireEvent.change(checkout, { target: { value: "" } });
    await waitFor(() =>
      expect(
        status.querySelector('option[value="IN_PROGRESS"]'),
      ).not.toBeNull(),
    );
    expect(status.querySelector('option[value="ABSENT"]')).toBeNull();
  });

  it("preserves unchanged fractional timestamps in a correction", async () => {
    const preciseRecord = {
      ...attendance,
      checkInTime: "2026-03-10T08:00:00.123456Z",
      checkOutTime: "2026-03-10T11:00:00.123457Z",
      totalWorkingMinutes: 180,
    };
    vi.mocked(attendanceApi.listDailyAttendance).mockResolvedValue(
      pageOf(preciseRecord),
    );
    vi.mocked(attendanceApi.correctAttendance).mockResolvedValue(preciseRecord);
    const user = userEvent.setup();
    renderAttendancePage(UserRole.HR);
    await user.click(
      screen.getByRole("button", { name: "Enter HR attendance" }),
    );
    await user.click(
      await screen.findByRole("button", { name: "View details" }),
    );
    await user.type(screen.getByLabelText("Correction reason"), "Review");
    await user.click(screen.getByRole("button", { name: "Review correction" }));
    await user.click(screen.getByRole("button", { name: "Save correction" }));
    await waitFor(() =>
      expect(attendanceApi.correctAttendance).toHaveBeenCalledWith(
        preciseRecord.id,
        expect.objectContaining({
          checkInTime: preciseRecord.checkInTime,
          checkOutTime: preciseRecord.checkOutTime,
          status: "PRESENT",
        }),
      ),
    );
  });

  it("invalidates attendance data after check-in succeeds", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries");
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useCheckIn(), { wrapper });

    await act(async () => {
      await result.current.mutateAsync(undefined);
    });

    expect(invalidateQueries).toHaveBeenCalledWith({
      queryKey: queryKeys.attendance.all,
    });
    queryClient.clear();
  });

  it("does not retry a failed attendance mutation", async () => {
    vi.mocked(attendanceApi.checkIn).mockRejectedValueOnce(
      new Error("temporary failure"),
    );
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useCheckIn(), { wrapper });

    await act(async () => {
      await expect(result.current.mutateAsync(undefined)).rejects.toThrow(
        "temporary failure",
      );
    });

    expect(attendanceApi.checkIn).toHaveBeenCalledTimes(1);
    queryClient.clear();
  });
});
