import { useMemo } from "react";
import { Button } from "../../../components/ui/Button";
import {
  DataTable,
  type DataTableColumn,
} from "../../../components/ui/DataTable";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ErrorState } from "../../../components/ui/ErrorState";
import { Input } from "../../../components/ui/Input";
import { Pagination } from "../../../components/ui/Pagination";
import { Skeleton } from "../../../components/ui/Skeleton";
import type { UseQueryResult } from "@tanstack/react-query";
import type { AttendanceView, PageResponse } from "../../../types/api";
import { getAttendanceColumns } from "./attendance-columns";

const sortOptions = [
  ["attendanceDate,desc", "Date · newest first"],
  ["attendanceDate,asc", "Date · oldest first"],
  ["employeeId,asc", "Employee"],
  ["status,asc", "Status"],
  ["checkInTime,asc", "Check-in time"],
  ["checkOutTime,asc", "Check-out time"],
  ["totalWorkingMinutes,desc", "Recorded duration"],
] as const;

interface AttendanceHistoryTableProps {
  query: UseQueryResult<PageResponse<AttendanceView>, Error>;
  month: string;
  onMonthChange: (month: string) => void;
  page: number;
  onPageChange: (page: number) => void;
  sort: string;
  onSortChange: (sort: string) => void;
  timeZoneId: string;
  onViewRecord?: (record: AttendanceView) => void;
  caption: string;
}

export function AttendanceHistoryTable({
  query,
  month,
  onMonthChange,
  page,
  onPageChange,
  sort,
  onSortChange,
  timeZoneId,
  onViewRecord,
  caption,
}: AttendanceHistoryTableProps) {
  const columns = useMemo<readonly DataTableColumn<AttendanceView>[]>(
    () => [
      ...getAttendanceColumns(timeZoneId),
      ...(onViewRecord
        ? [
            {
              key: "actions",
              header: "Actions",
              render: (record: AttendanceView) => (
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => onViewRecord(record)}
                >
                  View details
                </Button>
              ),
            },
          ]
        : []),
    ],
    [onViewRecord, timeZoneId],
  );

  return (
    <div className="attendance-history">
      <div className="attendance-history__filters">
        <div className="form-field">
          <label
            className="form-field__label"
            htmlFor="attendance-history-month"
          >
            Month
          </label>
          <Input
            id="attendance-history-month"
            type="month"
            value={month}
            onChange={(event) => onMonthChange(event.target.value)}
          />
        </div>
        <div className="form-field">
          <label className="form-field__label" htmlFor="attendance-sort">
            Sort by
          </label>
          <select
            id="attendance-sort"
            className="field-input"
            value={sort}
            onChange={(event) => onSortChange(event.target.value)}
          >
            {sortOptions.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {query.isPending ? (
        <div
          className="table-loading"
          role="status"
          aria-label="Loading attendance history"
        >
          <Skeleton />
        </div>
      ) : query.isError ? (
        <ErrorState
          title="Unable to load attendance history"
          description="Check your connection and retry."
          onRetry={() => void query.refetch()}
        />
      ) : query.data.content.length === 0 ? (
        <EmptyState
          title="No attendance records for this month"
          description="No records were returned for this date range. Missing records are not treated as absences."
        />
      ) : (
        <>
          <DataTable
            caption={caption}
            columns={columns}
            rows={query.data.content}
            getRowKey={(record) => record.id}
          />
          {query.data.totalPages > 1 ? (
            <Pagination
              page={page}
              totalPages={query.data.totalPages}
              onPageChange={onPageChange}
            />
          ) : null}
        </>
      )}
    </div>
  );
}
