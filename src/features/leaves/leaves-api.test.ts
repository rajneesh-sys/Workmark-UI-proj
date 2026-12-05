import {
  AxiosHeaders,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "axios";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { apiClient } from "../../services/api/api-client";
import type {
  LeaveBalanceEntryView,
  LeaveBalanceView,
  LeavePolicyView,
  LeaveStatusHistoryView,
  LeaveView,
  PageResponse,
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
} from "./leaves-api";

const employeeId = "11111111-1111-4111-8111-111111111111";
const leaveId = "22222222-2222-4222-8222-222222222222";
const companyId = "33333333-3333-4333-8333-333333333333";
const actorId = "44444444-4444-4444-8444-444444444444";
const timestamp = "2026-01-01T00:00:00Z";
const leave: LeaveView = {
  id: leaveId,
  companyId,
  employeeId,
  leaveType: "CASUAL",
  startDate: "2026-02-01",
  endDate: "2026-02-01",
  numberOfDays: 1,
  reason: "Personal",
  status: "PENDING",
  approvedBy: null,
  createdAt: timestamp,
};
const emptyPage = <T>(): PageResponse<T> => ({
  content: [],
  pageNumber: 0,
  pageSize: 20,
  totalElements: 0,
  totalPages: 0,
  first: true,
  last: true,
});
const leavePage: PageResponse<LeaveView> = {
  ...emptyPage<LeaveView>(),
  content: [leave],
  totalElements: 1,
  totalPages: 1,
};
const history: LeaveStatusHistoryView = {
  id: actorId,
  leaveRequestId: leaveId,
  previousStatus: null,
  newStatus: "PENDING",
  actorId,
  action: "SUBMITTED",
  comment: "Personal",
  actionAt: timestamp,
};
const historyPage: PageResponse<LeaveStatusHistoryView> = {
  ...emptyPage<LeaveStatusHistoryView>(),
  content: [history],
  totalElements: 1,
  totalPages: 1,
};
const balance: LeaveBalanceView = {
  employeeId,
  leaveType: "CASUAL",
  balanceDays: 8,
  annualAllocationDays: 12,
  carryForwardLimitDays: 2,
  carryForwardExpiryMonths: 0,
  allowNegativeBalance: false,
};
const policy: LeavePolicyView = {
  id: actorId,
  companyId,
  leaveType: "CASUAL",
  annualAllocationDays: 12,
  carryForwardLimitDays: 2,
  carryForwardExpiryMonths: 0,
  allowNegativeBalance: false,
  active: true,
};
const entry: LeaveBalanceEntryView = {
  id: actorId,
  employeeId,
  leaveType: "CASUAL",
  transactionType: "ALLOCATION",
  deltaDays: 12,
  leaveRequestId: null,
  actorId,
  reason: "Annual allocation",
  effectiveAt: timestamp,
  expiresAt: null,
};

let requests: InternalAxiosRequestConfig[];
let originalAdapter: AxiosAdapter;

beforeEach(() => {
  requests = [];
  originalAdapter = apiClient.defaults.adapter as AxiosAdapter;
  apiClient.defaults.adapter = async (config) => {
    requests.push(config);
    const url = config.url ?? "";
    let data: unknown = leave;
    if (
      url === "/leaves/mine" ||
      url === "/leaves/pending" ||
      url.startsWith("/leaves/employee/")
    ) {
      data = leavePage;
    } else if (url.endsWith("/history")) {
      data = historyPage;
    } else if (url === "/leaves/policies") {
      data = [policy];
    } else if (url.startsWith("/leaves/policies/") && config.method === "put") {
      data = policy;
    } else if (
      url === "/leaves/balances/mine" ||
      url === `/leaves/balances/${employeeId}`
    ) {
      data = [balance];
    } else if (url.endsWith("/ledger")) {
      data = { ...emptyPage<LeaveBalanceEntryView>(), content: [entry] };
    } else if (url === "/leaves/balances/transactions") {
      data = entry;
    }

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

describe("leave API service", () => {
  it("uses the audited request, list, action, history, policy, balance, and ledger routes", async () => {
    const pageParams = { page: 0, size: 20, sort: "createdAt,desc" };
    const application = {
      leaveType: "CASUAL" as const,
      startDate: "2026-02-01",
      endDate: "2026-02-01",
      reason: "Personal",
    };

    await listMyLeaves(pageParams);
    await listEmployeeLeaves(employeeId, pageParams);
    await listPendingLeaves(pageParams);
    await getLeaveHistory(leaveId, pageParams);
    await applyForLeave(application);
    await reviewLeave(leaveId, "approve", { comment: "Approved" });
    await reviewLeave(leaveId, "reject", { comment: "Rejected" });
    await cancelLeave(leaveId, { comment: "Cancelled" });
    await listLeavePolicies();
    await updateLeavePolicy("CASUAL", {
      annualAllocationDays: 12,
      carryForwardLimitDays: 2,
      carryForwardExpiryMonths: 0,
      allowNegativeBalance: false,
      active: true,
    });
    await listMyLeaveBalances();
    await listEmployeeLeaveBalances(employeeId);
    await listEmployeeLeaveLedger(employeeId, pageParams);
    await addLeaveBalanceTransaction({
      employeeId,
      leaveType: "CASUAL",
      transactionType: "ALLOCATION",
      deltaDays: 12,
      reason: "Annual allocation",
    });

    expect(requests.map(({ method, url }) => [method, url])).toEqual([
      ["get", "/leaves/mine"],
      ["get", `/leaves/employee/${employeeId}`],
      ["get", "/leaves/pending"],
      ["get", `/leaves/${leaveId}/history`],
      ["post", "/leaves"],
      ["post", `/leaves/${leaveId}/approve`],
      ["post", `/leaves/${leaveId}/reject`],
      ["post", `/leaves/${leaveId}/cancel`],
      ["get", "/leaves/policies"],
      ["put", "/leaves/policies/CASUAL"],
      ["get", "/leaves/balances/mine"],
      ["get", `/leaves/balances/${employeeId}`],
      ["get", `/leaves/balances/${employeeId}/ledger`],
      ["post", "/leaves/balances/transactions"],
    ]);
    expect(requests[0]?.params).toEqual(pageParams);
    expect(requests[4]?.data).toBe(JSON.stringify(application));
    expect(JSON.parse(String(requests[5]?.data))).toEqual({
      comment: "Approved",
    });
    expect(JSON.parse(String(requests[13]?.data))).toEqual({
      employeeId,
      leaveType: "CASUAL",
      transactionType: "ALLOCATION",
      deltaDays: 12,
      reason: "Annual allocation",
    });
    expect(
      requests.every(
        ({ params }) =>
          !params || (!("companyId" in params) && !("tenantId" in params)),
      ),
    ).toBe(true);
  });

  it("rejects malformed success payloads without exposing response details", async () => {
    apiClient.defaults.adapter = async (config) => ({
      data: {
        success: true,
        message: "Sensitive backend detail",
        data: { accessToken: "unexpected" },
        timestamp,
      },
      status: 200,
      statusText: "OK",
      headers: new AxiosHeaders(),
      config,
    });

    await expect(listLeavePolicies()).rejects.toThrow(
      "WorkMark returned an unexpected leave response. Please refresh and try again.",
    );
    await expect(listLeavePolicies()).rejects.not.toThrow(
      "Sensitive backend detail",
    );
  });
});
