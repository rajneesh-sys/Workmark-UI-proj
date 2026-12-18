import { apiClient } from "../../services/api/api-client";
import type {
  ApiResponse,
  AttendanceReportGroup,
  JoiningTrendReport,
  LeaveReportGroup,
  PageResponse,
  PendingLeaveReport,
  ReportingPage,
  UpcomingLeaveReport,
  WorkforceReport,
} from "../../types/api";

const exportRequestTimeoutMs = 60_000;

export interface ReportingFilters {
  page?: number;
  size?: number;
  from?: string;
  to?: string;
  groupBy?: string;
  attendanceStatus?: string;
  leaveType?: string;
  employeeId?: string;
  departmentId?: string;
  employmentStatus?: string;
  sort?: string;
}

export async function getWorkforceReport(
  params: ReportingFilters,
  signal?: AbortSignal,
) {
  const response = await apiClient.get<ApiResponse<WorkforceReport>>(
    "/reporting/workforce/summary",
    { params, ...(signal ? { signal } : {}) },
  );
  return response.data.data;
}

export async function getJoiningTrend(
  params: ReportingFilters,
  signal?: AbortSignal,
): Promise<ReportingPage<JoiningTrendReport>> {
  const response = await apiClient.get<
    ApiResponse<{ page: PageResponse<JoiningTrendReport> }>
  >("/reporting/workforce/joining-trend", {
    params,
    ...(signal ? { signal } : {}),
  });
  return response.data.data.page;
}

export async function getAttendanceReport(
  params: ReportingFilters,
  signal?: AbortSignal,
): Promise<ReportingPage<AttendanceReportGroup>> {
  const response = await apiClient.get<
    ApiResponse<{ page: PageResponse<AttendanceReportGroup> }>
  >("/reporting/attendance/summary", {
    params: { ...params, groupBy: "day" },
    ...(signal ? { signal } : {}),
  });
  return response.data.data.page;
}

export async function getLeaveReport(
  params: ReportingFilters,
  signal?: AbortSignal,
): Promise<ReportingPage<LeaveReportGroup>> {
  const response = await apiClient.get<
    ApiResponse<{ page: PageResponse<LeaveReportGroup> }>
  >("/reporting/leave/summary", {
    params: { ...params, groupBy: "status" },
    ...(signal ? { signal } : {}),
  });
  return response.data.data.page;
}

export async function getUpcomingLeave(
  params: ReportingFilters,
  signal?: AbortSignal,
): Promise<UpcomingLeaveReport> {
  const response = await apiClient.get<ApiResponse<UpcomingLeaveReport>>(
    "/reporting/leave/upcoming",
    { params, ...(signal ? { signal } : {}) },
  );
  return response.data.data;
}

export async function getPendingLeave(
  params: ReportingFilters,
  signal?: AbortSignal,
): Promise<PendingLeaveReport> {
  const response = await apiClient.get<ApiResponse<PendingLeaveReport>>(
    "/reporting/leave/pending",
    { params, ...(signal ? { signal } : {}) },
  );
  return response.data.data;
}

export type ExportReportType =
  | "workforce-summary"
  | "employee-directory"
  | "joining-trend"
  | "attendance-records"
  | "attendance-monthly"
  | "leave-requests"
  | "leave-employees"
  | "leave-upcoming"
  | "leave-pending";

const exportDateRange: Record<ExportReportType, boolean> = {
  "workforce-summary": false,
  "employee-directory": false,
  "joining-trend": true,
  "attendance-records": true,
  "attendance-monthly": true,
  "leave-requests": true,
  "leave-employees": true,
  "leave-upcoming": true,
  "leave-pending": false,
};

export function exportRequiresDateRange(reportType: ExportReportType): boolean {
  return exportDateRange[reportType];
}

export async function downloadReport(
  reportType: ExportReportType,
  format: "csv" | "xlsx",
  params: ReportingFilters,
): Promise<{ filename: string }> {
  const { from, to, ...otherFilters } = params;
  const response = await apiClient.get<Blob>(
    `/reporting/exports/${encodeURIComponent(reportType)}`,
    {
      params: {
        ...otherFilters,
        ...(exportRequiresDateRange(reportType) ? { from, to } : {}),
        format,
      },
      responseType: "blob",
      timeout: exportRequestTimeoutMs,
      headers: {
        Accept:
          format === "csv"
            ? "text/csv"
            : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      },
    },
  );
  const filename = safeFilename(
    response.headers["content-disposition"],
    `workmark-${reportType}.${format}`,
  );
  const objectUrl = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = objectUrl;
  link.download = filename;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(objectUrl);
  return { filename };
}

function safeFilename(header: unknown, fallback: string): string {
  if (typeof header !== "string") return fallback;
  const match = /filename="([^"]+)"/i.exec(header);
  const candidate = match?.[1]?.replace(/[^a-zA-Z0-9._-]/g, "_");
  return candidate && candidate.length <= 120 ? candidate : fallback;
}
