import {
  AxiosHeaders,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "axios";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { apiClient } from "../../services/api/api-client";
import type {
  EmployeeRequest,
  EmployeeView,
  PageResponse,
} from "../../types/api";
import {
  createEmployee,
  listEmployees,
  updateEmployee,
  updateEmployeeStatus,
} from "./employees-api";

const employee: EmployeeView = {
  id: "employee-1",
  companyId: "company-1",
  employeeCode: "WM-001",
  firstName: "Morgan",
  lastName: "Reed",
  email: "morgan@example.test",
  phone: null,
  departmentId: null,
  managerId: null,
  designation: "Analyst",
  joiningDate: "2025-02-01",
  status: "ACTIVE",
};

const request: EmployeeRequest = {
  employeeCode: employee.employeeCode,
  firstName: employee.firstName,
  lastName: employee.lastName,
  email: employee.email,
  phone: null,
  departmentId: null,
  managerId: null,
  designation: employee.designation,
  joiningDate: employee.joiningDate,
};

const page: PageResponse<EmployeeView> = {
  content: [employee],
  pageNumber: 1,
  pageSize: 20,
  totalElements: 21,
  totalPages: 2,
  first: false,
  last: false,
};

let requests: InternalAxiosRequestConfig[];
let originalAdapter: AxiosAdapter;

beforeEach(() => {
  requests = [];
  originalAdapter = apiClient.defaults.adapter as AxiosAdapter;
  apiClient.defaults.adapter = async (config) => {
    requests.push(config);
    return {
      data: {
        success: true,
        message: "OK",
        data:
          config.url === "/employees" && config.method === "get"
            ? page
            : employee,
        timestamp: "2026-01-01T00:00:00Z",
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

describe("employee API service", () => {
  it("uses only the supported search, pagination, and sort parameters", async () => {
    await expect(
      listEmployees({
        page: 1,
        size: 20,
        sort: "lastName,asc",
        search: "Morgan",
      }),
    ).resolves.toEqual(page);

    expect(requests[0]?.url).toBe("/employees");
    expect(requests[0]?.params).toEqual({
      page: 1,
      size: 20,
      sort: "lastName,asc",
      search: "Morgan",
    });
    expect(requests[0]?.params).not.toHaveProperty("companyId");
    expect(requests[0]?.params).not.toHaveProperty("employeeId");
  });

  it("uses the audited create, update, and status routes and payloads", async () => {
    await createEmployee(request);
    await updateEmployee("employee-1", request);
    await updateEmployeeStatus("employee-1", "INACTIVE");

    expect(requests.map(({ method, url }) => [method, url])).toEqual([
      ["post", "/employees"],
      ["put", "/employees/employee-1"],
      ["patch", "/employees/employee-1/status"],
    ]);
    expect(JSON.parse(String(requests[0]?.data))).toEqual(request);
    expect(JSON.parse(String(requests[1]?.data))).toEqual(request);
    expect(requests[2]?.params).toEqual({ status: "INACTIVE" });
    expect(requests[2]?.data).toBeNull();
  });
});
