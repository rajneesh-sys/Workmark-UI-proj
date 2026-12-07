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
  if (config.headers.get("Authorization") !== false) {
    const token = getAccessToken();
    if (token) {
      config.headers.set("Authorization", `Bearer ${token}`);
    } else {
      config.headers.delete("Authorization");
    }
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
    retryAt:
      status === 429
        ? parseRetryAfter(error.response?.headers?.["retry-after"])
        : null,
  });
}

function parseRetryAfter(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (/^\d+$/.test(text)) {
    const retryAt = Date.now() + Number(text) * 1000;
    return Number.isSafeInteger(retryAt) ? retryAt : null;
  }
  const shortWeekday = "(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)";
  const longWeekday =
    "(?:Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)";
  const month = "[A-Z][a-z]{2}";
  const time = "\\d{2}:\\d{2}:\\d{2}";
  const isHttpDate = new RegExp(
    `^(?:${shortWeekday}, \\d{2} ${month} \\d{4} ${time} GMT|${longWeekday}, \\d{2}-${month}-\\d{2} ${time} GMT|${shortWeekday} ${month} (?: [1-9]|[12]\\d|3[01]) ${time} \\d{4})$`,
  ).test(text);
  if (!isHttpDate) return null;
  const retryAt = Date.parse(text);
  return Number.isFinite(retryAt) ? retryAt : null;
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
  if (status === 404) {
    return "The requested record could not be found.";
  }
  if (status === 413) {
    return "The request is too large to process. Please shorten the information and try again.";
  }
  if (status === 409) {
    return "This action conflicts with the current data. Refresh and try again.";
  }
  if (status === 429) {
    return "This action is temporarily rate-limited. Please wait and try again.";
  }
  if (status === 503) {
    return "This service is temporarily unavailable. Please try again later.";
  }
  if (status >= 500) {
    return "WorkMark is having trouble right now. Please try again later.";
  }
  return "The request could not be completed. Please try again.";
}
