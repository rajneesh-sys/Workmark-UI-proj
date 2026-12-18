import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../../components/ui/Card";
import { ErrorState } from "../../../components/ui/ErrorState";
import { Skeleton } from "../../../components/ui/Skeleton";
import { queryKeys } from "../../../services/query/query-keys";
import { useAuth } from "../../auth/AuthProvider";
import { getMyCompany } from "../../companies/companies-api";
import { AttendanceActionPanel } from "../components/AttendanceActionPanel";
import { AttendanceHistoryTable } from "../components/AttendanceHistoryTable";
import { AttendanceRecordDialog } from "../components/AttendanceRecordDialog";
import { AttendanceSummaryPanel } from "../components/AttendanceSummaryPanel";
import {
  getMonthDateRange,
  getPreviousCompanyDate,
  isValidTimeZone,
} from "../attendance-utils";
import {
  useMonthlyAttendanceSummary,
  useMyAttendance,
  useOpenAttendance,
} from "../attendance-query";
import type { AttendanceView } from "../../../types/api";
import { formatAttendanceDate, getCompanyDate } from "../attendance-utils";

const pageSize = 20;

export function EmployeeAttendancePage() {
  const { user } = useAuth();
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
  const companyDate = timeZoneId ? getCompanyDate(timeZoneId) : null;
  const [selectedMonth, setSelectedMonth] = useState("");
  const month = selectedMonth || companyDate?.slice(0, 7) || "";
  const monthRange = month ? getMonthDateRange(month) : null;
  const [page, setPage] = useState(0);
  const [sort, setSort] = useState("attendanceDate,desc");
  const [selectedRecord, setSelectedRecord] = useState<AttendanceView | null>(
    null,
  );

  const recentRange = companyDate
    ? { from: getPreviousCompanyDate(companyDate), to: companyDate }
    : null;
  const recentQuery = useMyAttendance(
    {
      from: recentRange?.from ?? "",
      to: recentRange?.to ?? "",
      page: 0,
      size: 100,
      sort: "attendanceDate,desc",
    },
    Boolean(user?.employeeId && recentRange),
  );
  const openQuery = useOpenAttendance(
    undefined,
    Boolean(user?.employeeId && recentRange),
  );
  const historyQuery = useMyAttendance(
    {
      from: monthRange?.from ?? "",
      to: monthRange?.to ?? "",
      page,
      size: pageSize,
      sort,
    },
    Boolean(user?.employeeId && timeZoneId && monthRange),
  );
  const summaryQuery = useMonthlyAttendanceSummary(
    {
      employeeId: user?.employeeId ?? "",
      year: monthRange?.year ?? 0,
      month: monthRange?.monthNumber ?? 0,
    },
    Boolean(user?.employeeId && monthRange),
  );

  function changeMonth(value: string) {
    setSelectedMonth(value);
    setPage(0);
  }

  return (
    <div className="feature-page">
      <header className="feature-page__header">
        <div>
          <span className="eyebrow">Time and attendance</span>
          <h1>My attendance</h1>
          <p>
            Review attendance recorded for your authenticated employee account.
            Dates follow your company timezone
            {timeZoneId ? ` (${timeZoneId})` : ""}.
          </p>
        </div>
      </header>

      {companyQuery.isPending ? (
        <Card>
          <CardContent>
            <Skeleton />
          </CardContent>
        </Card>
      ) : companyQuery.isError ? (
        <ErrorState
          title="Unable to load company timezone"
          description="Attendance actions and date ranges require the company timezone."
          onRetry={() => void companyQuery.refetch()}
        />
      ) : companyQuery.isSuccess && !timeZoneId ? (
        <p className="attendance-page-note" role="status">
          The company timezone is unavailable or invalid. Attendance actions and
          date ranges are withheld.
        </p>
      ) : companyDate && timeZoneId && recentRange && user?.employeeId ? (
        <AttendanceActionPanel
          records={
            recentQuery.data && openQuery.isSuccess
              ? [
                  ...(openQuery.data ? [openQuery.data] : []),
                  ...recentQuery.data.content,
                ]
              : undefined
          }
          isPending={recentQuery.isPending || openQuery.isPending}
          isError={recentQuery.isError || openQuery.isError}
          onRetry={() => {
            void recentQuery.refetch();
            void openQuery.refetch();
          }}
          companyDate={companyDate}
          timeZoneId={timeZoneId}
        />
      ) : companyDate && timeZoneId && !user?.employeeId ? (
        <p className="attendance-page-note" role="status">
          No employee record is linked to this account. Attendance actions are
          unavailable.
        </p>
      ) : null}

      {monthRange ? (
        <AttendanceSummaryPanel
          summary={summaryQuery.data}
          isPending={summaryQuery.isPending}
          isError={summaryQuery.isError}
          onRetry={() => void summaryQuery.refetch()}
          hasEmployee={Boolean(user?.employeeId)}
          unavailableDescription="No employee record is linked to this account. Contact your company administrator."
        />
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Attendance history</CardTitle>
          <CardDescription>
            Month filtering and recorded durations are based on backend
            attendance records. Missing records are not treated as absences.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!user?.employeeId ? (
            <p className="attendance-page-note" role="status">
              No employee record is linked to this account. Contact your company
              administrator.
            </p>
          ) : !timeZoneId ? (
            <p className="attendance-page-note" role="status">
              Attendance history requires the company timezone.
            </p>
          ) : monthRange ? (
            <AttendanceHistoryTable
              query={historyQuery}
              month={month}
              onMonthChange={changeMonth}
              page={page}
              onPageChange={setPage}
              sort={sort}
              onSortChange={(value) => {
                setSort(value);
                setPage(0);
              }}
              timeZoneId={timeZoneId}
              caption="Personal attendance history"
              onViewRecord={setSelectedRecord}
            />
          ) : (
            <p className="attendance-page-note" role="status">
              Select a month to view attendance history.
            </p>
          )}
        </CardContent>
      </Card>

      <AttendanceRecordDialog
        record={selectedRecord}
        timeZoneId={timeZoneId ?? "UTC"}
        canCorrect={false}
        open={selectedRecord !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedRecord(null);
        }}
      />
      {companyDate ? (
        <p className="attendance-page-note">
          Current company date: {formatAttendanceDate(companyDate)}. Attendance
          times are displayed in {timeZoneId}.
        </p>
      ) : null}
    </div>
  );
}
