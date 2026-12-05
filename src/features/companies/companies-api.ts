import { apiClient } from "../../services/api/api-client";
import type {
  ApiResponse,
  CompanyOnboardingResponse,
  CompanyRegistrationRequest,
  CompanyUpdateRequest,
  CompanyView,
} from "../../types/api";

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
): Promise<CompanyView> {
  const response = await apiClient.patch<ApiResponse<CompanyView>>(
    `/companies/${encodeURIComponent(id)}/status`,
    null,
    { params: { status } },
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
