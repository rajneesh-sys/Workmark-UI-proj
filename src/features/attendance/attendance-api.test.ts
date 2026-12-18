import {
  AxiosHeaders,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "axios";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { apiClient } from "../../services/api/api-client";
import {
  checkIn,
  correctAttendance,
  getOpenAttendance,
  listMyAttendance,
} from "./attendance-api";

const timestamp = "2026-03-10T08:00:00Z";
const attendance = {
  id: "11111111-1111-4111-8111-111111111111",
  companyId: "22222222-2222-4222-8222-222222222222",
  employeeId: "33333333-3333-4333-8333-333333333333",
  attendanceDate: "2026-03-10",
  checkInTime: timestamp,
  checkOutTime: null,
  totalWorkingMinutes: null,
  status: "PRESENT",
};

let requests: InternalAxiosRequestConfig[];
let originalAdapter: AxiosAdapter;

beforeEach(() => {
  requests = [];
  originalAdapter = apiClient.defaults.adapter as AxiosAdapter;
  apiClient.defaults.adapter = async (config) => {
    requests.push(config);
    const data =
      config.url === "/attendance/mine"
        ? {
            content: [attendance],
            pageNumber: 0,
            pageSize: 20,
            totalElements: 1,
            totalPages: 1,
            first: true,
            last: true,
          }
        : attendance;
    return {
      data: {
        success: true,
        message: "OK",
        data,
        timestamp,
      },
      status: 200,
      statusText: "OK",
      headers: new AxiosHeaders(),
      config,
    };
  };
});

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
});

describe("attendance API services", () => {
  it("uses the self endpoint without an employee ID", async () => {
    await listMyAttendance({
      from: "2026-03-01",
      to: "2026-03-31",
      page: 0,
      size: 20,
    });

    expect(requests[0]?.url).toBe("/attendance/mine");
    expect(requests[0]?.params).toEqual({
      from: "2026-03-01",
      to: "2026-03-31",
      page: 0,
      size: 20,
    });
    expect(requests[0]?.params).not.toHaveProperty("employeeId");
  });

  it("calls check-in without a body for the authenticated employee", async () => {
    await checkIn();

    expect(requests[0]?.method).toBe("post");
    expect(requests[0]?.url).toBe("/attendance/check-in");
    expect(requests[0]?.data).toBeUndefined();
  });

  it("requests open attendance without an employee ID for self and scopes staff requests", async () => {
    expect(await getOpenAttendance()).toEqual(attendance);
    await getOpenAttendance(attendance.employeeId);
    expect(requests[0]?.url).toBe("/attendance/open");
    expect(requests[0]?.params).toBeUndefined();
    expect(requests[1]?.params).toEqual({ employeeId: attendance.employeeId });
  });

  it("sends the verified correction contract to the record-specific endpoint", async () => {
    const attendanceId = "44444444-4444-4444-8444-444444444444";
    const request = {
      attendanceDate: "2026-03-10",
      checkInTime: timestamp,
      checkOutTime: null,
      status: "PRESENT",
      reason: "Corrected after review",
    } as const;

    await correctAttendance(attendanceId, request);

    expect(requests[0]?.method).toBe("post");
    expect(requests[0]?.url).toBe(`/attendance/${attendanceId}/corrections`);
    expect(JSON.parse(String(requests[0]?.data))).toEqual(request);
  });
});
