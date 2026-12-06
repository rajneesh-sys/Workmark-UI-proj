import { AxiosHeaders, type AxiosAdapter } from "axios";
import { afterEach, describe, expect, it } from "vitest";
import { apiClient } from "../../services/api/api-client";
import {
  getCompanyHistory,
  getPlatformCompany,
  getPlatformCompanySummary,
  listPlatformCompanies,
  resendCompanyAdminActivation,
  transitionCompany,
  updateCompanyStatus,
} from "./companies-api";

const companyId = "00000000-0000-0000-0000-000000000001";

afterEach(() => {
  delete apiClient.defaults.adapter;
  apiClient.defaults.baseURL = "http://localhost/api/v1";
});

describe("platform company API", () => {
  it("serializes the documented directory filters and repeatable sort parameters", async () => {
    apiClient.defaults.baseURL = "https://api.example.test/api/v1";
    const adapter: AxiosAdapter = async (config) => {
      const url = new URL(apiClient.getUri(config));
      expect(url.pathname).toBe("/api/v1/companies");
      expect(url.searchParams.get("search")).toBe("Northwind");
      expect(url.searchParams.get("status")).toBe("SUSPENDED");
      expect(url.searchParams.get("page")).toBe("2");
      expect(url.searchParams.get("size")).toBe("10");
      expect(url.searchParams.getAll("sort")).toEqual([
        "companyName,asc",
        "id,asc",
      ]);
      return {
        config,
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
        data: {
          success: true,
          message: "Companies",
          data: {
            content: [],
            pageNumber: 2,
            pageSize: 10,
            totalElements: 0,
            totalPages: 0,
            first: false,
            last: true,
          },
          timestamp: "2026-12-06T00:00:00Z",
        },
      };
    };
    apiClient.defaults.adapter = adapter;

    await expect(
      listPlatformCompanies({
        page: 2,
        size: 10,
        search: "Northwind",
        status: "SUSPENDED",
        sort: ["companyName,asc", "id,asc"],
      }),
    ).resolves.toMatchObject({ pageNumber: 2, content: [] });
  });

  it("uses the documented detail, summary, history, lifecycle and resend endpoints", async () => {
    apiClient.defaults.baseURL = "https://api.example.test/api/v1";
    const requested: Array<{ method: string; url: string; data?: unknown }> =
      [];
    apiClient.defaults.adapter = async (config) => {
      requested.push({
        method: config.method ?? "",
        url: apiClient.getUri(config),
        data: config.data
          ? typeof config.data === "string"
            ? JSON.parse(config.data)
            : config.data
          : undefined,
      });
      return {
        config,
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
        data: {
          success: true,
          message: "OK",
          data: config.url?.endsWith("/history")
            ? []
            : config.url?.endsWith("/summary")
              ? {
                  totalCompanies: 0,
                  activeCompanies: 0,
                  suspendedCompanies: 0,
                  archivedCompanies: 0,
                  pendingAdminActivationCompanies: 0,
                }
              : config.url?.endsWith("/activation/resend")
                ? null
                : {
                    id: companyId,
                    companyName: "Northwind Studio",
                    email: "hello@northwind.test",
                    phone: null,
                    address: null,
                    timeZoneId: "UTC",
                    status: "INACTIVE",
                    createdAt: "2026-12-06T00:00:00Z",
                    updatedAt: "2026-12-06T00:00:00Z",
                  },
          timestamp: "2026-12-06T00:00:00Z",
        },
      };
    };

    await getPlatformCompany(companyId);
    await getPlatformCompanySummary();
    await getCompanyHistory(companyId);
    await transitionCompany(companyId, "suspend", {
      reason: "Approved operational review",
    });
    await resendCompanyAdminActivation(companyId);

    expect(requested).toEqual([
      {
        method: "get",
        url: `https://api.example.test/api/v1/companies/${companyId}`,
      },
      {
        method: "get",
        url: "https://api.example.test/api/v1/companies/summary",
      },
      {
        method: "get",
        url: `https://api.example.test/api/v1/companies/${companyId}/history`,
      },
      {
        method: "post",
        url: `https://api.example.test/api/v1/companies/${companyId}/suspend`,
        data: { reason: "Approved operational review" },
      },
      {
        method: "post",
        url: `https://api.example.test/api/v1/companies/${companyId}/admin/activation/resend`,
      },
    ]);
  });

  it("includes the mandatory reason in the legacy status query", async () => {
    apiClient.defaults.baseURL = "https://api.example.test/api/v1";
    apiClient.defaults.adapter = async (config) => {
      const url = new URL(apiClient.getUri(config));
      expect(config.method).toBe("patch");
      expect(url.pathname).toBe(`/api/v1/companies/${companyId}/status`);
      expect(url.searchParams.get("status")).toBe("INACTIVE");
      expect(url.searchParams.get("reason")).toBe("Risk review");
      return {
        config,
        status: 200,
        statusText: "OK",
        headers: new AxiosHeaders(),
        data: {
          success: true,
          message: "OK",
          data: {
            id: companyId,
            companyName: "Northwind Studio",
            email: "hello@northwind.test",
            phone: null,
            address: null,
            timeZoneId: "UTC",
            status: "INACTIVE",
            createdAt: "2026-12-06T00:00:00Z",
            updatedAt: "2026-12-06T00:00:00Z",
          },
          timestamp: "2026-12-06T00:00:00Z",
        },
      };
    };

    await updateCompanyStatus(companyId, "INACTIVE", "Risk review");
  });
});
