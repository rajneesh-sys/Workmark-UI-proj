import { apiClient } from "../../services/api/api-client";
import type {
  ApiResponse,
  CompanyOnboardingResponse,
  CompanyRegistrationRequest,
  CompanyUpdateRequest,
  CompanyView,
  CompanyHistoryEntry,
  LifecycleReasonRequest,
  PageResponse,
  PlatformCompany,
  PlatformCompanyStatus,
  PlatformCompanySummary,
} from "../../types/api";

export interface PlatformCompanyListParams {
  page: number;
  size: number;
  search?: string;
  status?: PlatformCompanyStatus;
  sort: string[];
}

export async function listPlatformCompanies(
  params: PlatformCompanyListParams,
  signal?: AbortSignal,
): Promise<PageResponse<PlatformCompany>> {
  const response = await apiClient.get<
    ApiResponse<PageResponse<PlatformCompany>>
  >("/companies", {
    params,
    paramsSerializer: { indexes: null },
    ...(signal ? { signal } : {}),
  });
  return response.data.data;
}

export async function getPlatformCompany(
  id: string,
  signal?: AbortSignal,
): Promise<PlatformCompany> {
  const response = await apiClient.get<ApiResponse<PlatformCompany>>(
    `/companies/${encodeURIComponent(id)}`,
    signal ? { signal } : {},
  );
  return response.data.data;
}

export async function getPlatformCompanySummary(
  signal?: AbortSignal,
): Promise<PlatformCompanySummary> {
  const response = await apiClient.get<ApiResponse<PlatformCompanySummary>>(
    "/companies/summary",
    signal ? { signal } : {},
  );
  return response.data.data;
}

export async function getCompanyHistory(
  id: string,
  signal?: AbortSignal,
): Promise<CompanyHistoryEntry[]> {
  const response = await apiClient.get<ApiResponse<CompanyHistoryEntry[]>>(
    `/companies/${encodeURIComponent(id)}/history`,
    signal ? { signal } : {},
  );
  return response.data.data;
}

export type CompanyLifecycleAction =
  "suspend" | "reactivate" | "archive" | "restore";

export async function transitionCompany(
  id: string,
  action: CompanyLifecycleAction,
  request: LifecycleReasonRequest,
): Promise<CompanyView> {
  const response = await apiClient.post<ApiResponse<CompanyView>>(
    `/companies/${encodeURIComponent(id)}/${action}`,
    request,
  );
  return response.data.data;
}

export async function resendCompanyAdminActivation(id: string): Promise<void> {
  await apiClient.post<ApiResponse<null>>(
    `/companies/${encodeURIComponent(id)}/admin/activation/resend`,
  );
}

export async function getMyCompany(signal?: AbortSignal): Promise<CompanyView> {
  const response = await apiClient.get<ApiResponse<CompanyView>>(
    "/companies/me",
    signal ? { signal } : {},
  );
  return response.data.data;
}

export async function updateMyCompany(
  request: CompanyUpdateRequest,
): Promise<CompanyView> {
  const response = await apiClient.put<ApiResponse<CompanyView>>(
    "/companies/me",
    request,
  );
  return response.data.data;
}

export async function updateCompanyStatus(
  id: string,
  status: CompanyView["status"],
  reason: string,
): Promise<CompanyView> {
  const response = await apiClient.patch<ApiResponse<CompanyView>>(
    `/companies/${encodeURIComponent(id)}/status`,
    null,
    { params: { status, reason } },
  );
  return response.data.data;
}

export async function registerCompany(
  request: CompanyRegistrationRequest,
): Promise<CompanyOnboardingResponse> {
  const response = await apiClient.post<ApiResponse<CompanyOnboardingResponse>>(
    "/companies",
    request,
  );
  return response.data.data;
}
