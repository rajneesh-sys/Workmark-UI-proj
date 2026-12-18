import type { DataTableColumn } from "../../../components/ui/DataTable";
import type { AttendanceView } from "../../../types/api";
import {
  formatAttendanceDate,
  formatAttendanceTimestamp,
  formatElapsedWorkingTime,
} from "../attendance-utils";
import { AttendanceStatusBadge } from "./AttendanceStatusBadge";

export function getAttendanceColumns(
  timeZoneId: string,
): readonly DataTableColumn<AttendanceView>[] {
  return [
    {
      key: "date",
      header: "Date",
      render: (record) => formatAttendanceDate(record.attendanceDate),
    },
    {
      key: "check-in",
      header: "Check in",
      render: (record) =>
        formatAttendanceTimestamp(record.checkInTime, timeZoneId),
    },
    {
      key: "check-out",
      header: "Check out",
      render: (record) =>
        formatAttendanceTimestamp(record.checkOutTime, timeZoneId),
    },
    {
      key: "working-time",
      header: "Recorded duration",
      render: (record) =>
        formatElapsedWorkingTime(record.checkInTime, record.checkOutTime),
    },
    {
      key: "status",
      header: "Status",
      render: (record) => <AttendanceStatusBadge status={record.status} />,
    },
  ];
}
