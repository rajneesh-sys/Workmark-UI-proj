export interface ApiBaseUrlConfiguration {
  apiBaseUrl: string;
  error: string | null;
}

export const PASSWORD_RESET_REQUEST_MAX_BYTES = 4096;

export function isPasswordResetEnabled(value: string | undefined): boolean {
  return value === "true";
}

const invalidApiBaseUrlMessage =
  "WorkMark is not configured to connect securely. Contact your administrator.";

export function validateApiBaseUrl(
  value: string | undefined,
  isDevelopment: boolean,
): ApiBaseUrlConfiguration {
  const candidate = value?.trim() ?? "";

  if (!candidate) {
    return isDevelopment
      ? { apiBaseUrl: "", error: null }
      : { apiBaseUrl: "", error: invalidApiBaseUrlMessage };
  }

  try {
    const url = new URL(candidate);
    if (
      !["http:", "https:"].includes(url.protocol) ||
      !url.hostname ||
      url.hostname.includes("*") ||
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      (!isDevelopment && url.protocol !== "https:")
    ) {
      return { apiBaseUrl: "", error: invalidApiBaseUrlMessage };
    }

    return {
      apiBaseUrl: url.href.replace(/\/+$/, ""),
      error: null,
    };
  } catch {
    return { apiBaseUrl: "", error: invalidApiBaseUrlMessage };
  }
}

const apiConfiguration = validateApiBaseUrl(
  import.meta.env["VITE_API_BASE_URL"],
  import.meta.env.DEV,
);

export const environment = {
  apiBaseUrl: apiConfiguration.apiBaseUrl,
  apiBaseUrlError: apiConfiguration.error,
  isDevelopment: import.meta.env.DEV,
  isProduction: import.meta.env.PROD,
  passwordResetEnabled: isPasswordResetEnabled(
    import.meta.env["VITE_PASSWORD_RESET_ENABLED"],
  ),
} as const;
