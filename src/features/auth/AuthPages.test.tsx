import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { StrictMode, type ReactNode } from "react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  activateAccount,
  confirmPasswordReset,
  login,
  requestPasswordReset,
} from "../../services/api/auth-api";
import { ApiError } from "../../services/api/ApiError";
import {
  getAccessToken,
  setAccessToken,
} from "../../services/api/access-token";
import { environment } from "../../config/environment";
import { queryClient } from "../../services/query/query-client";
import { ToastProvider } from "../../components/ui/Toast";
import { AuthProvider } from "./AuthProvider";
import { ActivateAccountPage, ResetPasswordPage } from "./AccountTokenPages";
import { ForgotPasswordPage } from "./ForgotPasswordPage";
import { SignInPage } from "./SignInPage";
import { UserRole } from "../../types/auth";
import { accountPasswordSchema, emailSchema } from "./login-schema";

vi.mock("../../services/api/auth-api", () => ({
  activateAccount: vi.fn(),
  confirmPasswordReset: vi.fn(),
  login: vi.fn(),
  requestPasswordReset: vi.fn(),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  Object.defineProperty(
    environment,
    "passwordResetEnabled",
    defaultPasswordResetEnabledDescriptor,
  );
  queryClient.clear();
  setAccessToken(null);
  window.localStorage.clear();
  window.sessionStorage.clear();
});

const defaultPasswordResetEnabledDescriptor = Object.getOwnPropertyDescriptor(
  environment,
  "passwordResetEnabled",
)!;

function setPasswordResetEnabled(enabled: boolean) {
  Object.defineProperty(environment, "passwordResetEnabled", {
    configurable: true,
    value: enabled,
  });
}

const session = {
  accessToken: "in-memory-session-token",
  tokenType: "Bearer" as const,
  expiresIn: 3600,
  user: {
    id: "user-id",
    companyId: "company-id",
    employeeId: "employee-id",
    email: "manager@example.test",
    role: UserRole.Manager,
  },
};

function renderAuthPage(
  element: ReactNode,
  path: string | { pathname: string; state?: unknown } = "/",
  additionalRoutes?: React.ReactNode,
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              <Route path="*" element={element} />
              {additionalRoutes}
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

function apiError(status: number | null, kind: "http" | "network" = "http") {
  return new ApiError({
    status,
    message:
      kind === "network"
        ? "We couldn’t connect to WorkMark. Check your connection and try again."
        : status === 401
          ? "Your session has expired. Please sign in again."
          : "The request could not be completed. Please try again.",
    fieldErrors: {},
    kind,
  });
}

describe("authentication pages", () => {
  beforeEach(() => {
    vi.mocked(activateAccount).mockReset();
    vi.mocked(confirmPasswordReset).mockReset();
    vi.mocked(login).mockReset();
    vi.mocked(requestPasswordReset).mockReset();
  });

  it("validates required login fields before calling the API", async () => {
    const user = userEvent.setup();
    renderAuthPage(<SignInPage />);

    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Enter your email address.")).toBeVisible();
    expect(screen.getByText("Enter your password.")).toBeVisible();
    expect(login).not.toHaveBeenCalled();
  });

  it("validates email format and supports password visibility", async () => {
    const user = userEvent.setup();
    renderAuthPage(<SignInPage />);

    await user.type(screen.getByLabelText("Email address"), "not-an-email");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(
      await screen.findByText("Enter a valid email address."),
    ).toBeVisible();
    expect(login).not.toHaveBeenCalled();

    await user.clear(screen.getByLabelText("Email address"));
    await user.type(screen.getByLabelText("Email address"), session.user.email);
    await user.click(screen.getByRole("button", { name: "Show password" }));
    expect(screen.getByLabelText("Password")).toHaveAttribute("type", "text");
  });

  it("enforces email and password length boundaries without normalizing passwords", () => {
    const maxLengthEmail = `a@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(63)}.${"e".repeat(60)}`;
    expect(maxLengthEmail.length).toBe(254);
    expect(emailSchema.safeParse({ email: maxLengthEmail }).success).toBe(true);
    expect(
      emailSchema.safeParse({
        email: `a@${"b".repeat(63)}.${"c".repeat(63)}.${"d".repeat(63)}.${"e".repeat(61)}`,
      }).success,
    ).toBe(false);
    expect(accountPasswordSchema.safeParse("a".repeat(12)).success).toBe(true);
    expect(accountPasswordSchema.safeParse("a".repeat(72)).success).toBe(true);
    expect(accountPasswordSchema.safeParse("a".repeat(73)).success).toBe(false);
    expect(accountPasswordSchema.safeParse("é".repeat(36)).success).toBe(true);
    expect(accountPasswordSchema.safeParse("é".repeat(37)).success).toBe(false);
    expect(accountPasswordSchema.safeParse(" ".repeat(12)).success).toBe(false);
  });

  it("stores a validated login in memory and lands a manager on the workspace", async () => {
    const user = userEvent.setup();
    vi.mocked(login).mockResolvedValueOnce(session);
    renderAuthPage(
      <SignInPage />,
      "/login",
      <>
        <Route path="/workspace" element={<p>Manager workspace landing</p>} />
      </>,
    );

    await user.type(screen.getByLabelText("Email address"), session.user.email);
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Manager workspace landing")).toBeVisible();
    expect(vi.mocked(login).mock.calls[0]?.[0]).toEqual({
      email: session.user.email,
      password: "password123",
    });
    expect(getAccessToken()).toBe(session.accessToken);
  });

  it("preserves a protected direct URL after login without forwarding its query string", async () => {
    const user = userEvent.setup();
    vi.mocked(login).mockResolvedValueOnce(session);
    renderAuthPage(
      <SignInPage />,
      {
        pathname: "/login",
        state: {
          from: { pathname: "/attendance", search: "?token=do-not-forward" },
        },
      },
      <Route path="/attendance" element={<p>Direct attendance page</p>} />,
    );

    await user.type(screen.getByLabelText("Email address"), session.user.email);
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(await screen.findByText("Direct attendance page")).toBeVisible();
  });

  it("shows a generic invalid-credentials message for login HTTP 401", async () => {
    const user = userEvent.setup();
    vi.mocked(login).mockRejectedValueOnce(apiError(401));
    renderAuthPage(<SignInPage />);

    await user.type(screen.getByLabelText("Email address"), session.user.email);
    await user.type(screen.getByLabelText("Password"), "incorrect");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByText("The email or password is incorrect."),
    ).toBeVisible();
  });

  it("shows safe connectivity feedback for a login network failure", async () => {
    const user = userEvent.setup();
    vi.mocked(login).mockRejectedValueOnce(apiError(null, "network"));
    renderAuthPage(<SignInPage />);

    await user.type(screen.getByLabelText("Email address"), session.user.email);
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(
      await screen.findByText(
        "We couldn’t connect to WorkMark. Check your connection and try again.",
      ),
    ).toBeVisible();
  });

  it("submits forgot-password requests and displays the same generic response", async () => {
    const user = userEvent.setup();
    vi.mocked(requestPasswordReset).mockResolvedValueOnce();
    renderAuthPage(<ForgotPasswordPage />);

    await user.type(screen.getByLabelText("Email address"), session.user.email);
    await user.click(screen.getByRole("button", { name: "Send instructions" }));

    expect(
      await screen.findByText(
        "If an eligible account matches that email, password-reset instructions may be sent. Email delivery may take some time.",
      ),
    ).toBeVisible();
    expect(
      screen.getByText(/202 acknowledgement does not confirm email delivery/i),
    ).toBeVisible();
    expect(vi.mocked(requestPasswordReset).mock.calls[0]?.[0]).toBe(
      session.user.email,
    );
  });

  it("surfaces connectivity feedback for a failed recovery request", async () => {
    const user = userEvent.setup();
    vi.mocked(requestPasswordReset).mockRejectedValueOnce(
      apiError(null, "network"),
    );
    renderAuthPage(<ForgotPasswordPage />);

    await user.type(screen.getByLabelText("Email address"), session.user.email);
    await user.click(screen.getByRole("button", { name: "Send instructions" }));

    expect(
      await screen.findByText(
        "We couldn’t connect to WorkMark. Check your connection and try again.",
      ),
    ).toBeVisible();
  });

  it.each([
    [413, /request is too large to process/i],
    [503, /requests are temporarily unavailable/i],
    [500, /couldn’t process the request/i],
  ])(
    "shows generic forgot-password feedback for HTTP %s",
    async (status, message) => {
      const user = userEvent.setup();
      vi.mocked(requestPasswordReset).mockRejectedValueOnce(apiError(status));
      renderAuthPage(<ForgotPasswordPage />);

      await user.type(
        screen.getByLabelText("Email address"),
        session.user.email,
      );
      await user.click(
        screen.getByRole("button", { name: "Send instructions" }),
      );

      expect(await screen.findByRole("alert")).toHaveTextContent(message);
      expect(screen.queryByText(/sensitive server message/i)).toBeNull();
    },
  );

  it("allows another recovery request after a generic success", async () => {
    const user = userEvent.setup();
    vi.mocked(requestPasswordReset).mockResolvedValue();
    renderAuthPage(<ForgotPasswordPage />);

    await user.type(screen.getByLabelText("Email address"), session.user.email);
    await user.click(screen.getByRole("button", { name: "Send instructions" }));
    await user.click(
      await screen.findByRole("button", { name: "Request instructions again" }),
    );
    expect(requestPasswordReset).toHaveBeenCalledTimes(2);
    expect(
      await screen.findByText(/repeated requests may be limited/i),
    ).toBeVisible();
  });

  it("prevents duplicate submissions while a recovery request is pending", async () => {
    const user = userEvent.setup();
    let finish!: () => void;
    vi.mocked(requestPasswordReset).mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    renderAuthPage(<ForgotPasswordPage />);
    await user.type(screen.getByLabelText("Email address"), session.user.email);
    await user.click(screen.getByRole("button", { name: "Send instructions" }));
    expect(
      await screen.findByRole("button", { name: /sending/i }),
    ).toBeDisabled();
    expect(requestPasswordReset).toHaveBeenCalledTimes(1);
    finish();
    expect(
      await screen.findByRole("button", { name: "Request instructions again" }),
    ).toBeEnabled();
  });

  it("disables retry for a server-provided Retry-After deadline", async () => {
    const user = userEvent.setup();
    vi.mocked(requestPasswordReset).mockRejectedValueOnce(
      new ApiError({
        status: 429,
        message: "Too many attempts. Please wait a moment and try again.",
        fieldErrors: {},
        kind: "http",
        retryAt: Date.now() + 60_000,
      }),
    );
    renderAuthPage(<ForgotPasswordPage />);
    await user.type(screen.getByLabelText("Email address"), session.user.email);
    await user.click(screen.getByRole("button", { name: "Send instructions" }));
    expect(
      await screen.findByText(/wait \d+ seconds before trying again/i),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Send instructions" }),
    ).toBeDisabled();
  });

  it("uses a conservative manual retry delay when 429 has no Retry-After", async () => {
    const user = userEvent.setup();
    vi.mocked(requestPasswordReset).mockRejectedValueOnce(
      new ApiError({
        status: 429,
        message: "Too many attempts. Please wait a moment and try again.",
        fieldErrors: {},
        kind: "http",
      }),
    );
    renderAuthPage(<ForgotPasswordPage />);
    await user.type(screen.getByLabelText("Email address"), session.user.email);
    await user.click(screen.getByRole("button", { name: "Send instructions" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "temporarily rate-limited",
    );
    expect(
      await screen.findByText(/client-side retry delay: \d+ seconds/i),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Send instructions" }),
    ).toBeDisabled();
  });

  it("submits account activation with the URL token and chosen password", async () => {
    const user = userEvent.setup();
    const token = "a".repeat(40);
    vi.mocked(activateAccount).mockResolvedValueOnce();
    renderAuthPage(<ActivateAccountPage />, `/activate?token=${token}`);

    await user.type(
      screen.getByLabelText("Create password"),
      "StrongPassword2026",
    );
    await user.type(
      screen.getByLabelText("Confirm password"),
      "StrongPassword2026",
    );
    await user.click(screen.getByRole("button", { name: "Activate account" }));

    expect(
      await screen.findByRole("heading", { name: "Your account is ready" }),
    ).toBeVisible();
    expect(activateAccount).toHaveBeenCalledWith(token, "StrongPassword2026");
  });

  it("does not submit activation when the token is missing or malformed", async () => {
    renderAuthPage(<ActivateAccountPage />, "/activate?token=short");

    expect(
      screen.getByText(/activation link is missing or invalid/i),
    ).toBeVisible();
    expect(activateAccount).not.toHaveBeenCalled();
  });

  it("handles expired or already-used activation tokens without exposing backend details", async () => {
    const user = userEvent.setup();
    vi.mocked(activateAccount).mockRejectedValueOnce(apiError(400));
    renderAuthPage(
      <ActivateAccountPage />,
      `/activate?token=${"d".repeat(40)}`,
    );

    await user.type(
      screen.getByLabelText("Create password"),
      "StrongPassword2026",
    );
    await user.type(
      screen.getByLabelText("Confirm password"),
      "StrongPassword2026",
    );
    await user.click(screen.getByRole("button", { name: "Activate account" }));

    expect(
      await screen.findByText(/link may be invalid, expired, or already used/i),
    ).toBeVisible();
  });

  it("supports a manually entered email token when the link is missing", async () => {
    const user = userEvent.setup();
    const token = "z".repeat(43);
    vi.mocked(activateAccount).mockResolvedValueOnce();
    renderAuthPage(<ActivateAccountPage />, "/activate");

    await user.type(screen.getByLabelText("Activation token"), token);
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.type(
      screen.getByLabelText("Create password"),
      "StrongPassword2026",
    );
    await user.type(
      screen.getByLabelText("Confirm password"),
      "StrongPassword2026",
    );
    await user.click(screen.getByRole("button", { name: "Activate account" }));

    expect(
      await screen.findByRole("heading", { name: "Your account is ready" }),
    ).toBeVisible();
    expect(activateAccount).toHaveBeenCalledTimes(1);
    expect(activateAccount).toHaveBeenCalledWith(token, "StrongPassword2026");
  });

  it("rejects a short manual token and mismatched or weak passwords", async () => {
    const user = userEvent.setup();
    renderAuthPage(<ActivateAccountPage />, "/activate");
    await user.type(screen.getByLabelText("Activation token"), "short");
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(
      screen.getByText("Enter a token containing 40 to 64 characters."),
    ).toBeVisible();
    await user.clear(screen.getByLabelText("Activation token"));
    await user.type(screen.getByLabelText("Activation token"), "a".repeat(40));
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.type(screen.getByLabelText("Create password"), "weak");
    await user.type(screen.getByLabelText("Confirm password"), "different");
    await user.click(screen.getByRole("button", { name: "Activate account" }));
    expect(
      await screen.findByText("Use at least 12 characters."),
    ).toBeVisible();
    expect(screen.getByText("Passwords do not match.")).toBeVisible();
    expect(activateAccount).not.toHaveBeenCalled();
  });

  it("keeps the captured token in memory through Strict Mode and submits once", async () => {
    const user = userEvent.setup();
    const token = "s".repeat(40);
    vi.mocked(activateAccount).mockResolvedValueOnce();
    renderAuthPage(
      <StrictMode>
        <ActivateAccountPage />
      </StrictMode>,
      `/activate?token=${token}`,
    );
    await user.type(
      screen.getByLabelText("Create password"),
      "StrongPassword2026",
    );
    await user.type(
      screen.getByLabelText("Confirm password"),
      "StrongPassword2026",
    );
    await user.click(screen.getByRole("button", { name: "Activate account" }));
    expect(
      await screen.findByRole("heading", { name: "Your account is ready" }),
    ).toBeVisible();
    expect(activateAccount).toHaveBeenCalledTimes(1);
    expect(activateAccount).toHaveBeenCalledWith(token, "StrongPassword2026");
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("does not submit a second activation while the first is pending", async () => {
    const user = userEvent.setup();
    let finishActivation = () => {};
    vi.mocked(activateAccount).mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          finishActivation = resolve;
        }),
    );
    renderAuthPage(
      <ActivateAccountPage />,
      `/activate?token=${"s".repeat(40)}`,
    );
    await user.type(
      screen.getByLabelText("Create password"),
      "StrongPassword2026",
    );
    await user.type(
      screen.getByLabelText("Confirm password"),
      "StrongPassword2026",
    );
    await user.dblClick(
      screen.getByRole("button", { name: "Activate account" }),
    );
    expect(activateAccount).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Activating…" })).toBeDisabled();
    finishActivation();
    expect(
      await screen.findByRole("heading", { name: "Your account is ready" }),
    ).toBeVisible();
  });

  it.each([400, 401, 403])(
    "keeps activation on the page after HTTP %s",
    async (status) => {
      const user = userEvent.setup();
      vi.mocked(activateAccount).mockRejectedValueOnce(apiError(status));
      renderAuthPage(
        <ActivateAccountPage />,
        `/activate?token=${"e".repeat(40)}`,
      );
      await user.type(
        screen.getByLabelText("Create password"),
        "StrongPassword2026",
      );
      await user.type(
        screen.getByLabelText("Confirm password"),
        "StrongPassword2026",
      );
      await user.click(
        screen.getByRole("button", { name: "Activate account" }),
      );
      expect(await screen.findByRole("alert")).toBeVisible();
      expect(
        screen.getByRole("heading", { name: "Activate your account" }),
      ).toBeVisible();
      expect(
        screen.queryByText("The email or password is incorrect."),
      ).not.toBeInTheDocument();
      expect(
        screen.queryByRole("link", { name: "Continue to sign in" }),
      ).not.toBeInTheDocument();
    },
  );

  it("keeps password-reset confirmation unavailable when the release gate is disabled", () => {
    setPasswordResetEnabled(false);
    vi.stubEnv("PROD", true);
    window.localStorage.setItem("VITE_PASSWORD_RESET_ENABLED", "true");
    window.sessionStorage.setItem("VITE_PASSWORD_RESET_ENABLED", "true");
    renderAuthPage(
      <ResetPasswordPage />,
      `/reset-password?token=${"b".repeat(40)}`,
    );

    expect(
      screen.getByText(/temporarily unavailable until the deployed backend/i),
    ).toBeVisible();
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
    expect(confirmPasswordReset).not.toHaveBeenCalled();
  });

  it("confirms a reset in production when explicitly enabled and clears auth state", async () => {
    setPasswordResetEnabled(true);
    vi.stubEnv("PROD", true);
    const user = userEvent.setup();
    const token = "c".repeat(40);
    vi.mocked(confirmPasswordReset).mockResolvedValueOnce();
    setAccessToken(session.accessToken);
    queryClient.setQueryData(["sensitive"], { secret: "cached" });
    renderAuthPage(
      <ResetPasswordPage />,
      `/reset-password?token=${token}`,
      <Route path="/login" element={<p>Login page</p>} />,
    );

    await user.type(
      screen.getByLabelText("New password"),
      "DifferentPassword2026",
    );
    await user.type(
      screen.getByLabelText("Confirm password"),
      "DifferentPassword2026",
    );
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(await screen.findByText("Login page")).toBeVisible();
    expect(await screen.findByText("Password reset complete")).toBeVisible();
    expect(confirmPasswordReset).toHaveBeenCalledWith(
      token,
      "DifferentPassword2026",
    );
    expect(getAccessToken()).toBeNull();
    expect(queryClient.getQueryData(["sensitive"])).toBeUndefined();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("offers manual token recovery after a missing or malformed URL token", async () => {
    setPasswordResetEnabled(true);
    const user = userEvent.setup();
    const token = "m".repeat(44);
    vi.mocked(confirmPasswordReset).mockResolvedValueOnce();
    renderAuthPage(<ResetPasswordPage />, "/reset-password?token=short");

    await user.type(screen.getByLabelText("Reset token"), token);
    await user.click(screen.getByRole("button", { name: "Continue" }));
    await user.type(
      screen.getByLabelText("New password"),
      "DifferentPassword2026",
    );
    await user.type(
      screen.getByLabelText("Confirm password"),
      "DifferentPassword2026",
    );
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(confirmPasswordReset).toHaveBeenCalledWith(
      token,
      "DifferentPassword2026",
    );
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it("shows manual recovery when the reset URL has no token", () => {
    setPasswordResetEnabled(true);
    renderAuthPage(<ResetPasswordPage />, "/reset-password");
    expect(screen.getByLabelText("Reset token")).toBeVisible();
    expect(confirmPasswordReset).not.toHaveBeenCalled();
  });

  it("rejects mismatched and over-limit UTF-8 passwords without changing their value", async () => {
    setPasswordResetEnabled(true);
    const user = userEvent.setup();
    renderAuthPage(
      <ResetPasswordPage />,
      `/reset-password?token=${"d".repeat(40)}`,
    );

    await user.type(
      screen.getByLabelText("New password"),
      "DifferentPassword2026",
    );
    await user.type(screen.getByLabelText("Confirm password"), "not-the-same");
    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(await screen.findByText("Passwords do not match.")).toBeVisible();

    await user.clear(screen.getByLabelText("New password"));
    await user.clear(screen.getByLabelText("Confirm password"));
    const tooManyBytes = "é".repeat(37);
    await user.type(screen.getByLabelText("New password"), tooManyBytes);
    await user.type(screen.getByLabelText("Confirm password"), tooManyBytes);
    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(
      await screen.findByText("Use no more than 72 UTF-8 bytes."),
    ).toBeVisible();
    expect(confirmPasswordReset).not.toHaveBeenCalled();
  });

  it.each([
    [400, /invalid, expired, already used, or revoked/i],
    [403, /reset was blocked by the service/i],
    [413, /request is too large to process/i],
    [503, /temporarily unavailable/i],
    [500, /could not be completed/i],
  ])("shows safe reset feedback for HTTP %s", async (status, message) => {
    setPasswordResetEnabled(true);
    const user = userEvent.setup();
    vi.mocked(confirmPasswordReset).mockRejectedValueOnce(apiError(status));
    renderAuthPage(
      <ResetPasswordPage />,
      `/reset-password?token=${"e".repeat(40)}`,
    );

    await user.type(
      screen.getByLabelText("New password"),
      "DifferentPassword2026",
    );
    await user.type(
      screen.getByLabelText("Confirm password"),
      "DifferentPassword2026",
    );
    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.queryByText(/sensitive server message/i)).toBeNull();
  });

  it("uses Retry-After for confirmation throttling and applies a fallback delay without it", async () => {
    setPasswordResetEnabled(true);
    const user = userEvent.setup();
    vi.mocked(confirmPasswordReset).mockRejectedValueOnce(
      new ApiError({
        status: 429,
        message: "Too many attempts",
        fieldErrors: {},
        kind: "http",
        retryAt: Date.now() + 60_000,
      }),
    );
    renderAuthPage(
      <ResetPasswordPage />,
      `/reset-password?token=${"f".repeat(40)}`,
    );

    await user.type(
      screen.getByLabelText("New password"),
      "DifferentPassword2026",
    );
    await user.type(
      screen.getByLabelText("Confirm password"),
      "DifferentPassword2026",
    );
    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(
      await screen.findByText(/wait \d+ seconds before trying again/i),
    ).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Update password" }),
    ).toBeDisabled();
  });

  it("uses a conservative client delay for confirmation 429 without Retry-After", async () => {
    setPasswordResetEnabled(true);
    const user = userEvent.setup();
    vi.mocked(confirmPasswordReset).mockRejectedValueOnce(
      new ApiError({
        status: 429,
        message: "Too many attempts",
        fieldErrors: {},
        kind: "http",
      }),
    );
    renderAuthPage(
      <ResetPasswordPage />,
      `/reset-password?token=${"i".repeat(40)}`,
    );

    await user.type(
      screen.getByLabelText("New password"),
      "DifferentPassword2026",
    );
    await user.type(
      screen.getByLabelText("Confirm password"),
      "DifferentPassword2026",
    );
    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(
      await screen.findByText(/client-side retry delay: \d+ seconds/i),
    ).toBeVisible();
    expect(
      screen.getByText(/server limits may continue afterward/i),
    ).toBeVisible();
  });

  it("does not automatically retry a network-failed reset and permits manual retry", async () => {
    setPasswordResetEnabled(true);
    const user = userEvent.setup();
    vi.mocked(confirmPasswordReset)
      .mockRejectedValueOnce(apiError(null, "network"))
      .mockResolvedValueOnce();
    renderAuthPage(
      <ResetPasswordPage />,
      `/reset-password?token=${"j".repeat(40)}`,
      <Route path="/login" element={<p>Login page</p>} />,
    );
    await user.type(
      screen.getByLabelText("New password"),
      "DifferentPassword2026",
    );
    await user.type(
      screen.getByLabelText("Confirm password"),
      "DifferentPassword2026",
    );
    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "couldn’t connect to WorkMark",
    );
    expect(confirmPasswordReset).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(await screen.findByText("Login page")).toBeVisible();
    expect(confirmPasswordReset).toHaveBeenCalledTimes(2);
  });

  it("prevents concurrent reset submissions", async () => {
    setPasswordResetEnabled(true);
    const user = userEvent.setup();
    let finish!: () => void;
    vi.mocked(confirmPasswordReset).mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          finish = resolve;
        }),
    );
    renderAuthPage(
      <ResetPasswordPage />,
      `/reset-password?token=${"g".repeat(40)}`,
    );
    await user.type(
      screen.getByLabelText("New password"),
      "DifferentPassword2026",
    );
    await user.type(
      screen.getByLabelText("Confirm password"),
      "DifferentPassword2026",
    );
    await user.dblClick(
      screen.getByRole("button", { name: "Update password" }),
    );
    expect(confirmPasswordReset).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Updating…" })).toBeDisabled();
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0);
    finish();
  });

  it("handles invalid or expired reset tokens with a generic recovery message", async () => {
    setPasswordResetEnabled(true);
    const user = userEvent.setup();
    vi.mocked(confirmPasswordReset).mockRejectedValueOnce(apiError(400));
    renderAuthPage(
      <ResetPasswordPage />,
      `/reset-password?token=${"h".repeat(40)}`,
    );

    await user.type(
      screen.getByLabelText("New password"),
      "DifferentPassword2026",
    );
    await user.type(
      screen.getByLabelText("Confirm password"),
      "DifferentPassword2026",
    );
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /request new reset instructions/i,
    );
  });
});
