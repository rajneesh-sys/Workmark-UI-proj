import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Clock3, UserRound } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/Dialog";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ErrorState } from "../../../components/ui/ErrorState";
import { Pagination } from "../../../components/ui/Pagination";
import { Skeleton } from "../../../components/ui/Skeleton";
import { queryKeys } from "../../../services/query/query-keys";
import { UserRole } from "../../../types/auth";
import type { LeaveView } from "../../../types/api";
import { getEmployee } from "../../employees/employees-api";
import { useAuth } from "../../auth/AuthProvider";
import {
  canReviewLeave,
  formatLeaveDate,
  formatLeaveDays,
  type LeaveAction,
} from "../leave-utils";
import { useLeaveHistory } from "../leave-query";
import { LeaveStatusBadge } from "./LeaveStatusBadge";

interface LeaveDetailsDialogProps {
  leave: LeaveView | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  canCancel: boolean;
  onAction: (action: LeaveAction) => void;
}

export function LeaveDetailsDialog({
  leave,
  open,
  onOpenChange,
  canCancel,
  onAction,
}: LeaveDetailsDialogProps) {
  const { user } = useAuth();
  const [historyPage, setHistoryPage] = useState(0);
  const leaveId = leave?.id ?? "";
  const historyQuery = useLeaveHistory(leaveId, historyPage);
  const staffRole =
    user?.role === UserRole.CompanyAdmin ||
    user?.role === UserRole.HR ||
    user?.role === UserRole.Manager;
  const employeeId = leave?.employeeId ?? "";
  const employeeQuery = useQuery({
    queryKey: queryKeys.employees.detail(employeeId),
    queryFn: ({ signal }) => getEmployee(employeeId, signal),
    enabled: open && Boolean(employeeId) && Boolean(staffRole),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="leave-details-dialog">
        <DialogHeader>
          <DialogTitle>Leave request details</DialogTitle>
          <DialogDescription>
            Request details and status history returned by WorkMark.
          </DialogDescription>
        </DialogHeader>
        {leave ? (
          <>
            <dl className="leave-detail-grid">
              <div>
                <dt>Status</dt>
                <dd>
                  <LeaveStatusBadge status={leave.status} />
                </dd>
              </div>
              <div>
                <dt>Leave type</dt>
                <dd>{leave.leaveType.replaceAll("_", " ")}</dd>
              </div>
              <div>
                <dt>Dates</dt>
                <dd>
                  {formatLeaveDate(leave.startDate)} -{" "}
                  {formatLeaveDate(leave.endDate)}
                </dd>
              </div>
              <div>
                <dt>Calendar days</dt>
                <dd>{formatLeaveDays(leave.numberOfDays)}</dd>
              </div>
              {staffRole ? (
                <div>
                  <dt>Employee</dt>
                  <dd>
                    {employeeQuery.isPending
                      ? "Loading employee..."
                      : employeeQuery.isSuccess
                        ? `${employeeQuery.data.firstName} ${employeeQuery.data.lastName} · ${employeeQuery.data.employeeCode}`
                        : `Employee record ${leave.employeeId}`}
                  </dd>
                </div>
              ) : null}
              <div>
                <dt>Submitted</dt>
                <dd>{new Date(leave.createdAt).toLocaleString()}</dd>
              </div>
              <div className="leave-detail-grid__wide">
                <dt>Reason</dt>
                <dd>{leave.reason}</dd>
              </div>
              {leave.approvedBy ? (
                <div className="leave-detail-grid__wide">
                  <dt>Recorded approver ID</dt>
                  <dd>{leave.approvedBy}</dd>
                </div>
              ) : null}
            </dl>

            {staffRole && employeeQuery.isError ? (
              <p className="leave-panel-note" role="status">
                Employee status could not be confirmed. Approval is unavailable
                until the employee record loads.
              </p>
            ) : null}
            {staffRole &&
            employeeQuery.isSuccess &&
            employeeQuery.data.status !== "ACTIVE" &&
            leave.status === "PENDING" ? (
              <p className="leave-panel-note" role="status">
                Inactive employees' requests cannot be approved.
              </p>
            ) : null}
            <div className="leave-detail-actions">
              {canReviewLeave(leave.status) &&
              staffRole &&
              employeeQuery.isSuccess &&
              employeeQuery.data.status === "ACTIVE" ? (
                <Button type="button" onClick={() => onAction("approve")}>
                  Approve
                </Button>
              ) : null}
              {canReviewLeave(leave.status) && staffRole ? (
                <Button
                  type="button"
                  variant="danger"
                  onClick={() => onAction("reject")}
                >
                  Reject
                </Button>
              ) : null}
              {canCancel ? (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => onAction("cancel")}
                >
                  Cancel request
                </Button>
              ) : null}
            </div>

            <Card className="leave-history-card">
              <CardHeader>
                <CardTitle>Status history</CardTitle>
              </CardHeader>
              <CardContent>
                {historyQuery.isPending ? (
                  <div
                    className="table-loading"
                    role="status"
                    aria-label="Loading leave history"
                  >
                    <Skeleton />
                    <Skeleton />
                  </div>
                ) : historyQuery.isError ? (
                  <ErrorState
                    title="Unable to load status history"
                    description={historyQuery.error.message}
                    onRetry={() => void historyQuery.refetch()}
                  />
                ) : historyQuery.data.content.length === 0 ? (
                  <EmptyState
                    icon={Clock3}
                    title="No status history"
                    description="No history entries were returned for this request."
                  />
                ) : (
                  <>
                    <ol className="leave-history-list">
                      {historyQuery.data.content.map((item) => (
                        <li key={item.id}>
                          <span className="leave-history-list__icon">
                            {item.action === "SUBMITTED" ? (
                              <CalendarDays size={15} aria-hidden="true" />
                            ) : (
                              <UserRound size={15} aria-hidden="true" />
                            )}
                          </span>
                          <div>
                            <strong>{item.action.replaceAll("_", " ")}</strong>
                            <span>
                              {item.previousStatus
                                ? `${item.previousStatus} to ${item.newStatus}`
                                : `Request submitted as ${item.newStatus}`}
                            </span>
                            {item.comment ? <p>{item.comment}</p> : null}
                            <small>
                              {new Date(item.actionAt).toLocaleString()}
                            </small>
                          </div>
                        </li>
                      ))}
                    </ol>
                    {historyQuery.data.totalPages > 1 ? (
                      <Pagination
                        page={historyQuery.data.pageNumber}
                        totalPages={historyQuery.data.totalPages}
                        onPageChange={setHistoryPage}
                      />
                    ) : null}
                  </>
                )}
              </CardContent>
            </Card>
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
