import axios, {
  AxiosError,
  type AxiosInstance,
  type InternalAxiosRequestConfig,
} from "axios";
import { environment } from "../../config/environment";
import { getAccessToken, setAccessToken } from "./access-token";
import { ApiError } from "./ApiError";
import type { ApiErrorResponse } from "../../types/api";

export const UNAUTHORIZED_EVENT = "workmark:unauthorized";
export const apiClient: AxiosInstance = axios.create({
  baseURL: environment.apiBaseUrl,
  timeout: 15_000,
  headers: { Accept: "application/json" },
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  if (environment.apiBaseUrlError) {
    return Promise.reject(
      new ApiError({
        status: null,
        message: environment.apiBaseUrlError,
        fieldErrors: {},
        kind: "configuration",
      }),
    );
  }

  config.headers.set("Accept", "application/json");
  const token = getAccessToken();
  if (token) {
    config.headers.set("Authorization", `Bearer ${token}`);
  } else {
    config.headers.delete("Authorization");
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (error instanceof ApiError) {
      return Promise.reject(error);
    }

    if (axios.isAxiosError<ApiErrorResponse>(error)) {
      if (error.response?.status === 401) {
        const requestAuthorization =
          error.config?.headers?.get("Authorization");
        const activeToken = getAccessToken();
        if (activeToken && requestAuthorization === `Bearer ${activeToken}`) {
          setAccessToken(null);
        }
        if (
          activeToken &&
          requestAuthorization === `Bearer ${activeToken}` &&
          typeof window !== "undefined"
        ) {
          window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
        }
      }
      return Promise.reject(toApiError(error));
    }

    return Promise.reject(
      new ApiError({
        status: null,
        message: "An unexpected error occurred. Please try again.",
        fieldErrors: {},
        kind: "unknown",
      }),
    );
  },
);

function toApiError(error: AxiosError<ApiErrorResponse>) {
  const status = error.response?.status ?? null;
  const response = error.response?.data;
  const message = getSafeMessage(status);
  const fields = response?.data;
  const fieldErrors =
    fields && typeof fields === "object" && !Array.isArray(fields)
      ? Object.fromEntries(
          Object.entries(fields).filter(
            (entry): entry is [string, string] => typeof entry[1] === "string",
          ),
        )
      : {};

  return new ApiError({
    status,
    message,
    fieldErrors,
    kind: status === null ? "network" : "http",
  });
}

function getSafeMessage(status: number | null): string {
  if (status === null) {
    return "We couldn’t connect to WorkMark. Check your connection and try again.";
  }
  if (status === 400) {
    return "Please review the information and try again.";
  }
  if (status === 401) {
    return "Your session has expired. Please sign in again.";
  }
  if (status === 403) {
    return "You don’t have permission to complete this action.";
  }
  if (status === 429) {
    return "Too many attempts. Please wait a moment and try again.";
  }
  if (status >= 500) {
    return "WorkMark is having trouble right now. Please try again later.";
  }
  return "The request could not be completed. Please try again.";
}
