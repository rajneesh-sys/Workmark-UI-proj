import { apiClient } from "../../services/api/api-client";
import type {
  ApiResponse,
  AttendanceCorrectionRequest,
  AttendanceCorrectionView,
  AttendanceSummary,
  AttendanceView,
  PageResponse,
} from "../../types/api";
import {
  attendanceCorrectionViewSchema,
  attendancePageResponseSchema,
  attendanceSummarySchema,
  attendanceViewSchema,
  readAttendanceResponse,
} from "./attendance-contracts";

export interface AttendancePageParams {
  page: number;
  size: number;
  sort?: string;
}

export interface AttendanceDateRange extends AttendancePageParams {
  from: string;
  to: string;
}

export interface AttendanceDailyParams extends AttendancePageParams {
  date: string;
}

export interface AttendanceEmployeeParams extends AttendanceDateRange {
  employeeId: string;
}

export interface AttendanceSummaryParams {
  employeeId: string;
  year: number;
  month: number;
}

export interface AttendanceActionRequest {
  employeeId?: string;
}

export async function getOpenAttendance(
  employeeId?: string,
  signal?: AbortSignal,
): Promise<AttendanceView | null> {
  const response = await apiClient.get<ApiResponse<unknown>>(
    "/attendance/open",
    {
      ...(employeeId ? { params: { employeeId } } : {}),
      ...(signal ? { signal } : {}),
    },
  );
  return readAttendanceResponse(response.data, attendanceViewSchema.nullable());
}

export async function listMyAttendance(
  params: AttendanceDateRange,
  signal?: AbortSignal,
): Promise<PageResponse<AttendanceView>> {
  const response = await apiClient.get<ApiResponse<unknown>>(
    "/attendance/mine",
    { params, ...(signal ? { signal } : {}) },
  );
  return readAttendanceResponse(
    response.data,
    attendancePageResponseSchema(attendanceViewSchema),
  );
}

export async function listDailyAttendance(
  params: AttendanceDailyParams,
  signal?: AbortSignal,
): Promise<PageResponse<AttendanceView>> {
  const response = await apiClient.get<ApiResponse<unknown>>(
    "/attendance/daily",
    { params, ...(signal ? { signal } : {}) },
  );
  return readAttendanceResponse(
    response.data,
    attendancePageResponseSchema(attendanceViewSchema),
  );
}

export async function listEmployeeAttendance(
  params: AttendanceEmployeeParams,
  signal?: AbortSignal,
): Promise<PageResponse<AttendanceView>> {
  const response = await apiClient.get<ApiResponse<unknown>>(
    "/attendance/employee",
    { params, ...(signal ? { signal } : {}) },
  );
  return readAttendanceResponse(
    response.data,
    attendancePageResponseSchema(attendanceViewSchema),
  );
}

export async function getMonthlyAttendanceSummary(
  params: AttendanceSummaryParams,
  signal?: AbortSignal,
): Promise<AttendanceSummary> {
  const response = await apiClient.get<ApiResponse<unknown>>(
    "/attendance/summary/monthly",
    { params, ...(signal ? { signal } : {}) },
  );
  return readAttendanceResponse(response.data, attendanceSummarySchema);
}

export async function checkIn(
  request?: AttendanceActionRequest,
): Promise<AttendanceView> {
  const response = request
    ? await apiClient.post<ApiResponse<unknown>>(
        "/attendance/check-in",
        request,
      )
    : await apiClient.post<ApiResponse<unknown>>("/attendance/check-in");
  return readAttendanceResponse(response.data, attendanceViewSchema);
}

export async function checkOut(
  request?: AttendanceActionRequest,
): Promise<AttendanceView> {
  const response = request
    ? await apiClient.post<ApiResponse<unknown>>(
        "/attendance/check-out",
        request,
      )
    : await apiClient.post<ApiResponse<unknown>>("/attendance/check-out");
  return readAttendanceResponse(response.data, attendanceViewSchema);
}

export async function correctAttendance(
  attendanceId: string,
  request: AttendanceCorrectionRequest,
): Promise<AttendanceView> {
  const response = await apiClient.post<ApiResponse<unknown>>(
    `/attendance/${encodeURIComponent(attendanceId)}/corrections`,
    request,
  );
  return readAttendanceResponse(response.data, attendanceViewSchema);
}

export async function listAttendanceCorrections(
  attendanceId: string,
  params: AttendancePageParams,
  signal?: AbortSignal,
): Promise<PageResponse<AttendanceCorrectionView>> {
  const response = await apiClient.get<ApiResponse<unknown>>(
    `/attendance/${encodeURIComponent(attendanceId)}/corrections`,
    { params, ...(signal ? { signal } : {}) },
  );
  return readAttendanceResponse(
    response.data,
    attendancePageResponseSchema(attendanceCorrectionViewSchema),
  );
}
