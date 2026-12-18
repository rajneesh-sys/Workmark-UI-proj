import {
  AxiosHeaders,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "../../services/api/api-client";
import {
  confirmEmployeeImport,
  downloadImportErrorReport,
  downloadImportTemplate,
  formatBytes,
  uploadEmployeeImport,
  validateImportFile,
} from "./employee-imports-api";

let requests: InternalAxiosRequestConfig[];
let originalAdapter: AxiosAdapter;

beforeEach(() => {
  requests = [];
  originalAdapter = apiClient.defaults.adapter as AxiosAdapter;
  apiClient.defaults.adapter = async (config) => {
    requests.push(config);
    const data =
      config.responseType === "blob"
        ? new Blob(["content"], { type: "text/csv" })
        : {
            success: true,
            message: "OK",
            data: { id: "import-1", status: "PENDING_CONFIRMATION" },
            timestamp: "2026-03-10T08:00:00Z",
          };
    return {
      data,
      status: 200,
      statusText: "OK",
      headers: new AxiosHeaders({
        "content-disposition": `attachment; filename="workmark-employee-import-template.${config.params?.format ?? "csv"}"`,
      }),
      config,
    };
  };
  vi.stubGlobal("URL", {
    ...URL,
    createObjectURL: vi.fn(() => "blob:template"),
    revokeObjectURL: vi.fn(),
  });
});

afterEach(() => {
  apiClient.defaults.adapter = originalAdapter;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("employee import API services", () => {
  it("uploads the file as multipart form data with an extended timeout", async () => {
    const file = new File(["Employee Code\n"], "people.csv", {
      type: "text/csv",
    });
    const result = await uploadEmployeeImport(file);

    expect(result.id).toBe("import-1");
    expect(requests[0]?.url).toBe("/employees/imports");
    expect(requests[0]?.method).toBe("post");
    expect(requests[0]?.timeout).toBe(120_000);
    const body = requests[0]?.data as FormData;
    expect(body).toBeInstanceOf(FormData);
    expect((body.get("file") as File).name).toBe("people.csv");
  });

  it("sends the confirmation options and encodes the import id", async () => {
    await confirmEmployeeImport("id/with slash", {
      mode: "VALID_ROWS_ONLY",
      provisionAccounts: true,
    });

    expect(requests[0]?.url).toBe(
      "/employees/imports/id%2Fwith%20slash/confirm",
    );
    expect(JSON.parse(requests[0]?.data as string)).toEqual({
      mode: "VALID_ROWS_ONLY",
      provisionAccounts: true,
    });
  });

  it("downloads templates and error reports as blobs using the server filename", async () => {
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);

    const excelTemplate = await downloadImportTemplate("xlsx");
    const template = await downloadImportTemplate("csv");
    const report = await downloadImportErrorReport("import-1");

    expect(excelTemplate.filename).toBe(
      "workmark-employee-import-template.xlsx",
    );
    expect(template.filename).toBe("workmark-employee-import-template.csv");
    expect(report.filename).toBe("workmark-employee-import-template.csv");
    expect(requests[0]?.params).toEqual({ format: "xlsx" });
    expect(requests[0]?.headers.get("Accept")).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
    expect(requests[0]?.responseType).toBe("blob");
    expect(requests[1]?.params).toEqual({ format: "csv" });
    expect(requests[1]?.headers.get("Accept")).toBe("text/csv");
    expect(requests[2]?.url).toBe("/employees/imports/import-1/error-report");
    expect(requests[2]?.headers.get("Accept")).toBe("text/csv");
    expect(click).toHaveBeenCalledTimes(3);
  });

  it("validates files on the client before upload", () => {
    const csv = new File(["a"], "people.CSV", { type: "text/csv" });
    expect(validateImportFile(csv)).toEqual({ ok: true });
    expect(validateImportFile(new File(["a"], "people.xlsm")).ok).toBe(false);
    expect(validateImportFile(new File([], "people.csv")).message).toBe(
      "The selected file is empty.",
    );
    expect(validateImportFile(csv, 0).message).toContain("larger than");
    expect(formatBytes(2 * 1024 * 1024)).toBe("2 MB");
    expect(formatBytes(512 * 1024)).toBe("512 KB");
  });
});
