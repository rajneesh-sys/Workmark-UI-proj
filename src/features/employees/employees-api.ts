import { apiClient } from "../../services/api/api-client";
import type {
  ApiResponse,
  EmployeeRequest,
  EmployeeView,
  PageResponse,
} from "../../types/api";

export interface EmployeeListParams {
  page: number;
  size: number;
  search?: string;
  sort?: string;
}

export async function listEmployees(
  params: EmployeeListParams,
  signal?: AbortSignal,
): Promise<PageResponse<EmployeeView>> {
  const response = await apiClient.get<ApiResponse<PageResponse<EmployeeView>>>(
    "/employees",
    { params, ...(signal ? { signal } : {}) },
  );
  return response.data.data;
}

export async function getEmployee(
  id: string,
  signal?: AbortSignal,
): Promise<EmployeeView> {
  const response = await apiClient.get<ApiResponse<EmployeeView>>(
    `/employees/${encodeURIComponent(id)}`,
    signal ? { signal } : {},
  );
  return response.data.data;
}

export async function getMyEmployee(
  signal?: AbortSignal,
): Promise<EmployeeView> {
  const response = await apiClient.get<ApiResponse<EmployeeView>>(
    "/employees/me",
    signal ? { signal } : {},
  );
  return response.data.data;
}

export async function createEmployee(
  request: EmployeeRequest,
): Promise<EmployeeView> {
  const response = await apiClient.post<ApiResponse<EmployeeView>>(
    "/employees",
    request,
  );
  return response.data.data;
}

export async function updateEmployee(
  id: string,
  request: EmployeeRequest,
): Promise<EmployeeView> {
  const response = await apiClient.put<ApiResponse<EmployeeView>>(
    `/employees/${encodeURIComponent(id)}`,
    request,
  );
  return response.data.data;
}

export async function updateEmployeeStatus(
  id: string,
  status: EmployeeView["status"],
): Promise<EmployeeView> {
  const response = await apiClient.patch<ApiResponse<EmployeeView>>(
    `/employees/${encodeURIComponent(id)}/status`,
    null,
    { params: { status } },
  );
  return response.data.data;
}
