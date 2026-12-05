const apiBaseUrl = import.meta.env["VITE_API_BASE_URL"]?.trim() ?? "";

export const environment = {
  apiBaseUrl,
  isDevelopment: import.meta.env.DEV,
  isProduction: import.meta.env.PROD,
} as const;
