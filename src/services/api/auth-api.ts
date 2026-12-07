import { z } from "zod";
import { apiClient } from "./api-client";
import { ApiError } from "./ApiError";
import { PASSWORD_RESET_REQUEST_MAX_BYTES } from "../../config/environment";
import type { AuthResponse, AuthUserView, LoginRequest } from "../../types/api";

const userRoleSchema = z.enum([
  "SUPER_ADMIN",
  "COMPANY_ADMIN",
  "HR",
  "MANAGER",
  "EMPLOYEE",
]);

const userViewSchema = z.object({
  id: z.string().min(1),
  companyId: z.string().nullable(),
  employeeId: z.string().nullable(),
  email: z.email(),
  role: userRoleSchema,
});

const authResponseSchema = z.object({
  accessToken: z.string().min(1),
  tokenType: z.literal("Bearer"),
  expiresIn: z.number().int().positive().max(86_400),
  user: userViewSchema,
});

const successEnvelopeSchema = <T extends z.ZodType>(data: T) =>
  z.object({
    success: z.literal(true),
    message: z.string(),
    data,
    timestamp: z.string(),
  });

const resetRequestResponseSchema = z.object({
  developmentToken: z.string().nullable().optional(),
});

const publicRequest = { headers: { Authorization: false } } as const;

export async function login(credentials: LoginRequest): Promise<AuthResponse> {
  const response = await apiClient.post<unknown>(
    "/auth/login",
    credentials,
    publicRequest,
  );
  return parseResponse(successEnvelopeSchema(authResponseSchema), response.data)
    .data;
}

export async function getCurrentUser(
  signal?: AbortSignal,
): Promise<AuthUserView> {
  const response = signal
    ? await apiClient.get<unknown>("/auth/me", { signal })
    : await apiClient.get<unknown>("/auth/me");
  return parseResponse(successEnvelopeSchema(userViewSchema), response.data)
    .data;
}

export async function logout(): Promise<void> {
  const response = await apiClient.post<unknown>("/auth/logout");
  parseResponse(successEnvelopeSchema(z.null()), response.data);
}

export async function requestPasswordReset(email: string): Promise<void> {
  const response = await postPasswordReset("/auth/password-reset/request", {
    email,
  });
  if (response.status !== 202) {
    throw new ApiError({
      status: response.status,
      message: "The server returned an unexpected response. Please try again.",
      fieldErrors: {},
      kind: "unknown",
    });
  }
  parseResponse(
    successEnvelopeSchema(resetRequestResponseSchema),
    response.data,
  );
}

export async function activateAccount(
  token: string,
  password: string,
): Promise<void> {
  const response = await apiClient.post<unknown>(
    "/auth/activate",
    { token, password },
    publicRequest,
  );
  parseResponse(successEnvelopeSchema(z.null()), response.data);
}

export async function confirmPasswordReset(
  token: string,
  newPassword: string,
): Promise<void> {
  const response = await postPasswordReset("/auth/password-reset/confirm", {
    token,
    newPassword,
  });
  parseResponse(successEnvelopeSchema(z.null()), response.data);
}

async function postPasswordReset(
  path: string,
  payload: Record<string, string>,
) {
  const body = JSON.stringify(payload);
  if (
    new TextEncoder().encode(body).byteLength > PASSWORD_RESET_REQUEST_MAX_BYTES
  ) {
    throw new ApiError({
      status: null,
      message: "The password-reset request is too large to process.",
      fieldErrors: {},
      kind: "unknown",
    });
  }
  return apiClient.post<unknown>(path, body, {
    headers: {
      ...publicRequest.headers,
      "Content-Type": "application/json",
    },
  });
}

function parseResponse<T>(schema: z.ZodType<T>, value: unknown): T {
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
