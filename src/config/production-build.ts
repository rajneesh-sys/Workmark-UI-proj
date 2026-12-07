export function productionApiOrigin(
  apiBaseUrl: string | undefined,
  expectedOrigin: string | undefined,
): string {
  try {
    if (!apiBaseUrl || !expectedOrigin) throw new Error();
    const api = new URL(apiBaseUrl);
    const expected = new URL(expectedOrigin);
    if (
      api.protocol !== "https:" ||
      api.hostname.includes("*") ||
      api.username ||
      api.password ||
      api.search ||
      api.hash ||
      api.pathname !== "/api/v1" ||
      expected.protocol !== "https:" ||
      expected.hostname.includes("*") ||
      expected.username ||
      expected.password ||
      expected.search ||
      expected.hash ||
      expected.pathname !== "/" ||
      api.origin !== expected.origin
    ) {
      throw new Error();
    }
    return api.origin;
  } catch {
    throw new Error(
      "Production API configuration is invalid. Check VITE_API_BASE_URL and EXPECTED_API_ORIGIN.",
    );
  }
}

export function contentSecurityPolicy(apiOrigin: string): string {
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self'",
    "style-src-attr 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self' ${apiOrigin}`,
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join("; ");
}
