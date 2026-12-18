import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "../../../components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../../components/ui/Card";
import {
  DataTable,
  type DataTableColumn,
} from "../../../components/ui/DataTable";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ErrorState } from "../../../components/ui/ErrorState";
import { Input } from "../../../components/ui/Input";
import { Pagination } from "../../../components/ui/Pagination";
import { Skeleton } from "../../../components/ui/Skeleton";
import { queryKeys } from "../../../services/query/query-keys";
import { UserRole } from "../../../types/auth";
import type { AttendanceView, EmployeeView } from "../../../types/api";
import { useAuth } from "../../auth/AuthProvider";
import { getMyCompany } from "../../companies/companies-api";
import { AttendanceActionPanel } from "../components/AttendanceActionPanel";
import { AttendanceEmployeePicker } from "../components/AttendanceEmployeePicker";
import { AttendanceRecordDialog } from "../components/AttendanceRecordDialog";
import { AttendanceSummaryPanel } from "../components/AttendanceSummaryPanel";
import { getAttendanceColumns } from "../components/attendance-columns";
import {
  useDailyAttendance,
  useEmployeeAttendance,
  useMonthlyAttendanceSummary,
  useOpenAttendance,
} from "../attendance-query";
import {
  formatAttendanceDate,
  getCompanyDate,
  getMonthDateRange,
  getPreviousCompanyDate,
  isValidTimeZone,
} from "../attendance-utils";
import { AttendanceHistoryTable } from "../components/AttendanceHistoryTable";

const pageSize = 20;
const dailySortOptions = [
  ["employeeId,asc", "Employee ID"],
  ["status,asc", "Status"],
  ["checkInTime,asc", "Check-in time"],
  ["checkOutTime,asc", "Check-out time"],
  ["totalWorkingMinutes,desc", "Recorded duration"],
] as const;

type StaffAttendanceTab = "daily" | "employee";

