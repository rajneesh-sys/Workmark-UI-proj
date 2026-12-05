import { useQuery } from "@tanstack/react-query";
import { CalendarClock, CalendarDays, UsersRound } from "lucide-react";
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
import type { EmployeeView, LeaveView } from "../../types/api";
import { listEmployees } from "../employees/employees-api";
import { getMyCompany } from "../companies/companies-api";
import { listDailyAttendance } from "../attendance/attendance-api";
import { getAttendanceColumns } from "../attendance/components/attendance-columns";
import { isValidTimeZone } from "../attendance/attendance-utils";
import { listPendingLeaves } from "./dashboard-api";
import { DashboardError, DashboardLoading } from "./DashboardQueryState";
import { DashboardPage } from "./DashboardPage";
import { DashboardStat } from "./DashboardStat";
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
  { key: "email", header: "Email", render: (employee) => employee.email },
  {
    key: "designation",
    header: "Designation",
    render: (employee) => employee.designation ?? "—",
  },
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

const leaveColumns: readonly DataTableColumn<LeaveView>[] = [
  {
    key: "employee",
    header: "Team member",
    render: () => "Authorized team member",
  },
  {
    key: "type",
    header: "Leave type",
    render: (leave) => leave.leaveType.replaceAll("_", " "),
  },
  {
    key: "dates",
    header: "Requested dates",
    render: (leave) =>
      `${formatDate(leave.startDate)} – ${formatDate(leave.endDate)}`,
  },
  {
    key: "days",
    header: "Days",
    render: (leave) => leave.numberOfDays,
  },
  {
    key: "status",
    header: "Status",
    render: (leave) => <Badge tone="amber">{leave.status}</Badge>,
  },
];

export function ManagerDashboard() {
  const companyQuery = useQuery({
    queryKey: queryKeys.company.current,
    queryFn: ({ signal }) => getMyCompany(signal),
    staleTime: 5 * 60_000,
  });
  const timeZoneId = companyQuery.data?.timeZoneId;
  const validTimeZoneId =
    timeZoneId && isValidTimeZone(timeZoneId) ? timeZoneId : null;
  const today = validTimeZoneId ? getCompanyDate(validTimeZoneId) : null;
  const employeesQuery = useQuery({
    queryKey: queryKeys.employees.list({
      page: 0,
      size: 5,
      sort: "lastName,asc",
      scope: "direct-reports",
    }),
    queryFn: ({ signal }) =>
      listEmployees({ page: 0, size: 5, sort: "lastName,asc" }, signal),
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
      eyebrow="Manager workspace"
      title="Team overview"
      description={
        companyQuery.data
          ? `${companyQuery.data.companyName} · Your authorized direct reports`
          : "Information for your authorized direct reports"
      }
      actions={
        <Link className="button button--secondary" to="/team">
          View team
        </Link>
      }
    >
      <section
        className="dashboard-grid dashboard-grid--stats"
        aria-label="Team summary"
      >
        <DashboardStat
          label="Authorized direct reports"
          value={
            employeesQuery.isSuccess
              ? employeesQuery.data.totalElements
              : employeesQuery.isPending
                ? "…"
                : "—"
          }
          description="Scope returned by the employee API"
          icon={UsersRound}
        />
        <DashboardStat
          label="Pending leave requests"
          value={
            pendingLeavesQuery.isSuccess
              ? pendingLeavesQuery.data.totalElements
              : pendingLeavesQuery.isPending
                ? "…"
                : "—"
          }
          description="Requests available to your manager role"
          icon={CalendarDays}
        />
        <DashboardStat
          label="Attendance date"
          value={today ? formatDate(today) : "—"}
          description="Company timezone"
          icon={CalendarClock}
        />
      </section>

      <div className="dashboard-grid dashboard-grid--two">
        <Card>
          <CardHeader>
            <CardTitle>Direct reports</CardTitle>
            <CardDescription>
              Only employees returned within your authorized reporting scope.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {employeesQuery.isPending ? (
              <DashboardLoading label="Loading direct reports" />
            ) : employeesQuery.isError ? (
              <DashboardError
                error={employeesQuery.error}
                onRetry={() => void employeesQuery.refetch()}
              />
            ) : employeesQuery.data.content.length === 0 ? (
              <EmptyState
                title="No direct reports"
                description="There are no employees in your authorized reporting scope."
              />
            ) : (
              <DataTable
                caption="Authorized direct reports"
                columns={employeeColumns}
                rows={employeesQuery.data.content}
                getRowKey={(employee) => employee.id}
              />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Pending leave requests</CardTitle>
            <CardDescription>
              Read-only summary of requests returned for your team.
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
                description="There are no pending requests in the data available to your manager role."
              />
            ) : (
              <DataTable
                caption="Pending team leave requests"
                columns={leaveColumns}
                rows={pendingLeavesQuery.data.content}
                getRowKey={(leave) => leave.id}
              />
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Team attendance today</CardTitle>
          <CardDescription>
            Daily records returned by the manager-scoped attendance endpoint.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {companyQuery.isError ? (
            <DashboardError
              error={companyQuery.error}
              onRetry={() => void companyQuery.refetch()}
            />
          ) : companyQuery.isPending ? (
            <DashboardLoading label="Loading team attendance" />
          ) : !today ? (
            <EmptyState
              title="Attendance timezone unavailable"
              description="Attendance dates require a valid company timezone."
            />
          ) : attendanceQuery.isPending ? (
            <DashboardLoading label="Loading team attendance" />
          ) : attendanceQuery.isError ? (
            <DashboardError
              error={attendanceQuery.error}
              onRetry={() => void attendanceQuery.refetch()}
            />
          ) : attendanceQuery.data.content.length === 0 ? (
            <EmptyState
              title="No attendance records for today"
              description="There are no team attendance records for the current company date."
            />
          ) : (
            <DataTable
              caption="Team attendance today"
              columns={getAttendanceColumns(validTimeZoneId ?? "UTC")}
              rows={attendanceQuery.data.content}
              getRowKey={(record) => record.id}
            />
          )}
        </CardContent>
      </Card>
    </DashboardPage>
  );
}
