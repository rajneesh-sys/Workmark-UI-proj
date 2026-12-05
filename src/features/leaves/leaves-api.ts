import { apiClient } from "../../services/api/api-client";
import type {
  ApiResponse,
  LeaveBalanceEntryView,
  LeaveBalanceTransactionRequest,
  LeaveBalanceView,
  LeavePolicyRequest,
  LeavePolicyView,
  LeaveStatusHistoryView,
  LeaveView,
  PageResponse,
} from "../../types/api";
import {
  leaveBalanceEntrySchema,
  leaveBalanceSchema,
  leaveHistorySchema,
  leavePolicySchema,
  leaveViewSchema,
  pageResponseSchema,
  readLeaveResponse,
} from "./leave-contracts";

export interface LeavePageParams {
  page: number;
  size: number;
  sort?: string;
}

export interface LeaveApplyRequest {
  employeeId?: string;
  leaveType: LeaveView["leaveType"];
  startDate: string;
  endDate: string;
  reason: string;
}

export interface LeaveActionRequest {
  comment: string;
}

export type LeaveReviewAction = "approve" | "reject";

export async function listMyLeaves(
  params: LeavePageParams,
  signal?: AbortSignal,
): Promise<PageResponse<LeaveView>> {
  const response = await apiClient.get<ApiResponse<unknown>>("/leaves/mine", {
    params,
    ...(signal ? { signal } : {}),
  });
  return readLeaveResponse(response.data, pageResponseSchema(leaveViewSchema));
}

export async function listEmployeeLeaves(
  employeeId: string,
  params: LeavePageParams,
  signal?: AbortSignal,
): Promise<PageResponse<LeaveView>> {
  const response = await apiClient.get<ApiResponse<unknown>>(
    `/leaves/employee/${encodeURIComponent(employeeId)}`,
    { params, ...(signal ? { signal } : {}) },
  );
  return readLeaveResponse(response.data, pageResponseSchema(leaveViewSchema));
}

export async function listPendingLeaves(
  params: LeavePageParams,
  signal?: AbortSignal,
): Promise<PageResponse<LeaveView>> {
  const response = await apiClient.get<ApiResponse<unknown>>(
    "/leaves/pending",
    { params, ...(signal ? { signal } : {}) },
  );
  return readLeaveResponse(response.data, pageResponseSchema(leaveViewSchema));
}

export async function getLeaveHistory(
  id: string,
  params: LeavePageParams,
  signal?: AbortSignal,
): Promise<PageResponse<LeaveStatusHistoryView>> {
  const response = await apiClient.get<ApiResponse<unknown>>(
    `/leaves/${encodeURIComponent(id)}/history`,
    { params, ...(signal ? { signal } : {}) },
  );
  return readLeaveResponse(
    response.data,
    pageResponseSchema(leaveHistorySchema),
  );
}

export async function applyForLeave(
  request: LeaveApplyRequest,
): Promise<LeaveView> {
  const response = await apiClient.post<ApiResponse<unknown>>(
    "/leaves",
    request,
  );
  return readLeaveResponse(response.data, leaveViewSchema);
}

export async function reviewLeave(
  id: string,
  action: LeaveReviewAction,
  request: LeaveActionRequest,
): Promise<LeaveView> {
  const response = await apiClient.post<ApiResponse<unknown>>(
    `/leaves/${encodeURIComponent(id)}/${action}`,
    request,
  );
  return readLeaveResponse(response.data, leaveViewSchema);
}

export async function cancelLeave(
  id: string,
  request: LeaveActionRequest,
): Promise<LeaveView> {
  const response = await apiClient.post<ApiResponse<unknown>>(
    `/leaves/${encodeURIComponent(id)}/cancel`,
    request,
  );
  return readLeaveResponse(response.data, leaveViewSchema);
}

export async function listLeavePolicies(
  signal?: AbortSignal,
): Promise<LeavePolicyView[]> {
  const response = await apiClient.get<ApiResponse<unknown>>(
    "/leaves/policies",
    signal ? { signal } : {},
  );
  return readLeaveResponse(response.data, leavePolicySchema.array());
}

export async function updateLeavePolicy(
  leaveType: LeaveView["leaveType"],
  request: LeavePolicyRequest,
): Promise<LeavePolicyView> {
  const response = await apiClient.put<ApiResponse<unknown>>(
    `/leaves/policies/${encodeURIComponent(leaveType)}`,
    request,
  );
  return readLeaveResponse(response.data, leavePolicySchema);
}

export async function listMyLeaveBalances(
  signal?: AbortSignal,
): Promise<LeaveBalanceView[]> {
  const response = await apiClient.get<ApiResponse<unknown>>(
    "/leaves/balances/mine",
    signal ? { signal } : {},
  );
  return readLeaveResponse(response.data, leaveBalanceSchema.array());
}

export async function listEmployeeLeaveBalances(
  employeeId: string,
  signal?: AbortSignal,
): Promise<LeaveBalanceView[]> {
  const response = await apiClient.get<ApiResponse<unknown>>(
    `/leaves/balances/${encodeURIComponent(employeeId)}`,
    signal ? { signal } : {},
  );
  return readLeaveResponse(response.data, leaveBalanceSchema.array());
}

export async function listEmployeeLeaveLedger(
  employeeId: string,
  params: LeavePageParams,
  signal?: AbortSignal,
): Promise<PageResponse<LeaveBalanceEntryView>> {
  const response = await apiClient.get<ApiResponse<unknown>>(
    `/leaves/balances/${encodeURIComponent(employeeId)}/ledger`,
    { params, ...(signal ? { signal } : {}) },
  );
  return readLeaveResponse(
    response.data,
    pageResponseSchema(leaveBalanceEntrySchema),
  );
}

export async function addLeaveBalanceTransaction(
  request: LeaveBalanceTransactionRequest,
): Promise<LeaveBalanceEntryView> {
  const response = await apiClient.post<ApiResponse<unknown>>(
    "/leaves/balances/transactions",
    request,
  );
  return readLeaveResponse(response.data, leaveBalanceEntrySchema);
}
