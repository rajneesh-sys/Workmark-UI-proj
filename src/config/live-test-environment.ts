export const liveTestRoles = [
  "SUPER_ADMIN",
  "COMPANY_ADMIN",
  "HR",
  "MANAGER",
  "EMPLOYEE",
] as const;

export type LiveTestRole = (typeof liveTestRoles)[number];

export interface LiveTestIdentity {
  email: string;
  password: string;
}

export interface LiveTestEnvironment {
  apiBaseUrl: string;
  frontendUrl: string;
  identities: Record<LiveTestRole, LiveTestIdentity>;
}

const roleEnvironmentNames: Record<
  LiveTestRole,
  { email: string; password: string }
> = {
  SUPER_ADMIN: {
    email: "WORKMARK_LIVE_SUPER_ADMIN_EMAIL",
    password: "WORKMARK_LIVE_SUPER_ADMIN_PASSWORD",
  },
  COMPANY_ADMIN: {
    email: "WORKMARK_LIVE_COMPANY_ADMIN_EMAIL",
    password: "WORKMARK_LIVE_COMPANY_ADMIN_PASSWORD",
  },
  HR: {
    email: "WORKMARK_LIVE_HR_EMAIL",
    password: "WORKMARK_LIVE_HR_PASSWORD",
  },
  MANAGER: {
    email: "WORKMARK_LIVE_MANAGER_EMAIL",
    password: "WORKMARK_LIVE_MANAGER_PASSWORD",
  },
  EMPLOYEE: {
    email: "WORKMARK_LIVE_EMPLOYEE_EMAIL",
    password: "WORKMARK_LIVE_EMPLOYEE_PASSWORD",
  },
};

const localHosts = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const placeholderText = /change[_ -]?me|replace[_ -]?me|<|>/i;

function parseTargetUrl(
  value: string | undefined,
  variableName: string,
  requireApiPrefix: boolean,
  errors: string[],
): string | undefined {
  if (!value) {
    errors.push(variableName);
    return undefined;
  }

  try {
    const url = new URL(value);
    const isLocal = localHosts.has(url.hostname);

    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      url.hostname.endsWith(".invalid") ||
      (url.protocol !== "https:" && !(isLocal && url.protocol === "http:")) ||
      (requireApiPrefix
        ? url.pathname.replace(/\/+$/, "") !== "/api/v1"
        : url.pathname !== "/")
    ) {
      errors.push(variableName);
      return undefined;
    }

    return url.href.replace(/\/+$/, "");
  } catch {
    errors.push(variableName);
    return undefined;
  }
}

export function parseLiveTestEnvironment(
  environment: Readonly<Record<string, string | undefined>>,
): LiveTestEnvironment {
  const errors: string[] = [];

  if (environment["WORKMARK_LIVE_TESTS"] !== "true") {
    errors.push("WORKMARK_LIVE_TESTS=true");
  }
  if (environment["WORKMARK_LIVE_ENVIRONMENT"] !== "dedicated-test") {
    errors.push("WORKMARK_LIVE_ENVIRONMENT=dedicated-test");
  }
  if (
    environment["WORKMARK_LIVE_DATA_AUTHORIZATION"] !==
    "I_CONFIRM_DEDICATED_TEST_DATA"
  ) {
    errors.push(
      "WORKMARK_LIVE_DATA_AUTHORIZATION=I_CONFIRM_DEDICATED_TEST_DATA",
    );
  }

  const apiBaseUrl = parseTargetUrl(
    environment["WORKMARK_LIVE_API_BASE_URL"],
    "WORKMARK_LIVE_API_BASE_URL",
    true,
    errors,
  );
  const frontendUrl = parseTargetUrl(
    environment["WORKMARK_LIVE_FRONTEND_URL"],
    "WORKMARK_LIVE_FRONTEND_URL",
    false,
    errors,
  );

  const identities = {} as Record<LiveTestRole, LiveTestIdentity>;
  for (const role of liveTestRoles) {
    const names = roleEnvironmentNames[role];
    const email = environment[names.email];
    const password = environment[names.password];

    if (
      !email ||
      placeholderText.test(email) ||
      email.toLowerCase().endsWith(".invalid")
    ) {
      errors.push(names.email);
    }
    if (!password || placeholderText.test(password)) {
      errors.push(names.password);
    }

    identities[role] = {
      email: email ?? "",
      password: password ?? "",
    };
  }

  const identityEmails = liveTestRoles
    .map((role) => identities[role].email.trim().toLowerCase())
    .filter(Boolean);
  if (new Set(identityEmails).size !== liveTestRoles.length) {
    errors.push("five distinct role-specific test accounts");
  }

  if (errors.length > 0) {
    throw new Error(
      `Live E2E is blocked; configure the dedicated test environment variables: ${[
        ...new Set(errors),
      ].join(", ")}`,
    );
  }

  if (!apiBaseUrl || !frontendUrl) {
    throw new Error(
      "Live E2E is blocked; valid test target URLs are required.",
    );
  }

  return {
    apiBaseUrl,
    frontendUrl,
    identities,
  };
}
