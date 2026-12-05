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
import { getAccessToken } from "../../services/api/access-token";
import { AuthProvider } from "./AuthProvider";
import { ActivateAccountPage, ResetPasswordPage } from "./AccountTokenPages";
import { ForgotPasswordPage } from "./ForgotPasswordPage";
import { SignInPage } from "./SignInPage";
import { UserRole } from "../../types/auth";

vi.mock("../../services/api/auth-api", () => ({
  activateAccount: vi.fn(),
  confirmPasswordReset: vi.fn(),
  login: vi.fn(),
  requestPasswordReset: vi.fn(),
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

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
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="*" element={element} />
            {additionalRoutes}
          </Routes>
        </MemoryRouter>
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
        "If an eligible account matches that email, password-reset instructions will be sent.",
      ),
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
    expect(await screen.findByText(/try again in \d+ seconds/i)).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Send instructions" }),
    ).toBeDisabled();
  });

  it("allows retry without inventing a countdown for a 429 without Retry-After", async () => {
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
      "Too many attempts",
    );
    expect(screen.queryByText(/try again in \d+ seconds/i)).toBeNull();
    expect(
      screen.getByRole("button", { name: "Send instructions" }),
    ).toBeEnabled();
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

  it("keeps password-reset confirmation unavailable outside development", () => {
    vi.stubEnv("DEV", false);
    renderAuthPage(
      <ResetPasswordPage />,
      `/reset-password?token=${"b".repeat(40)}`,
    );

    expect(
      screen.getByText(/unavailable here until backend request-validation/i),
    ).toBeVisible();
    expect(screen.queryByLabelText("New password")).not.toBeInTheDocument();
    expect(confirmPasswordReset).not.toHaveBeenCalled();
    vi.unstubAllEnvs();
  });

  it("submits password reset only in development using the verified DTO", async () => {
    vi.stubEnv("DEV", true);
    const user = userEvent.setup();
    const token = "c".repeat(40);
    vi.mocked(confirmPasswordReset).mockResolvedValueOnce();
    renderAuthPage(<ResetPasswordPage />, `/reset-password?token=${token}`);

    await user.type(
      screen.getByLabelText("New password"),
      "DifferentPassword2026",
    );
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(
      await screen.findByText(
        "Your password was updated. Sign in with your new password.",
      ),
    ).toBeVisible();
    expect(confirmPasswordReset).toHaveBeenCalledWith(
      token,
      "DifferentPassword2026",
    );
    vi.unstubAllEnvs();
  });

  it("handles invalid or expired reset tokens with a generic recovery message", async () => {
    vi.stubEnv("DEV", true);
    const user = userEvent.setup();
    vi.mocked(confirmPasswordReset).mockRejectedValueOnce(apiError(400));
    renderAuthPage(
      <ResetPasswordPage />,
      `/reset-password?token=${"e".repeat(40)}`,
    );

    await user.type(
      screen.getByLabelText("New password"),
      "DifferentPassword2026",
    );
    await user.click(screen.getByRole("button", { name: "Update password" }));

    expect(
      await screen.findByText(
        /password requirements and make sure the reset link/i,
      ),
    ).toBeVisible();
    vi.unstubAllEnvs();
  });
});
