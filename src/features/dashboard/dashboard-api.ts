import { apiClient } from "../../services/api/api-client";
import type {
  ApiResponse,
  AttendanceView,
  LeaveBalanceView,
  LeaveView,
  PageResponse,
} from "../../types/api";

export interface RecordListParams {
  page: number;
  size: number;
}

export async function listMyLeaves(
  params: RecordListParams,
  signal?: AbortSignal,
): Promise<PageResponse<LeaveView>> {
  const response = await apiClient.get<ApiResponse<PageResponse<LeaveView>>>(
    "/leaves/mine",
    { params, ...(signal ? { signal } : {}) },
  );
  return response.data.data;
}

export async function listMyLeaveBalances(
  signal?: AbortSignal,
): Promise<LeaveBalanceView[]> {
  const response = await apiClient.get<ApiResponse<LeaveBalanceView[]>>(
    "/leaves/balances/mine",
    signal ? { signal } : {},
  );
  return response.data.data;
}

export async function listPendingLeaves(
  params: RecordListParams,
  signal?: AbortSignal,
): Promise<PageResponse<LeaveView>> {
  const response = await apiClient.get<ApiResponse<PageResponse<LeaveView>>>(
    "/leaves/pending",
    { params, ...(signal ? { signal } : {}) },
  );
  return response.data.data;
}

export async function listMyAttendance(
  params: RecordListParams & { from: string; to: string },
  signal?: AbortSignal,
): Promise<PageResponse<AttendanceView>> {
  const response = await apiClient.get<
    ApiResponse<PageResponse<AttendanceView>>
  >("/attendance/mine", { params, ...(signal ? { signal } : {}) });
  return response.data.data;
}

export async function listDailyAttendance(
  params: RecordListParams & { date: string },
  signal?: AbortSignal,
): Promise<PageResponse<AttendanceView>> {
  const response = await apiClient.get<
    ApiResponse<PageResponse<AttendanceView>>
  >("/attendance/daily", { params, ...(signal ? { signal } : {}) });
  return response.data.data;
}
