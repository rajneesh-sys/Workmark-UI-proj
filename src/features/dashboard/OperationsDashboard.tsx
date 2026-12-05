import { useQuery } from "@tanstack/react-query";
import { Building2, CalendarDays, UserPlus, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { DataTable, type DataTableColumn } from "../../components/ui/DataTable";
import { EmptyState } from "../../components/ui/EmptyState";
import { queryKeys } from "../../services/query/query-keys";
import { UserRole } from "../../types/auth";
import type { DepartmentView, EmployeeView, LeaveView } from "../../types/api";
import { listDepartments } from "../departments/departments-api";
import { listEmployees } from "../employees/employees-api";
import { getMyCompany } from "../companies/companies-api";
import { listDailyAttendance } from "../attendance/attendance-api";
import { getAttendanceColumns } from "../attendance/components/attendance-columns";
import { isValidTimeZone } from "../attendance/attendance-utils";
import { listPendingLeaves } from "./dashboard-api";
import { DashboardError, DashboardLoading } from "./DashboardQueryState";
import { DashboardPage } from "./DashboardPage";
import { DashboardStat } from "./DashboardStat";
import { QuickAction } from "./QuickAction";
import { formatDate, getCompanyDate } from "./dashboard-utils";

const employeeColumns: readonly DataTableColumn<EmployeeView>[] = [
  {
    key: "name",
    header: "Employee",
    render: (employee) => (
      <Link to={`/team/${encodeURIComponent(employee.id)}`}>
        {employee.firstName} {employee.lastName}
      </Link>
    ),
  },
  {
    key: "code",
    header: "Employee code",
    render: (employee) => employee.employeeCode,
  },
  { key: "email", header: "Email", render: (employee) => employee.email },
  {
    key: "status",
    header: "Status",
    render: (employee) => (
      <Badge tone={employee.status === "ACTIVE" ? "green" : "neutral"}>
        {employee.status}
      </Badge>
    ),
  },
];

const departmentColumns: readonly DataTableColumn<DepartmentView>[] = [
  {
    key: "name",
    header: "Department",
    render: (department) => department.departmentName,
  },
  {
    key: "status",
    header: "Status",
    render: (department) => (
      <Badge tone={department.status === "ACTIVE" ? "green" : "neutral"}>
        {department.status}
      </Badge>
    ),
  },
];

const leaveColumns: readonly DataTableColumn<LeaveView>[] = [
  { key: "employee", header: "Employee", render: () => "Company employee" },
  {
    key: "type",
    header: "Leave type",
    render: (leave) => leave.leaveType.replaceAll("_", " "),
  },
  {
    key: "dates",
    header: "Dates",
    render: (leave) =>
      `${formatDate(leave.startDate)} – ${formatDate(leave.endDate)}`,
  },
  { key: "days", header: "Days", render: (leave) => leave.numberOfDays },
];

interface OperationsDashboardProps {
  role: typeof UserRole.CompanyAdmin | typeof UserRole.HR;
}

export function OperationsDashboard({ role }: OperationsDashboardProps) {
  const isCompanyAdmin = role === UserRole.CompanyAdmin;
  const companyQuery = useQuery({
    queryKey: queryKeys.company.current,
    queryFn: ({ signal }) => getMyCompany(signal),
    staleTime: 5 * 60_000,
  });
  const timeZoneId = companyQuery.data?.timeZoneId;
  const validTimeZoneId =
    timeZoneId && isValidTimeZone(timeZoneId) ? timeZoneId : null;
  const today = validTimeZoneId ? getCompanyDate(validTimeZoneId) : null;
  const employeeParams = {
    page: 0,
    size: 5,
    sort: "lastName,asc",
  };
  const departmentParams = {
    page: 0,
    size: 5,
    sort: "departmentName,asc",
  };
  const employeesQuery = useQuery({
    queryKey: queryKeys.employees.list(employeeParams),
    queryFn: ({ signal }) => listEmployees(employeeParams, signal),
  });
  const departmentsQuery = useQuery({
    queryKey: queryKeys.departments.list(departmentParams),
    queryFn: ({ signal }) => listDepartments(departmentParams, signal),
  });
  const pendingLeavesQuery = useQuery({
    queryKey: queryKeys.leave.list({
      page: 0,
      size: 5,
      scope: "pending",
    }),
    queryFn: ({ signal }) => listPendingLeaves({ page: 0, size: 5 }, signal),
  });
  const attendanceQuery = useQuery({
    queryKey: queryKeys.attendance.list({
      page: 0,
      size: 5,
      date: today ?? undefined,
      scope: "daily",
    }),
    queryFn: ({ signal }) => {
      if (!today) throw new Error("Company timezone is not available.");
      return listDailyAttendance({ page: 0, size: 5, date: today }, signal);
    },
    enabled: today !== null,
  });

  return (
    <DashboardPage
      eyebrow={isCompanyAdmin ? "Company administration" : "HR workspace"}
      title={isCompanyAdmin ? "Company overview" : "People operations"}
      description={
        companyQuery.data
          ? `${companyQuery.data.companyName} · ${isCompanyAdmin ? "Company-scoped operations" : "HR operational overview"}`
          : isCompanyAdmin
            ? "Company-scoped operational information"
            : "HR operational overview"
      }
      actions={
        isCompanyAdmin ? (
          <Link className="button button--secondary" to="/company/profile">
            Company profile
          </Link>
        ) : undefined
      }
    >
      <section
        className="dashboard-grid dashboard-grid--stats"
        aria-label="Company operations summary"
      >
        <DashboardStat
          label="Employees"
          value={
            employeesQuery.isSuccess
              ? employeesQuery.data.totalElements
              : employeesQuery.isPending
                ? "…"
                : "—"
          }
          description="Company-scoped employee records"
          icon={UsersRound}
        />
        <DashboardStat
          label="Departments"
          value={
            departmentsQuery.isSuccess
              ? departmentsQuery.data.totalElements
              : departmentsQuery.isPending
                ? "…"
                : "—"
          }
          description="Company-scoped departments"
          icon={Building2}
        />
        <DashboardStat
          label="Pending leave"
          value={
            pendingLeavesQuery.isSuccess
              ? pendingLeavesQuery.data.totalElements
              : pendingLeavesQuery.isPending
                ? "…"
                : "—"
          }
          description="Requests returned by the backend"
          icon={CalendarDays}
        />
      </section>

      <Card>
        <CardHeader>
          <CardTitle>People operations</CardTitle>
          <CardDescription>
            Available actions are constrained by your backend role.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="quick-action-list">
            <QuickAction
              to="/team"
              label="Employee directory"
              description="View company-scoped employee records"
              icon={UsersRound}
            />
            <QuickAction
              to="/team/new"
              label="Add employee"
              description="Create an employee record"
              icon={UserPlus}
            />
            <QuickAction
              to="/departments"
              label="Departments"
              description="View and maintain company departments"
              icon={Building2}
            />
            {isCompanyAdmin ? (
              <QuickAction
                to="/company/profile"
                label="Company profile"
                description="View and update company information"
                icon={Building2}
              />
            ) : null}
          </div>
        </CardContent>
      </Card>

      <div className="dashboard-grid dashboard-grid--two">
        <Card>
          <CardHeader>
            <CardTitle>Employees</CardTitle>
            <CardDescription>
              First page of company-scoped employee records.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {employeesQuery.isPending ? (
              <DashboardLoading label="Loading employees" />
            ) : employeesQuery.isError ? (
              <DashboardError
                error={employeesQuery.error}
                onRetry={() => void employeesQuery.refetch()}
              />
            ) : employeesQuery.data.content.length === 0 ? (
              <EmptyState
                title="No employees found"
                description="Employee records will appear here when available."
              />
            ) : (
              <DataTable
                caption="Company employees"
                columns={employeeColumns}
                rows={employeesQuery.data.content}
                getRowKey={(employee) => employee.id}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Departments</CardTitle>
            <CardDescription>
              First page of company-scoped departments.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {departmentsQuery.isPending ? (
              <DashboardLoading label="Loading departments" />
            ) : departmentsQuery.isError ? (
              <DashboardError
                error={departmentsQuery.error}
                onRetry={() => void departmentsQuery.refetch()}
              />
            ) : departmentsQuery.data.content.length === 0 ? (
              <EmptyState
                title="No departments found"
                description="Departments will appear here when available."
              />
            ) : (
              <DataTable
                caption="Company departments"
                columns={departmentColumns}
                rows={departmentsQuery.data.content}
                getRowKey={(department) => department.id}
              />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="dashboard-grid dashboard-grid--two">
        <Card>
          <CardHeader>
            <CardTitle>Pending leave requests</CardTitle>
            <CardDescription>
              Read-only summary. Leave workflow actions are outside this phase.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {pendingLeavesQuery.isPending ? (
              <DashboardLoading label="Loading pending leave requests" />
            ) : pendingLeavesQuery.isError ? (
              <DashboardError
                error={pendingLeavesQuery.error}
                onRetry={() => void pendingLeavesQuery.refetch()}
              />
            ) : pendingLeavesQuery.data.content.length === 0 ? (
              <EmptyState
                title="No pending leave requests"
                description="There are no pending requests in the available company data."
              />
            ) : (
              <DataTable
                caption="Pending company leave requests"
                columns={leaveColumns}
                rows={pendingLeavesQuery.data.content}
                getRowKey={(leave) => leave.id}
              />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Attendance today</CardTitle>
            <CardDescription>
              Daily records for {today ? formatDate(today) : "the company date"}
              .
            </CardDescription>
          </CardHeader>
          <CardContent>
            {companyQuery.isError ? (
              <DashboardError
                error={companyQuery.error}
                onRetry={() => void companyQuery.refetch()}
              />
            ) : companyQuery.isPending ? (
              <DashboardLoading label="Loading daily attendance" />
            ) : !today ? (
              <EmptyState
                title="Attendance timezone unavailable"
                description="Attendance dates require a valid company timezone."
              />
            ) : attendanceQuery.isPending ? (
              <DashboardLoading label="Loading daily attendance" />
            ) : attendanceQuery.isError ? (
              <DashboardError
                error={attendanceQuery.error}
                onRetry={() => void attendanceQuery.refetch()}
              />
            ) : attendanceQuery.data.content.length === 0 ? (
              <EmptyState
                title="No attendance records for today"
                description="There are no records for the current company date."
              />
            ) : (
              <DataTable
                caption="Company attendance today"
                columns={getAttendanceColumns(validTimeZoneId ?? "UTC")}
                rows={attendanceQuery.data.content}
                getRowKey={(record) => record.id}
              />
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardPage>
  );
}
