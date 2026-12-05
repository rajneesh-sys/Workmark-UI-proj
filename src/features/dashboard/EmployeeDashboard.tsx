import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Clock3, UserRound } from "lucide-react";
import { Link } from "react-router-dom";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { EmptyState } from "../../components/ui/EmptyState";
import { DataTable, type DataTableColumn } from "../../components/ui/DataTable";
import { queryKeys } from "../../services/query/query-keys";
import type {
  EmployeeView,
  LeaveBalanceView,
  LeaveView,
} from "../../types/api";
import { getMyEmployee } from "../employees/employees-api";
import { getMyCompany } from "../companies/companies-api";
import { listMyLeaveBalances, listMyLeaves } from "./dashboard-api";
import { listMyAttendance } from "../attendance/attendance-api";
import { getAttendanceColumns } from "../attendance/components/attendance-columns";
import { isValidTimeZone } from "../attendance/attendance-utils";
import { DashboardError, DashboardLoading } from "./DashboardQueryState";
import { DashboardPage } from "./DashboardPage";
import { DashboardStat } from "./DashboardStat";
import { QuickAction } from "./QuickAction";
import { formatDate, getMonthDateRange } from "./dashboard-utils";

const leaveColumns: readonly DataTableColumn<LeaveView>[] = [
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
  {
    key: "days",
    header: "Days",
    render: (leave) => leave.numberOfDays,
  },
  {
    key: "status",
    header: "Status",
    render: (leave) => (
      <Badge
        tone={
          leave.status === "APPROVED"
            ? "green"
            : leave.status === "PENDING"
              ? "amber"
              : leave.status === "REJECTED"
                ? "red"
                : "neutral"
        }
      >
        {leave.status}
      </Badge>
    ),
  },
];

function EmployeeProfile({ employee }: { employee: EmployeeView }) {
  return (
    <dl className="dashboard-details">
      <div>
        <dt>Employee code</dt>
        <dd>{employee.employeeCode}</dd>
      </div>
      <div>
        <dt>Email</dt>
        <dd>{employee.email}</dd>
      </div>
      <div>
        <dt>Designation</dt>
        <dd>{employee.designation ?? "Not specified"}</dd>
      </div>
      <div>
        <dt>Joining date</dt>
        <dd>{formatDate(employee.joiningDate)}</dd>
      </div>
    </dl>
  );
}

