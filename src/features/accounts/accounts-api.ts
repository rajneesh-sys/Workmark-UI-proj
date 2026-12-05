import { z } from "zod";
import { ApiError } from "../../services/api/ApiError";
import { apiClient } from "../../services/api/api-client";
import type {
  AuthUserView,
  ChangePasswordRequest,
  CompanyAccountRequest,
} from "../../types/api";

const userRoleSchema = z.enum([
  "SUPER_ADMIN",
  "COMPANY_ADMIN",
  "HR",
  "MANAGER",
  "EMPLOYEE",
]);

const accountUserSchema = z.object({
  id: z.string().min(1),
  companyId: z.string().nullable(),
  employeeId: z.string().nullable(),
  email: z.email(),
  role: userRoleSchema,
});

const invitationEnvelopeSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: z.object({ user: accountUserSchema }),
  timestamp: z.string(),
});

const voidEnvelopeSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: z.null(),
  timestamp: z.string(),
});

export async function createEmployeeAccount(
  employeeId: string,
): Promise<AuthUserView> {
  const response = await apiClient.post<unknown>("/auth/employee-account", {
    employeeId,
  });
  return parseInvitation(response.data, "EMPLOYEE");
}

export async function createCompanyAccount(
  request: CompanyAccountRequest,
): Promise<AuthUserView> {
  const response = await apiClient.post<unknown>(
    "/auth/company-account",
    request,
  );
  return parseInvitation(response.data, request.role);
}

export async function changePassword(
  request: ChangePasswordRequest,
): Promise<void> {
  const response = await apiClient.post<unknown>("/auth/password", request);
  parseResponse(voidEnvelopeSchema, response.data);
}

function parseResponse<T extends z.ZodType>(
  schema: T,
  value: unknown,
): z.output<T> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new ApiError({
      status: null,
      message: "The server returned an unexpected response. Please try again.",
      fieldErrors: {},
      kind: "unknown",
    });
  }
  return result.data;
}

function parseInvitation(value: unknown, expectedRole: AuthUserView["role"]) {
  const user = parseResponse(invitationEnvelopeSchema, value).data.user;
  if (user.role !== expectedRole) {
    throw new ApiError({
      status: null,
      message: "The server returned an unexpected response. Please try again.",
      fieldErrors: {},
      kind: "unknown",
    });
  }
  return user;
}
