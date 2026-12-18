import {
  AxiosHeaders,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../services/api/api-client";
import {
  downloadReport,
  getAttendanceReport,
  getLeaveReport,
} from "./reporting-api";

let requests: InternalAxiosRequestConfig[];
let originalAdapter: AxiosAdapter;

beforeEach(() => {
  requests = [];
  originalAdapter = apiClient.defaults.adapter as AxiosAdapter;
  apiClient.defaults.adapter = async (config) => {
    requests.push(config);
    const data =
      config.responseType === "blob"
        ? new Blob(["report"], { type: "text/csv" })
        : {
            success: true,
            message: "OK",
            data: { page: { content: [], totalElements: 0 } },
            timestamp: "2026-03-10T08:00:00Z",
          };
    return {
      data,
      status: 200,
      statusText: "OK",
      headers: new AxiosHeaders({
        "content-disposition": 'attachment; filename="leave report.csv"',
      }),
      config,
    };
  };
});

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("reporting API services", () => {
  it("adds the fixed grouping contract for attendance and leave summaries", async () => {
    await getAttendanceReport({ from: "2026-03-01", to: "2026-03-31" });
    await getLeaveReport({ from: "2026-03-01", to: "2026-03-31" });

    expect(requests[0]?.url).toBe("/reporting/attendance/summary");
    expect(requests[0]?.params).toMatchObject({
      from: "2026-03-01",
      to: "2026-03-31",
      groupBy: "day",
    });
    expect(requests[1]?.url).toBe("/reporting/leave/summary");
    expect(requests[1]?.params).toMatchObject({
      from: "2026-03-01",
      to: "2026-03-31",
      groupBy: "status",
    });
  });

  it("downloads a sanitized filename before revoking its object URL", async () => {
    vi.useFakeTimers();
    const objectUrl = "blob:test-report";
    const createObjectUrl = vi
      .spyOn(URL, "createObjectURL")
      .mockReturnValue(objectUrl);
    const revokeObjectUrl = vi.spyOn(URL, "revokeObjectURL");
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);

    const result = await downloadReport("leave-requests", "csv", {
      from: "2026-03-01",
      to: "2026-03-31",
    });

    expect(requests[0]?.url).toBe("/reporting/exports/leave-requests");
    expect(requests[0]?.params).toMatchObject({
      from: "2026-03-01",
      to: "2026-03-31",
      format: "csv",
    });
    expect(requests[0]?.timeout).toBe(60_000);
    expect(result.filename).toBe("leave_report.csv");
    expect(createObjectUrl).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(revokeObjectUrl).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(revokeObjectUrl).toHaveBeenCalledWith(objectUrl);
  });

  it.each([
    ["workforce-summary", false],
    ["employee-directory", false],
    ["leave-pending", false],
    ["joining-trend", true],
    ["attendance-records", true],
    ["attendance-monthly", true],
    ["leave-requests", true],
    ["leave-employees", true],
    ["leave-upcoming", true],
  ] as const)(
    "sends the supported date filters for %s in both formats",
    async (reportType, usesDates) => {
      vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:test-report");
      vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
      vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
        () => undefined,
      );

      for (const format of ["csv", "xlsx"] as const) {
        await downloadReport(reportType, format, {
          from: "2026-03-01",
          to: "2026-03-31",
          departmentId: "department",
        });
        const request = requests.at(-1);
        expect(request?.url).toBe(`/reporting/exports/${reportType}`);
        expect(request?.params).toEqual({
          departmentId: "department",
          ...(usesDates ? { from: "2026-03-01", to: "2026-03-31" } : {}),
          format,
        });
        expect(request?.responseType).toBe("blob");
      }
    },
  );
});