export function StaffAttendancePage() {
  const { user } = useAuth();
  const canCorrect =
    user?.role === UserRole.CompanyAdmin || user?.role === UserRole.HR;
  const companyQuery = useQuery({
    queryKey: queryKeys.company.current,
    queryFn: ({ signal }) => getMyCompany(signal),
    staleTime: 5 * 60_000,
  });
  const companyTimeZoneId = companyQuery.data?.timeZoneId;
  const timeZoneId =
    companyTimeZoneId && isValidTimeZone(companyTimeZoneId)
      ? companyTimeZoneId
      : undefined;
  const today = timeZoneId ? getCompanyDate(timeZoneId) : null;
  const [activeTab, setActiveTab] = useState<StaffAttendanceTab>("daily");
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeView | null>(
    null,
  );
  const [selectedMonth, setSelectedMonth] = useState("");
  const month = selectedMonth || today?.slice(0, 7) || "";
  const monthRange = month ? getMonthDateRange(month) : null;
  const [dailyDateOverride, setDailyDateOverride] = useState("");
  const dailyDate = dailyDateOverride || today || "";
  const [dailyPage, setDailyPage] = useState(0);
  const [dailySort, setDailySort] = useState("employeeId,asc");
  const [historyPage, setHistoryPage] = useState(0);
  const [historySort, setHistorySort] = useState("attendanceDate,desc");
  const [selectedRecord, setSelectedRecord] = useState<AttendanceView | null>(
    null,
  );

  const dailyQuery = useDailyAttendance(
    {
      date: dailyDate,
      page: dailyPage,
      size: pageSize,
      sort: dailySort,
    },
    Boolean(today && dailyDate),
  );
  const employeeRange = today
    ? { from: getPreviousCompanyDate(today), to: today }
    : null;
  const recentEmployeeQuery = useEmployeeAttendance(
    {
      employeeId: selectedEmployee?.id ?? "",
      from: employeeRange?.from ?? "",
      to: employeeRange?.to ?? "",
      page: 0,
      size: 100,
      sort: "attendanceDate,desc",
    },
    Boolean(
      selectedEmployee?.status === "ACTIVE" &&
      employeeRange &&
      activeTab === "employee",
    ),
  );
  const openEmployeeQuery = useOpenAttendance(
    selectedEmployee?.id,
    Boolean(
      selectedEmployee?.status === "ACTIVE" &&
      employeeRange &&
      activeTab === "employee",
    ),
  );
  const employeeHistoryQuery = useEmployeeAttendance(
    {
      employeeId: selectedEmployee?.id ?? "",
      from: monthRange?.from ?? "",
      to: monthRange?.to ?? "",
      page: historyPage,
      size: pageSize,
      sort: historySort,
    },
    Boolean(
      selectedEmployee?.status === "ACTIVE" &&
      timeZoneId &&
      monthRange &&
      activeTab === "employee",
    ),
  );
  const summaryQuery = useMonthlyAttendanceSummary(
    {
      employeeId: selectedEmployee?.id ?? "",
      year: monthRange?.year ?? 0,
      month: monthRange?.monthNumber ?? 0,
    },
    Boolean(
      selectedEmployee?.status === "ACTIVE" &&
      monthRange &&
      activeTab === "employee",
    ),
  );

  function selectEmployee(employee: EmployeeView | null) {
    setSelectedEmployee(employee);
    setHistoryPage(0);
  }

  const dailyColumns: readonly DataTableColumn<AttendanceView>[] = [
    {
      key: "employee",
      header: "Employee ID",
      render: (record) => (
        <span className="attendance-employee-id">{record.employeeId}</span>
      ),
    },
    ...getAttendanceColumns(timeZoneId ?? "UTC"),
    {
      key: "actions",
      header: "Actions",
      render: (record) => (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => setSelectedRecord(record)}
        >
          View details
        </Button>
      ),
    },
  ];

  return (
    <div className="feature-page">
      <header className="feature-page__header">
        <div>
          <span className="eyebrow">
            {user?.role === UserRole.Manager
              ? "Manager workspace"
              : user?.role === UserRole.HR
                ? "HR workspace"
                : "Company administration"}
          </span>
          <h1>Attendance management</h1>
          <p>
            Review only the records returned for your authorized scope
            {timeZoneId ? ` · ${timeZoneId}` : ""}. Daily results include
            recorded attendance only.
          </p>
        </div>
      </header>

      {companyQuery.isError ? (
        <ErrorState
          title="Unable to load company timezone"
          description="Attendance dates require the company timezone."
          onRetry={() => void companyQuery.refetch()}
        />
      ) : null}

      <div
        className="attendance-tabs"
        role="group"
        aria-label="Attendance management"
      >
        <button
          type="button"
          aria-pressed={activeTab === "daily"}
          onClick={() => setActiveTab("daily")}
        >
          Daily attendance
        </button>
        <button
          type="button"
          aria-pressed={activeTab === "employee"}
          onClick={() => setActiveTab("employee")}
        >
          Employee history
        </button>
      </div>

      {activeTab === "daily" ? (
        <Card>
          <CardHeader>
            <CardTitle>Daily attendance</CardTitle>
            <CardDescription>
              Rows are limited by the backend to your company or authorized
              direct reports. Missing rows do not imply absence.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="attendance-history__filters">
              <div className="form-field">
                <label
                  className="form-field__label"
                  htmlFor="attendance-daily-date"
                >
                  Attendance date
                </label>
                <Input
                  id="attendance-daily-date"
                  type="date"
                  value={dailyDate}
                  onChange={(event) => {
                    setDailyDateOverride(event.target.value);
                    setDailyPage(0);
                  }}
                  disabled={!today}
                />
              </div>
              <div className="form-field">
                <label
                  className="form-field__label"
                  htmlFor="attendance-daily-sort"
                >
                  Sort by
                </label>
                <select
                  id="attendance-daily-sort"
                  className="field-input"
                  value={dailySort}
                  onChange={(event) => {
                    setDailySort(event.target.value);
                    setDailyPage(0);
                  }}
                >
                  {dailySortOptions.map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            {companyQuery.isError ? (
              <p className="attendance-page-note" role="status">
                Daily records are unavailable until the company timezone loads.
              </p>
            ) : companyQuery.isPending || (today && dailyQuery.isPending) ? (
              <div
                className="table-loading"
                role="status"
                aria-label="Loading daily attendance"
              >
                <Skeleton />
              </div>
            ) : !today ? (
              <p className="attendance-page-note" role="status">
                The company timezone is unavailable or invalid. Daily attendance
                cannot be requested safely.
              </p>
            ) : dailyQuery.isError ? (
              <ErrorState
                title="Unable to load daily attendance"
                description="Check your connection and retry."
                onRetry={() => void dailyQuery.refetch()}
              />
            ) : !dailyQuery.data ? (
              <div
                className="table-loading"
                role="status"
                aria-label="Loading daily attendance"
              >
                <Skeleton />
              </div>
            ) : dailyQuery.data.content.length === 0 ? (
              <EmptyState
                title="No attendance records for this date"
                description="WorkMark returned no recorded attendance rows. This does not indicate absence."
              />
            ) : (
              <>
                <DataTable
                  caption="Daily attendance records"
                  columns={dailyColumns}
                  rows={dailyQuery.data.content}
                  getRowKey={(record) => record.id}
                />
                {dailyQuery.data.totalPages > 1 ? (
                  <Pagination
                    page={dailyPage}
                    totalPages={dailyQuery.data.totalPages}
                    onPageChange={setDailyPage}
                  />
                ) : null}
              </>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="attendance-workspace">
          <Card>
            <CardHeader>
              <CardTitle>Choose an employee</CardTitle>
              <CardDescription>
                The backend returns employees within the authenticated role’s
                authorized scope.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <AttendanceEmployeePicker
                selectedEmployee={selectedEmployee}
                onSelectEmployee={selectEmployee}
              />
              {selectedEmployee ? (
                <div className="attendance-selected-employee">
                  <strong>
                    {selectedEmployee.firstName} {selectedEmployee.lastName}
                  </strong>
                  <span>
                    {selectedEmployee.employeeCode} ·{" "}
                    {selectedEmployee.status.toLowerCase()}
                  </span>
                </div>
              ) : null}
            </CardContent>
          </Card>
          {selectedEmployee &&
          selectedEmployee.status === "ACTIVE" &&
          today &&
          employeeRange &&
          timeZoneId ? (
            <AttendanceActionPanel
              records={
                recentEmployeeQuery.data && openEmployeeQuery.isSuccess
                  ? [
                      ...(openEmployeeQuery.data
                        ? [openEmployeeQuery.data]
                        : []),
                      ...recentEmployeeQuery.data.content,
                    ]
                  : undefined
              }
              isPending={
                selectedEmployee.status === "ACTIVE" &&
                (recentEmployeeQuery.isPending || openEmployeeQuery.isPending)
              }
              isError={
                selectedEmployee.status === "ACTIVE" &&
                (recentEmployeeQuery.isError || openEmployeeQuery.isError)
              }
              onRetry={() => {
                void recentEmployeeQuery.refetch();
                void openEmployeeQuery.refetch();
              }}
              companyDate={today}
              timeZoneId={timeZoneId}
              employeeId={selectedEmployee.id}
              employeeActive={selectedEmployee.status === "ACTIVE"}
            />
          ) : selectedEmployee &&
            selectedEmployee.status === "INACTIVE" &&
            today &&
            timeZoneId ? (
            <p className="attendance-page-note" role="status">
              Attendance actions are unavailable for inactive employees.
            </p>
          ) : null}
          {selectedEmployee &&
          selectedEmployee.status === "ACTIVE" &&
          monthRange ? (
            <>
              <AttendanceSummaryPanel
                summary={summaryQuery.data}
                isPending={summaryQuery.isPending}
                isError={summaryQuery.isError}
                onRetry={() => void summaryQuery.refetch()}
                hasEmployee
              />
              {timeZoneId ? (
                <Card>
                  <CardHeader>
                    <CardTitle>
                      {selectedEmployee.firstName} {selectedEmployee.lastName} ·
                      attendance history
                    </CardTitle>
                    <CardDescription>
                      Times are displayed in {timeZoneId}.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <AttendanceHistoryTable
                      query={employeeHistoryQuery}
                      month={month}
                      onMonthChange={(value) => {
                        setSelectedMonth(value);
                        setHistoryPage(0);
                      }}
                      page={historyPage}
                      onPageChange={setHistoryPage}
                      sort={historySort}
                      onSortChange={(value) => {
                        setHistorySort(value);
                        setHistoryPage(0);
                      }}
                      timeZoneId={timeZoneId}
                      caption="Selected employee attendance history"
                      onViewRecord={setSelectedRecord}
                    />
                  </CardContent>
                </Card>
              ) : (
                <p className="attendance-page-note" role="status">
                  Attendance history requires the company timezone.
                </p>
              )}
            </>
          ) : selectedEmployee && selectedEmployee.status !== "ACTIVE" ? (
            <p className="attendance-page-note" role="status">
              The backend does not return date-range history or monthly
              summaries for inactive employees.
            </p>
          ) : null}
          {!selectedEmployee ? (
            <EmptyState
              title="Select an employee"
              description="Choose an employee returned by the authorized directory to load their attendance data."
            />
          ) : null}
        </div>
      )}

      <AttendanceRecordDialog
        record={selectedRecord}
        timeZoneId={timeZoneId ?? "UTC"}
        canCorrect={canCorrect}
        open={selectedRecord !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedRecord(null);
        }}
      />
      {today ? (
        <p className="attendance-page-note">
          Current company date: {formatAttendanceDate(today)}. No unsupported
          status or department filters are applied.
        </p>
      ) : null}
    </div>
  );
}
