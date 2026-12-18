import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../../services/api/ApiError";
import { queryKeys } from "../../services/query/query-keys";
import type { AttendanceCorrectionRequest } from "../../types/api";
import {
  checkIn,
  checkOut,
  correctAttendance,
  getOpenAttendance,
  getMonthlyAttendanceSummary,
  listAttendanceCorrections,
  listDailyAttendance,
  listEmployeeAttendance,
  listMyAttendance,
  type AttendanceDailyParams,
  type AttendanceDateRange,
  type AttendanceEmployeeParams,
  type AttendancePageParams,
  type AttendanceSummaryParams,
} from "./attendance-api";

export function useOpenAttendance(
  employeeId: string | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.attendance.open(employeeId),
    queryFn: ({ signal }) => getOpenAttendance(employeeId, signal),
    enabled,
  });
}

export function useMyAttendance(params: AttendanceDateRange, enabled = true) {
  const filters: Readonly<Record<string, string | number | undefined>> = {
    ...params,
  };
  return useQuery({
    queryKey: queryKeys.attendance.mine(filters),
    queryFn: ({ signal }) => listMyAttendance(params, signal),
    enabled,
  });
}

export function useDailyAttendance(
  params: AttendanceDailyParams,
  enabled = true,
) {
  const filters: Readonly<Record<string, string | number | undefined>> = {
    ...params,
  };
  return useQuery({
    queryKey: queryKeys.attendance.daily(filters),
    queryFn: ({ signal }) => listDailyAttendance(params, signal),
    enabled,
  });
}

export function useEmployeeAttendance(
  params: AttendanceEmployeeParams,
  enabled = true,
) {
  const filters: Readonly<Record<string, string | number | undefined>> = {
    ...params,
  };
  return useQuery({
    queryKey: queryKeys.attendance.employee(params.employeeId, filters),
    queryFn: ({ signal }) => listEmployeeAttendance(params, signal),
    enabled: enabled && Boolean(params.employeeId),
  });
}

export function useMonthlyAttendanceSummary(
  params: AttendanceSummaryParams,
  enabled = true,
) {
  return useQuery({
    queryKey: queryKeys.attendance.summary(
      params.employeeId,
      params.year,
      params.month,
    ),
    queryFn: ({ signal }) => getMonthlyAttendanceSummary(params, signal),
    enabled: enabled && Boolean(params.employeeId),
  });
}

export function useAttendanceCorrections(
  attendanceId: string,
  params: AttendancePageParams,
) {
  const filters: Readonly<Record<string, string | number | undefined>> = {
    ...params,
  };
  return useQuery({
    queryKey: queryKeys.attendance.corrections(attendanceId, filters),
    queryFn: ({ signal }) =>
      listAttendanceCorrections(attendanceId, params, signal),
    enabled: Boolean(attendanceId),
  });
}

function useAttendanceMutation<TData, TVariables>(
  mutationFn: (variables: TVariables) => Promise<TData>,
) {
  const queryClient = useQueryClient();
  const invalidateAttendance = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.attendance.all });

  return useMutation({
    mutationFn,
    retry: false,
    onSuccess: invalidateAttendance,
    onError: (error) =>
      error instanceof ApiError &&
      (error.status === 404 || error.status === 409)
        ? invalidateAttendance()
        : undefined,
  });
}

export function useCheckIn() {
  return useAttendanceMutation((employeeId: string | undefined) =>
    checkIn(employeeId ? { employeeId } : undefined),
  );
}

export function useCheckOut() {
  return useAttendanceMutation((employeeId: string | undefined) =>
    checkOut(employeeId ? { employeeId } : undefined),
  );
}

export interface CorrectAttendanceVariables {
  attendanceId: string;
  request: AttendanceCorrectionRequest;
}

export function useCorrectAttendance() {
  return useAttendanceMutation(
    ({ attendanceId, request }: CorrectAttendanceVariables) =>
      correctAttendance(attendanceId, request),
  );
}
