import { useQuery } from "@tanstack/react-query";
import { queryKeys } from "../../services/query/query-keys";
import {
  getAttendanceReport,
  getJoiningTrend,
  getLeaveReport,
  getPendingLeave,
  getUpcomingLeave,
  getWorkforceReport,
  type ReportingFilters,
} from "./reporting-api";

function filtersKey(params: ReportingFilters) {
  return params as Readonly<Record<string, string | number | undefined>>;
}

export function useWorkforceReport(params: ReportingFilters, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.reporting.workforce(filtersKey(params)),
    queryFn: ({ signal }) => getWorkforceReport(params, signal),
    enabled,
  });
}

export function useJoiningTrend(params: ReportingFilters, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.reporting.joining(filtersKey(params)),
    queryFn: ({ signal }) => getJoiningTrend(params, signal),
    enabled,
  });
}

export function useAttendanceReport(
  params: ReportingFilters,
  enabled: boolean,
) {
  return useQuery({
    queryKey: queryKeys.reporting.attendance(filtersKey(params)),
    queryFn: ({ signal }) => getAttendanceReport(params, signal),
    enabled,
  });
}

export function useLeaveReport(params: ReportingFilters, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.reporting.leave(filtersKey(params)),
    queryFn: ({ signal }) => getLeaveReport(params, signal),
    enabled,
  });
}

export function useUpcomingLeave(params: ReportingFilters, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.reporting.upcoming(filtersKey(params)),
    queryFn: ({ signal }) => getUpcomingLeave(params, signal),
    enabled,
  });
}

export function usePendingLeave(params: ReportingFilters, enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.reporting.pending(filtersKey(params)),
    queryFn: ({ signal }) => getPendingLeave(params, signal),
    enabled,
  });
}
