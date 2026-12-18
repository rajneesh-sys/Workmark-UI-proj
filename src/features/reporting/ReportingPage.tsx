import { useState, type ReactNode } from "react";
import { BarChart3, Download, FileSpreadsheet, RefreshCw } from "lucide-react";
import { useAuth } from "../auth/AuthProvider";
import { UserRole } from "../../types/auth";
import type {
  AttendanceReportGroup,
  JoiningTrendReport,
  LeaveReportGroup,
  WorkforceReport,
} from "../../types/api";
import { ApiError } from "../../services/api/ApiError";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorState } from "../../components/ui/ErrorState";
import { Skeleton } from "../../components/ui/Skeleton";
import { Pagination } from "../../components/ui/Pagination";
import {
  downloadReport,
  exportRequiresDateRange,
  type ExportReportType,
} from "./reporting-api";
import {
  useAttendanceReport,
  useJoiningTrend,
  useLeaveReport,
  usePendingLeave,
  useUpcomingLeave,
  useWorkforceReport,
} from "./reporting-query";

type ReportingTab = "overview" | "attendance" | "leave";
const staffRoles = [UserRole.CompanyAdmin, UserRole.HR, UserRole.Manager];
const pageSize = 20;

function localDate(offsetDays = 0) {
  const value = new Date();
  value.setDate(value.getDate() + offsetDays);
  return value.toLocaleDateString("en-CA");
}

function monthStart() {
  return `${localDate().slice(0, 7)}-01`;
}

function formatNumber(value: number) {
  return new Intl.NumberFormat().format(value);
}

function DataCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function QueryState({
  pending,
  error,
  empty,
  onRetry,
  children,
}: {
  pending: boolean;
  error: Error | null;
  empty: boolean;
  onRetry: () => void;
  children: ReactNode;
}) {
  if (pending) {
    return (
      <div className="table-loading" role="status" aria-label="Loading report">
        <Skeleton />
        <Skeleton />
        <Skeleton />
      </div>
    );
  }
  if (error) {
    return (
      <ErrorState
        title="Unable to load this report"
        description={error.message}
        onRetry={onRetry}
      />
    );
  }
  if (empty) {
    return (
      <EmptyState
        icon={BarChart3}
        title="No data for these filters"
        description="WorkMark returned no records in your authorized scope."
      />
    );
  }
  return children;
}

function MetricCard({
  label,
  value,
  tone = "blue",
}: {
  label: string;
  value: number;
  tone?: "blue" | "green" | "amber";
}) {
  return (
    <div className="reporting-metric">
      <span className="reporting-metric__label">{label}</span>
      <strong
        className={`reporting-metric__value reporting-metric__value--${tone}`}
      >
        {formatNumber(value)}
      </strong>
    </div>
  );
}

