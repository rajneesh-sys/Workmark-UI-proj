import { Button } from "../../../components/ui/Button";
import {
  DataTable,
  type DataTableColumn,
} from "../../../components/ui/DataTable";
import { formatLeaveDate, formatLeaveDays } from "../leave-utils";
import type { LeaveView } from "../../../types/api";
import { LeaveStatusBadge } from "./LeaveStatusBadge";

export type LeaveSortField =
  "startDate" | "endDate" | "numberOfDays" | "status" | "createdAt";

interface LeaveRequestsTableProps {
  rows: readonly LeaveView[];
  caption: string;
  sort: string;
  onSort: (field: LeaveSortField) => void;
  onOpenDetails: (leave: LeaveView) => void;
}

function SortHeader({
  label,
  field,
  sort,
  onSort,
}: {
  label: string;
  field: LeaveSortField;
  sort: string;
  onSort: (field: LeaveSortField) => void;
}) {
  const [sortField, direction] = sort.split(",");
  const active = sortField === field;
  return (
    <button
      type="button"
      className="table-sort"
      aria-label={`Sort by ${label}`}
      aria-pressed={active}
      onClick={() => onSort(field)}
    >
      {label}
      {active ? (direction === "asc" ? " ↑" : " ↓") : null}
    </button>
  );
}

export function LeaveRequestsTable({
  rows,
  caption,
  sort,
  onSort,
  onOpenDetails,
}: LeaveRequestsTableProps) {
  const columns: readonly DataTableColumn<LeaveView>[] = [
    {
      key: "type",
      header: "Type",
      render: (leave) => leave.leaveType.replaceAll("_", " "),
    },
    {
      key: "dates",
      header: (
        <SortHeader
          label="Dates"
          field="startDate"
          sort={sort}
          onSort={onSort}
        />
      ),
      render: (leave) =>
        `${formatLeaveDate(leave.startDate)} - ${formatLeaveDate(leave.endDate)}`,
    },
    {
      key: "days",
      header: (
        <SortHeader
          label="Days"
          field="numberOfDays"
          sort={sort}
          onSort={onSort}
        />
      ),
      render: (leave) => formatLeaveDays(leave.numberOfDays),
    },
    {
      key: "status",
      header: (
        <SortHeader label="Status" field="status" sort={sort} onSort={onSort} />
      ),
      render: (leave) => <LeaveStatusBadge status={leave.status} />,
    },
    {
      key: "submitted",
      header: (
        <SortHeader
          label="Submitted"
          field="createdAt"
          sort={sort}
          onSort={onSort}
        />
      ),
      render: (leave) =>
        new Intl.DateTimeFormat(undefined, {
          year: "numeric",
          month: "short",
          day: "numeric",
        }).format(new Date(leave.createdAt)),
    },
    {
      key: "actions",
      header: "Details",
      render: (leave) => (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => onOpenDetails(leave)}
        >
          View
        </Button>
      ),
    },
  ];

  return (
    <DataTable
      caption={caption}
      columns={columns}
      rows={rows}
      getRowKey={(leave) => leave.id}
    />
  );
}