export function EmployeeDashboard() {
  const companyQuery = useQuery({
    queryKey: queryKeys.company.current,
    queryFn: ({ signal }) => getMyCompany(signal),
    staleTime: 5 * 60_000,
  });
  const employeeQuery = useQuery({
    queryKey: queryKeys.employees.me,
    queryFn: ({ signal }) => getMyEmployee(signal),
    staleTime: 5 * 60_000,
  });
  const leaveQuery = useQuery({
    queryKey: queryKeys.leave.list({ scope: "mine", page: 0, size: 5 }),
    queryFn: ({ signal }) => listMyLeaves({ page: 0, size: 5 }, signal),
  });
  const balanceQuery = useQuery({
    queryKey: queryKeys.leave.myBalances,
    queryFn: ({ signal }) => listMyLeaveBalances(signal),
  });
  const timeZoneId = companyQuery.data?.timeZoneId;
  const validTimeZoneId =
    timeZoneId && isValidTimeZone(timeZoneId) ? timeZoneId : null;
  const dateRange = validTimeZoneId ? getMonthDateRange(validTimeZoneId) : null;
  const from = dateRange?.from;
  const to = dateRange?.to;
  const attendanceQuery = useQuery({
    queryKey: queryKeys.attendance.mine({
      from,
      to,
      page: 0,
      size: 5,
    }),
    queryFn: ({ signal }) => {
      if (!from || !to) throw new Error("Company timezone is not available.");
      return listMyAttendance({ from, to, page: 0, size: 5 }, signal);
    },
    enabled: dateRange !== null,
  });
  const title = employeeQuery.data
    ? `Welcome, ${employeeQuery.data.firstName} ${employeeQuery.data.lastName}`
    : "Your employee workspace";

  return (
    <DashboardPage
      eyebrow="Employee workspace"
      title={title}
      description={
        companyQuery.data
          ? `${companyQuery.data.companyName} · Your personal workforce overview`
          : "Your personal workforce overview"
      }
    >
      {balanceQuery.isPending ? (
        <DashboardLoading label="Loading leave balances" />
      ) : balanceQuery.isError ? (
        <DashboardError
          error={balanceQuery.error}
          onRetry={() => void balanceQuery.refetch()}
        />
      ) : balanceQuery.data.length === 0 ? (
        <EmptyState
          title="No leave balances available"
          description="Your leave balances will appear here when they are provided by your company."
        />
      ) : (
        <section
          className="dashboard-grid dashboard-grid--stats"
          aria-label="Leave balances"
        >
          {balanceQuery.data.map((balance: LeaveBalanceView) => (
            <DashboardStat
              key={balance.leaveType}
              label={`${balance.leaveType.replaceAll("_", " ")} balance`}
              value={`${balance.balanceDays} days`}
              description={`${balance.annualAllocationDays} days annual allocation`}
              icon={CalendarDays}
            />
          ))}
        </section>
      )}

      <div className="dashboard-grid dashboard-grid--two">
        <Card>
          <CardHeader>
            <CardTitle>Personal details</CardTitle>
            <CardDescription>
              Information associated with your authenticated employee account.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {employeeQuery.isPending ? (
              <DashboardLoading label="Loading employee profile" />
            ) : employeeQuery.isError ? (
              <DashboardError
                error={employeeQuery.error}
                onRetry={() => void employeeQuery.refetch()}
              />
            ) : (
              <EmployeeProfile employee={employeeQuery.data} />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Personal shortcuts</CardTitle>
            <CardDescription>Open your self-service areas.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="quick-action-list">
              <QuickAction
                to="/leave"
                label="Leave"
                description="Open your leave area"
                icon={CalendarDays}
              />
              <QuickAction
                to="/attendance"
                label="Attendance"
                description="Open your attendance area"
                icon={Clock3}
              />
              <Link className="dashboard-inline-link" to="/account">
                <UserRound size={16} aria-hidden="true" />
                Account settings
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Recent leave requests</CardTitle>
          <CardDescription>
            Your own leave records returned by WorkMark.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {leaveQuery.isPending ? (
            <DashboardLoading label="Loading leave history" />
          ) : leaveQuery.isError ? (
            <DashboardError
              error={leaveQuery.error}
              onRetry={() => void leaveQuery.refetch()}
            />
          ) : leaveQuery.data.content.length === 0 ? (
            <EmptyState
              title="No leave requests yet"
              description="Leave requests you submit will appear here."
            />
          ) : (
            <DataTable
              caption="Recent leave requests"
              columns={leaveColumns}
              rows={leaveQuery.data.content}
              getRowKey={(leave) => leave.id}
            />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Attendance this month</CardTitle>
          <CardDescription>
            Records for the current month in your company timezone.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {companyQuery.isError ? (
            <DashboardError
              error={companyQuery.error}
              onRetry={() => void companyQuery.refetch()}
            />
          ) : companyQuery.isPending ? (
            <DashboardLoading label="Loading attendance overview" />
          ) : !dateRange ? (
            <EmptyState
              title="Attendance timezone unavailable"
              description="Attendance date ranges require a valid company timezone."
            />
          ) : attendanceQuery.isPending ? (
            <DashboardLoading label="Loading attendance overview" />
          ) : attendanceQuery.isError ? (
            <DashboardError
              error={attendanceQuery.error}
              onRetry={() => void attendanceQuery.refetch()}
            />
          ) : attendanceQuery.data.content.length === 0 ? (
            <EmptyState
              title="No attendance records for this month"
              description="There are no attendance records in the current company-month range."
            />
          ) : (
            <DataTable
              caption="Attendance records for this month"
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
