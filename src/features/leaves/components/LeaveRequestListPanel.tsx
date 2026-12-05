import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../../components/ui/Card";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ErrorState } from "../../../components/ui/ErrorState";
import { Pagination } from "../../../components/ui/Pagination";
import { Skeleton } from "../../../components/ui/Skeleton";
import { useToast } from "../../../components/ui/Toast";
import { queryKeys } from "../../../services/query/query-keys";
import { ApiError } from "../../../services/api/ApiError";
import { getMyCompany } from "../../companies/companies-api";
import { UserRole } from "../../../types/auth";
import type { LeaveView } from "../../../types/api";
import { useAuth } from "../../auth/AuthProvider";
import {
  useLeaveAction,
  useLeaveRequestList,
  type LeaveRequestScope,
} from "../leave-query";
import {
  canCancelLeave,
  type LeaveAction,
  getCompanyDate,
} from "../leave-utils";
import { LeaveActionDialog } from "./LeaveActionDialog";
import { LeaveDetailsDialog } from "./LeaveDetailsDialog";
import { LeaveRequestsTable, type LeaveSortField } from "./LeaveRequestsTable";

interface LeaveRequestListPanelProps {
  scope: LeaveRequestScope;
  employeeId?: string;
  title: string;
  description: string;
  emptyTitle: string;
  emptyDescription: string;
}

export function LeaveRequestListPanel({
  scope,
  employeeId = "",
  title,
  description,
  emptyTitle,
  emptyDescription,
}: LeaveRequestListPanelProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const [pageState, setPageState] = useState({ employeeId, page: 0 });
  const page = pageState.employeeId === employeeId ? pageState.page : 0;
  const [sort, setSort] = useState(
    scope === "pending" ? "createdAt,asc" : "createdAt,desc",
  );
  const [selectedState, setSelectedState] = useState<{
    employeeId: string;
    leave: LeaveView | null;
  }>({ employeeId, leave: null });
  const selectedLeave =
    selectedState.employeeId === employeeId ? selectedState.leave : null;
  const [action, setAction] = useState<LeaveAction | null>(null);
  const params = { page, size: 20, sort };
  const leaveQuery = useLeaveRequestList(scope, employeeId, params);
  const hasApprovedLeave =
    leaveQuery.data?.content.some((leave) => leave.status === "APPROVED") ??
    false;
  const companyQuery = useQuery({
    queryKey: queryKeys.company.current,
    queryFn: ({ signal }) => getMyCompany(signal),
    enabled: hasApprovedLeave,
  });
  const actionMutation = useLeaveAction();
  const companyDate =
    companyQuery.data && hasApprovedLeave
      ? getCompanyDate(companyQuery.data.timeZoneId)
      : null;

  function setPage(nextPage: number) {
    setPageState({ employeeId, page: nextPage });
  }

  function setSelectedLeave(leave: LeaveView | null) {
    setSelectedState({ employeeId, leave });
  }
  function handleSort(field: LeaveSortField) {
    const [currentField, direction] = sort.split(",");
    setSort(
      `${field},${currentField === field && direction === "asc" ? "desc" : "asc"}`,
    );
    setPage(0);
  }

  function openAction(nextAction: LeaveAction) {
    actionMutation.reset();
    setAction(nextAction);
  }

  async function submitAction(comment: string) {
    if (!selectedLeave || !action) return;
    try {
      await actionMutation.mutateAsync({
        id: selectedLeave.id,
        action,
        comment,
      });
      toast({
        title:
          action === "approve"
            ? "Leave request approved"
            : action === "reject"
              ? "Leave request rejected"
              : "Leave request cancelled",
      });
      setAction(null);
      setSelectedLeave(null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        toast({
          title: "Request changed",
          description:
            "The request state changed before this action completed. The list is being refreshed.",
        });
      }
    }
  }

  const isEmployee = user?.role === UserRole.Employee;
  const canCancelSelected =
    selectedLeave !== null &&
    canCancelLeave(
      selectedLeave.status,
      selectedLeave.startDate,
      companyDate,
    ) &&
    (isEmployee ? scope === "mine" : scope !== "mine");

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          {scope === "employee" && !employeeId ? (
            <EmptyState
              icon={CalendarDays}
              title="Select an employee"
              description="Choose an employee within your backend-authorized scope to view their leave records."
            />
          ) : leaveQuery.isPending ? (
            <div
              className="table-loading"
              role="status"
              aria-label={`Loading ${title.toLowerCase()}`}
            >
              <Skeleton />
              <Skeleton />
              <Skeleton />
            </div>
          ) : leaveQuery.isError ? (
            <ErrorState
              title="Unable to load leave requests"
              description={leaveQuery.error.message}
              onRetry={() => void leaveQuery.refetch()}
            />
          ) : !leaveQuery.data ? (
            <EmptyState
              icon={CalendarDays}
              title={emptyTitle}
              description={emptyDescription}
            />
          ) : leaveQuery.data.content.length === 0 ? (
            <EmptyState
              icon={CalendarDays}
              title={emptyTitle}
              description={emptyDescription}
            />
          ) : (
            <>
              <LeaveRequestsTable
                rows={leaveQuery.data.content}
                caption={title}
                sort={sort}
                onSort={handleSort}
                onOpenDetails={setSelectedLeave}
              />
              {leaveQuery.data.totalPages > 1 ? (
                <Pagination
                  page={leaveQuery.data.pageNumber}
                  totalPages={leaveQuery.data.totalPages}
                  onPageChange={setPage}
                />
              ) : null}
            </>
          )}
        </CardContent>
      </Card>

      <LeaveDetailsDialog
        leave={selectedLeave}
        open={selectedLeave !== null && action === null}
        onOpenChange={(open) => {
          if (!open) setSelectedLeave(null);
        }}
        canCancel={canCancelSelected}
        onAction={openAction}
      />
      {selectedLeave && action ? (
        <LeaveActionDialog
          key={`${selectedLeave.id}-${action}`}
          action={action}
          leave={selectedLeave}
          open
          onOpenChange={(open) => {
            if (!open) setAction(null);
          }}
          onSubmit={submitAction}
          error={
            actionMutation.isError ? actionMutation.error.message : undefined
          }
          isPending={actionMutation.isPending}
        />
      ) : null}
    </>
  );
}
