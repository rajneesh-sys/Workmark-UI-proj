import { apiClient } from "../../services/api/api-client";
import { filenameFromDisposition, saveBlob } from "../../lib/file-download";
import type {
  ApiResponse,
  EmployeeImportConfirmRequest,
  EmployeeImportLimits,
  EmployeeImportView,
  PageResponse,
} from "../../types/api";

const uploadTimeoutMs = 120_000;
const downloadTimeoutMs = 60_000;

export const importAcceptedExtensions = [".csv", ".xlsx", ".xls"] as const;
export const defaultImportMaxFileBytes = 2 * 1024 * 1024;

export type ImportTemplateFormat = "csv" | "xlsx";

export async function getImportLimits(
  signal?: AbortSignal,
): Promise<EmployeeImportLimits> {
  const response = await apiClient.get<ApiResponse<EmployeeImportLimits>>(
    "/employees/imports/limits",
    signal ? { signal } : {},
  );
  return response.data.data;
}

export async function downloadImportTemplate(
  format: ImportTemplateFormat,
): Promise<{ filename: string }> {
  const response = await apiClient.get<Blob>("/employees/imports/template", {
    params: { format },
    responseType: "blob",
    timeout: downloadTimeoutMs,
    headers: {
      Accept:
        format === "csv"
          ? "text/csv"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    },
  });
  const filename = filenameFromDisposition(
    response.headers["content-disposition"],
    `workmark-employee-import-template.${format}`,
  );
  saveBlob(response.data, filename);
  return { filename };
}

export async function uploadEmployeeImport(
  file: File,
): Promise<EmployeeImportView> {
  const body = new FormData();
  body.append("file", file, file.name);
  const response = await apiClient.post<ApiResponse<EmployeeImportView>>(
    "/employees/imports",
    body,
    { timeout: uploadTimeoutMs },
  );
  return response.data.data;
}

export async function getEmployeeImport(
  importId: string,
  signal?: AbortSignal,
): Promise<EmployeeImportView> {
  const response = await apiClient.get<ApiResponse<EmployeeImportView>>(
    `/employees/imports/${encodeURIComponent(importId)}`,
    signal ? { signal } : {},
  );
  return response.data.data;
}

export async function confirmEmployeeImport(
  importId: string,
  request: EmployeeImportConfirmRequest,
): Promise<EmployeeImportView> {
  const response = await apiClient.post<ApiResponse<EmployeeImportView>>(
    `/employees/imports/${encodeURIComponent(importId)}/confirm`,
    request,
    { timeout: uploadTimeoutMs },
  );
  return response.data.data;
}

export async function listEmployeeImports(
  page: number,
  signal?: AbortSignal,
): Promise<PageResponse<EmployeeImportView>> {
  const response = await apiClient.get<
    ApiResponse<PageResponse<EmployeeImportView>>
  >("/employees/imports", { params: { page }, ...(signal ? { signal } : {}) });
  return response.data.data;
}

export async function downloadImportErrorReport(
  importId: string,
): Promise<{ filename: string }> {
  const response = await apiClient.get<Blob>(
    `/employees/imports/${encodeURIComponent(importId)}/error-report`,
    {
      responseType: "blob",
      timeout: downloadTimeoutMs,
      headers: { Accept: "text/csv" },
    },
  );
  const filename = filenameFromDisposition(
    response.headers["content-disposition"],
    `workmark-employee-import-errors-${importId}.csv`,
  );
  saveBlob(response.data, filename);
  return { filename };
}

export interface ClientFileValidation {
  ok: boolean;
  message?: string;
}

export function validateImportFile(
  file: File,
  maxFileBytes: number = defaultImportMaxFileBytes,
): ClientFileValidation {
  const lowerName = file.name.toLowerCase();
  const extension = lowerName.slice(lowerName.lastIndexOf("."));
  if (
    !importAcceptedExtensions.includes(
      extension as (typeof importAcceptedExtensions)[number],
    )
  ) {
    return {
      ok: false,
      message: "Choose a .csv, .xlsx or .xls file exported from the template.",
    };
  }
  if (file.size === 0) {
    return { ok: false, message: "The selected file is empty." };
  }
  if (file.size > maxFileBytes) {
    return {
      ok: false,
      message: `The file is larger than ${formatBytes(maxFileBytes)}. Split it into smaller files.`,
    };
  }
  return { ok: true };
}

export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    const value = bytes / (1024 * 1024);
    return `${Number.isInteger(value) ? value : value.toFixed(1)} MB`;
  }
  return `${Math.round(bytes / 1024)} KB`;
}
