import { apiClient } from "../../services/api/api-client";
import type {
  ApiResponse,
  DepartmentRequest,
  DepartmentView,
  PageResponse,
} from "../../types/api";

export interface DepartmentListParams {
  page: number;
  size: number;
  sort?: string;
}

export async function listDepartments(
  params: DepartmentListParams,
  signal?: AbortSignal,
): Promise<PageResponse<DepartmentView>> {
  const response = await apiClient.get<
    ApiResponse<PageResponse<DepartmentView>>
  >("/departments", { params, ...(signal ? { signal } : {}) });
  return response.data.data;
}

export async function getDepartment(
  id: string,
  signal?: AbortSignal,
): Promise<DepartmentView> {
  const response = await apiClient.get<ApiResponse<DepartmentView>>(
    `/departments/${encodeURIComponent(id)}`,
    signal ? { signal } : {},
  );
  return response.data.data;
}

export async function createDepartment(
  request: DepartmentRequest,
): Promise<DepartmentView> {
  const response = await apiClient.post<ApiResponse<DepartmentView>>(
    "/departments",
    request,
  );
  return response.data.data;
}

export async function updateDepartment(
  id: string,
  request: DepartmentRequest,
): Promise<DepartmentView> {
  const response = await apiClient.put<ApiResponse<DepartmentView>>(
    `/departments/${encodeURIComponent(id)}`,
    request,
  );
  return response.data.data;
}

export async function deleteDepartment(id: string): Promise<void> {
  await apiClient.delete<ApiResponse<null>>(
    `/departments/${encodeURIComponent(id)}`,
  );
}