function WorkforcePanel({
  report,
  joining,
  joiningPending,
  joiningError,
  onRetryJoining,
}: {
  report: WorkforceReport;
  joining: { content: JoiningTrendReport[]; totalElements: number } | undefined;
  joiningPending: boolean;
  joiningError: Error | null;
  onRetryJoining: () => void;
}) {
  return (
    <div className="reporting-grid">
      <div className="reporting-metrics">
        <MetricCard label="Total employees" value={report.total} />
        <MetricCard
          label="Active employees"
          value={report.active}
          tone="green"
        />
        <MetricCard
          label="Inactive employees"
          value={report.inactive}
          tone="amber"
        />
      </div>
      <DataCard
        title="Department distribution"
        description="Current department attribution. It is not a historical assignment."
      >
        {report.departments.content.length === 0 ? (
          <EmptyState
            title="No department groups"
            description="No department assignments were returned for your scope."
          />
        ) : (
          <div className="reporting-table-wrap">
            <table className="reporting-table">
              <caption className="sr-only">Department distribution</caption>
              <thead>
                <tr>
                  <th>Department</th>
                  <th>Employees</th>
                </tr>
              </thead>
              <tbody>
                {report.departments.content.map((row) => (
                  <tr key={row.departmentId ?? "unassigned"}>
                    <td>{row.departmentName ?? "Unassigned"}</td>
                    <td>{formatNumber(row.count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DataCard>
      <DataCard
        title="Joining trend"
        description="Counts current mutable joining dates in the selected range."
      >
        <QueryState
          pending={joiningPending}
          error={joiningError}
          empty={!joining || joining.content.length === 0}
          onRetry={onRetryJoining}
        >
          <div className="reporting-table-wrap">
            <table className="reporting-table">
              <caption className="sr-only">Joining trend</caption>
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Employees</th>
                </tr>
              </thead>
              <tbody>
                {joining?.content.map((row) => (
                  <tr key={row.month}>
                    <td>{row.month}</td>
                    <td>{formatNumber(row.count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </QueryState>
      </DataCard>
    </div>
  );
}

function AttendancePanel({
  query,
  page,
  onPage,
}: {
  query: ReturnType<typeof useAttendanceReport>;
  page: number;
  onPage: (page: number) => void;
}) {
  return (
    <DataCard
      title="Recorded attendance by day"
      description="Recorded statuses and elapsed minutes only. Missing rows do not imply absence."
    >
      <QueryState
        pending={query.isPending}
        error={query.error}
        empty={!query.data || query.data.content.length === 0}
        onRetry={() => void query.refetch()}
      >
        <div className="reporting-table-wrap">
          <table className="reporting-table">
            <caption className="sr-only">Attendance report</caption>
            <thead>
              <tr>
                <th>Date</th>
                <th>Records</th>
                <th>In progress</th>
                <th>Present</th>
                <th>Absent</th>
                <th>Completed minutes</th>
                <th>Incomplete</th>
              </tr>
            </thead>
            <tbody>
              {query.data?.content.map((row: AttendanceReportGroup) => (
                <tr key={row.key ?? "unknown"}>
                  <td>{row.key ?? "Unavailable"}</td>
                  <td>{formatNumber(row.recordCount)}</td>
                  <td>{formatNumber(row.inProgress)}</td>
                  <td>{formatNumber(row.present)}</td>
                  <td>{formatNumber(row.absent)}</td>
                  <td>{formatNumber(row.completedMinutes)}</td>
                  <td>{formatNumber(row.incompleteCount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {query.data && query.data.totalPages > 1 ? (
          <Pagination
            page={page}
            totalPages={query.data.totalPages}
            onPageChange={onPage}
          />
        ) : null}
      </QueryState>
    </DataCard>
  );
}

function LeavePanel({
  summary,
  upcoming,
  pending,
  canApprove,
}: {
  summary: ReturnType<typeof useLeaveReport>;
  upcoming: ReturnType<typeof useUpcomingLeave>;
  pending: ReturnType<typeof usePendingLeave>;
  canApprove: boolean;
}) {
  return (
    <div className="reporting-grid">
      <DataCard
        title="Leave status distribution"
        description="Current request statuses, not an as-of historical reconstruction."
      >
        <QueryState
          pending={summary.isPending}
          error={summary.error}
          empty={!summary.data || summary.data.content.length === 0}
          onRetry={() => void summary.refetch()}
        >
          <div className="reporting-table-wrap">
            <table className="reporting-table">
              <caption className="sr-only">Leave status distribution</caption>
              <thead>
                <tr>
                  <th>Status</th>
                  <th>Requests</th>
                </tr>
              </thead>
              <tbody>
                {summary.data?.content.map((row: LeaveReportGroup) => (
                  <tr key={row.key ?? "unknown"}>
                    <td>
                      <Badge
                        tone={row.key === "APPROVED" ? "green" : "neutral"}
                      >
                        {row.key ?? "Unavailable"}
                      </Badge>
                    </td>
                    <td>{formatNumber(row.requestCount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </QueryState>
      </DataCard>
      <DataCard
        title="Upcoming approved leave"
        description="Request and unique-employee counts are intentionally separate."
      >
        <QueryState
          pending={upcoming.isPending}
          error={upcoming.error}
          empty={!upcoming.data || upcoming.data.page.content.length === 0}
          onRetry={() => void upcoming.refetch()}
        >
          <div className="reporting-metrics">
            <MetricCard
              label="Requests"
              value={upcoming.data?.requestCount ?? 0}
            />
            <MetricCard
              label="Employees"
              value={upcoming.data?.employeeCount ?? 0}
              tone="green"
            />
          </div>
        </QueryState>
      </DataCard>
      {canApprove ? (
        <DataCard
          title="Pending leave"
          description="Visibility does not grant approval authority; use Leave management for actions."
        >
          <QueryState
            pending={pending.isPending}
            error={pending.error}
            empty={!pending.data || pending.data.page.content.length === 0}
            onRetry={() => void pending.refetch()}
          >
            <div className="reporting-metrics">
              <MetricCard
                label="Pending requests"
                value={pending.data?.pendingRequestCount ?? 0}
                tone="amber"
              />
              <MetricCard
                label="Active employees"
                value={pending.data?.activeEmployeeRequestCount ?? 0}
              />
              <MetricCard
                label="Unknown age"
                value={pending.data?.unknownSubmissionCount ?? 0}
                tone="amber"
              />
            </div>
            <p className="reporting-note">
              Unknown submission ages are unavailable, not zero.
            </p>
          </QueryState>
        </DataCard>
      ) : null}
    </div>
  );
}

export function ReportingPage() {
  const { user } = useAuth();
  const canStaff = Boolean(
    user && staffRoles.includes(user.role as (typeof staffRoles)[number]),
  );
  const canApprove = canStaff;
  const [tab, setTab] = useState<ReportingTab>(
    canStaff ? "overview" : "attendance",
  );
  const [from, setFrom] = useState(monthStart);
  const [to, setTo] = useState(localDate);
  const [attendancePage, setAttendancePage] = useState(0);
  const [exportType, setExportType] =
    useState<ExportReportType>("attendance-records");
  const [exportFormat, setExportFormat] = useState<"csv" | "xlsx">("csv");
  const [exporting, setExporting] = useState(false);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  const range = { from, to };
  const workforceQuery = useWorkforceReport(
    { page: 0, size: pageSize },
    tab === "overview" && canStaff,
  );
  const joiningQuery = useJoiningTrend(
    { from, to, page: 0, size: pageSize },
    tab === "overview" && canStaff,
  );
  const attendanceQuery = useAttendanceReport(
    { ...range, page: attendancePage, size: pageSize },
    tab === "attendance",
  );
  const leaveSummaryQuery = useLeaveReport(
    { ...range, page: 0, size: pageSize },
    tab === "leave",
  );
  const upcomingQuery = useUpcomingLeave(
    { ...range, page: 0, size: pageSize },
    tab === "leave",
  );
  const pendingQuery = usePendingLeave(
    { page: 0, size: pageSize },
    tab === "leave" && canApprove,
  );

  async function handleExport() {
    setExporting(true);
    setExportMessage(null);
    try {
      await downloadReport(exportType, exportFormat, { from, to });
      setExportMessage(
        "The download request was prepared. Verify that your browser saved the file.",
      );
    } catch (error) {
      setExportMessage(
        error instanceof ApiError && error.status === 413
          ? "The export exceeds the report size limit. Narrow the report filters and try again."
          : error instanceof ApiError
            ? error.message
            : "The export could not be prepared.",
      );
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="feature-page">
      <header className="feature-page__header">
        <div>
          <span className="eyebrow">Workforce intelligence</span>
          <h1>Reports & analytics</h1>
          <p>
            Explore supported metrics within the scope authorized by WorkMark.
          </p>
        </div>
        <FileSpreadsheet size={28} aria-hidden="true" />
      </header>

      <Card className="reporting-controls">
        <CardContent>
          <div className="reporting-filters">
            <div className="form-field">
              <label className="form-field__label" htmlFor="report-from">
                From
              </label>
              <input
                id="report-from"
                className="field-input"
                type="date"
                value={from}
                max={to}
                onChange={(event) => {
                  setFrom(event.target.value);
                  setAttendancePage(0);
                }}
              />
            </div>
            <div className="form-field">
              <label className="form-field__label" htmlFor="report-to">
                To
              </label>
              <input
                id="report-to"
                className="field-input"
                type="date"
                value={to}
                min={from}
                onChange={(event) => {
                  setTo(event.target.value);
                  setAttendancePage(0);
                }}
              />
            </div>
            <div className="form-field">
              <label className="form-field__label" htmlFor="report-export-type">
                Export report
              </label>
              <select
                id="report-export-type"
                className="field-input"
                value={exportType}
                onChange={(event) =>
                  setExportType(event.target.value as ExportReportType)
                }
              >
                <option value="attendance-records">Attendance records</option>
                <option value="attendance-monthly">Attendance monthly</option>
                <option value="leave-requests">Leave requests</option>
                <option value="leave-upcoming">Upcoming leave</option>
                {canStaff ? (
                  <option value="workforce-summary">Workforce summary</option>
                ) : null}
                {canStaff ? (
                  <option value="employee-directory">Employee directory</option>
                ) : null}
                {canStaff ? (
                  <option value="joining-trend">Joining trend</option>
                ) : null}
                {canStaff ? (
                  <option value="leave-pending">Pending leave</option>
                ) : null}
              </select>
            </div>
            <div className="form-field">
              <label
                className="form-field__label"
                htmlFor="report-export-format"
              >
                Format
              </label>
              <select
                id="report-export-format"
                className="field-input"
                value={exportFormat}
                onChange={(event) =>
                  setExportFormat(event.target.value as "csv" | "xlsx")
                }
              >
                <option value="csv">CSV</option>
                <option value="xlsx">XLSX</option>
              </select>
            </div>
            <Button
              type="button"
              onClick={() => void handleExport()}
              disabled={
                exporting ||
                (exportRequiresDateRange(exportType) && (!from || !to))
              }
            >
              {exporting ? (
                <RefreshCw size={16} aria-hidden="true" className="spin" />
              ) : (
                <Download size={16} aria-hidden="true" />
              )}
              {exporting ? "Preparing…" : "Export"}
            </Button>
          </div>
          {exportMessage ? (
            <p className="reporting-note" role="status">
              {exportMessage}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <div
        className="reporting-tabs"
        role="tablist"
        aria-label="Reporting areas"
      >
        {canStaff ? (
          <button
            type="button"
            role="tab"
            aria-selected={tab === "overview"}
            onClick={() => setTab("overview")}
          >
            Overview
          </button>
        ) : null}
        <button
          type="button"
          role="tab"
          aria-selected={tab === "attendance"}
          onClick={() => setTab("attendance")}
        >
          Attendance
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "leave"}
          onClick={() => setTab("leave")}
        >
          Leave
        </button>
      </div>

      {tab === "overview" && canStaff ? (
        workforceQuery.isPending ? (
          <Skeleton />
        ) : workforceQuery.isError ? (
          <ErrorState
            title="Unable to load workforce report"
            description={workforceQuery.error.message}
            onRetry={() => void workforceQuery.refetch()}
          />
        ) : workforceQuery.data ? (
          <WorkforcePanel
            report={workforceQuery.data}
            joining={joiningQuery.data}
            joiningPending={joiningQuery.isPending}
            joiningError={joiningQuery.error}
            onRetryJoining={() => void joiningQuery.refetch()}
          />
        ) : null
      ) : tab === "attendance" ? (
        <AttendancePanel
          query={attendanceQuery}
          page={attendancePage}
          onPage={setAttendancePage}
        />
      ) : (
        <LeavePanel
          summary={leaveSummaryQuery}
          upcoming={upcomingQuery}
          pending={pendingQuery}
          canApprove={canApprove}
        />
      )}
    </div>
  );
}
