import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../../services/api/ApiError";
import { queryKeys } from "../../services/query/query-keys";
import type {
  LeaveBalanceTransactionRequest,
  LeavePolicyRequest,
  LeaveView,
} from "../../types/api";
import {
  addLeaveBalanceTransaction,
  applyForLeave,
  cancelLeave,
  getLeaveHistory,
  listEmployeeLeaveBalances,
  listEmployeeLeaveLedger,
  listEmployeeLeaves,
  listLeavePolicies,
  listMyLeaveBalances,
  listMyLeaves,
  listPendingLeaves,
  reviewLeave,
  updateLeavePolicy,
  type LeaveActionRequest,
  type LeaveApplyRequest,
  type LeavePageParams,
  type LeaveReviewAction,
} from "./leaves-api";

export type LeaveRequestScope = "mine" | "pending" | "employee";

export function useLeaveRequestList(
  scope: LeaveRequestScope,
  employeeId: string,
  params: LeavePageParams,
) {
  const filters = { scope, ...params };
  const queryFilters: Readonly<Record<string, string | number | undefined>> = {
    page: params.page,
    size: params.size,
    sort: params.sort,
  };
  return useQuery({
    queryKey:
      scope === "pending"
        ? queryKeys.leave.pending(queryFilters)
        : scope === "employee"
          ? queryKeys.leave.employeeList(employeeId, queryFilters)
          : queryKeys.leave.list(filters),
    queryFn: ({ signal }) => {
      if (scope === "mine") return listMyLeaves(params, signal);
      if (scope === "pending") return listPendingLeaves(params, signal);
      if (!employeeId) throw new Error("Select an employee to view requests.");
      return listEmployeeLeaves(employeeId, params, signal);
    },
    enabled: scope !== "employee" || Boolean(employeeId),
  });
}

export function useLeaveHistory(id: string, page: number) {
  const params = { page, size: 20, sort: "actionAt,desc" };
  return useQuery({
    queryKey: queryKeys.leave.history(id, params),
    queryFn: ({ signal }) => getLeaveHistory(id, params, signal),
    enabled: Boolean(id),
  });
}

export function useMyLeaveBalances() {
  return useQuery({
    queryKey: queryKeys.leave.myBalances,
    queryFn: ({ signal }) => listMyLeaveBalances(signal),
  });
}

export function useEmployeeLeaveBalances(employeeId: string) {
  return useQuery({
    queryKey: queryKeys.leave.balances(employeeId),
    queryFn: ({ signal }) => listEmployeeLeaveBalances(employeeId, signal),
    enabled: Boolean(employeeId),
  });
}

export function useEmployeeLeaveLedger(employeeId: string, page: number) {
  const params = { page, size: 20 };
  return useQuery({
    queryKey: queryKeys.leave.ledger(employeeId, params),
    queryFn: ({ signal }) =>
      listEmployeeLeaveLedger(employeeId, params, signal),
    enabled: Boolean(employeeId),
  });
}

export function useLeavePolicies() {
  return useQuery({
    queryKey: queryKeys.leave.policies,
    queryFn: ({ signal }) => listLeavePolicies(signal),
  });
}

function useLeaveMutation<TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
) {
  const queryClient = useQueryClient();
  const invalidateLeaveData = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.leave.all });

  return useMutation({
    mutationFn,
    onSuccess: invalidateLeaveData,
    onError: (error) =>
      error instanceof ApiError && error.status === 409
        ? invalidateLeaveData()
        : undefined,
  });
}

export function useApplyLeave() {
  return useLeaveMutation((request: LeaveApplyRequest) =>
    applyForLeave(request),
  );
}

export interface LeaveActionVariables {
  id: string;
  action: LeaveReviewAction | "cancel";
  comment: string;
}

export function useLeaveAction() {
  return useLeaveMutation(({ id, action, comment }: LeaveActionVariables) =>
    action === "cancel"
      ? cancelLeave(id, { comment })
      : reviewLeave(id, action, { comment } satisfies LeaveActionRequest),
  );
}

export interface UpdatePolicyVariables {
  leaveType: LeaveView["leaveType"];
  request: LeavePolicyRequest;
}

export function useUpdateLeavePolicy() {
  return useLeaveMutation(({ leaveType, request }: UpdatePolicyVariables) =>
    updateLeavePolicy(leaveType, request),
  );
}

export function useAddLeaveBalanceTransaction() {
  return useLeaveMutation((request: LeaveBalanceTransactionRequest) =>
    addLeaveBalanceTransaction(request),
  );
}
