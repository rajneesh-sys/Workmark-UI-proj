import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { environment } from "../../config/environment";
import { useToast } from "../../components/ui/Toast";
import {
  activateAccount,
  confirmPasswordReset,
} from "../../services/api/auth-api";
import { ApiError } from "../../services/api/ApiError";
import { getAuthErrorMessage } from "./auth-errors";
import { useAuth } from "./AuthProvider";
import { AuthPageLayout } from "./AuthPageLayout";
import {
  activationSchema,
  resetPasswordSchema,
  type ActivationFormValues,
  type ResetPasswordFormValues,
} from "./login-schema";

export function ActivateAccountPage() {
  const urlToken = useActionTokenFromUrl();
  const [manualToken, setManualToken] = useState("");
  const [enteredToken, setEnteredToken] = useState("");
  const [tokenError, setTokenError] = useState(false);
  const token = isValidAccountToken(urlToken) ? urlToken : manualToken;
  const { isAuthenticated } = useAuth();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const submitting = useRef(false);
  const mutation = useMutation({
    mutationFn: (password: string) => activateAccount(token ?? "", password),
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ActivationFormValues>({
    resolver: zodResolver(activationSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = async ({ password }: ActivationFormValues) => {
    if (!isValidAccountToken(token) || submitting.current) return;
    submitting.current = true;
    mutation.reset();
    try {
      await mutation.mutateAsync(password);
    } catch {
      // The mutation error is rendered below with a safe, normalized message.
    } finally {
      submitting.current = false;
    }
  };

  return (
    <AuthPageLayout
      eyebrow="Account setup"
      title={
        mutation.isSuccess ? "Your account is ready" : "Activate your account"
      }
      description={
        mutation.isSuccess
          ? isAuthenticated
            ? "The invited account has been activated. Your current session is unchanged."
            : "Your password has been set. Sign in to continue."
          : "Choose a password to finish setting up your WorkMark account."
      }
    >
      {!isValidAccountToken(token) ? (
        <form
          className="auth-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!isValidAccountToken(enteredToken)) {
              setTokenError(true);
              return;
            }
            setManualToken(enteredToken);
            setEnteredToken("");
            setTokenError(false);
          }}
        >
          <p
            className="auth-form__message auth-form__message--error"
            role="alert"
          >
            This activation link is missing or invalid. Enter the one-time token
            from your invitation, or ask your administrator for a new one.
          </p>
          <div className="form-field">
            <label className="form-field__label" htmlFor="activation-token">
              Activation token
            </label>
            <Input
              id="activation-token"
              type="password"
              autoComplete="off"
              spellCheck={false}
              maxLength={64}
              value={enteredToken}
              onChange={(event) => setEnteredToken(event.target.value)}
              aria-invalid={tokenError}
              aria-describedby={
                tokenError ? "activation-token-error" : undefined
              }
            />
            {tokenError ? (
              <span className="form-field__error" id="activation-token-error">
                Enter a token containing 40 to 64 characters.
              </span>
            ) : null}
          </div>
          <Button type="submit" className="auth-form__submit">
            Continue
          </Button>
          <Link to="/login" className="auth-form__back-link">
            Back to sign in
          </Link>
        </form>
      ) : mutation.isSuccess ? (
        <div className="auth-form">
          <p className="auth-form__message" role="status">
            Account activation completed successfully.
          </p>
          <Link
            className="button button--primary auth-form__submit"
            to={isAuthenticated ? "/workspace" : "/login"}
          >
            {isAuthenticated ? "Continue to workspace" : "Continue to sign in"}
          </Link>
        </div>
      ) : (
        <form
          className="auth-form"
          onSubmit={(event) => void handleSubmit(onSubmit)(event)}
          noValidate
        >
          <div className="form-field">
            <label className="form-field__label" htmlFor="activation-password">
              Create password
            </label>
            <div className="auth-form__password">
              <Input
                id="activation-password"
                type={passwordVisible ? "text" : "password"}
                autoComplete="new-password"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password
                    ? "activation-password-error"
                    : "activation-password-hint"
                }
                {...register("password")}
              />
              <PasswordVisibilityToggle
                visible={passwordVisible}
                onToggle={() => setPasswordVisible((visible) => !visible)}
              />
            </div>
            {errors.password ? (
              <span
                className="form-field__error"
                id="activation-password-error"
              >
                {errors.password.message}
              </span>
            ) : (
              <span className="form-field__hint" id="activation-password-hint">
                At least 12 characters; no more than 72 UTF-8 bytes.
              </span>
            )}
          </div>
          <div className="form-field">
            <label
              className="form-field__label"
              htmlFor="activation-confirm-password"
            >
              Confirm password
            </label>
            <Input
              id="activation-confirm-password"
              type={passwordVisible ? "text" : "password"}
              autoComplete="new-password"
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={
                errors.confirmPassword
                  ? "activation-confirm-password-error"
                  : undefined
              }
              {...register("confirmPassword")}
            />
            {errors.confirmPassword ? (
              <span
                className="form-field__error"
                id="activation-confirm-password-error"
              >
                {errors.confirmPassword.message}
              </span>
            ) : null}
          </div>
          {mutation.error ? (
            <p
              className="auth-form__message auth-form__message--error"
              role="alert"
            >
              {getActivationErrorMessage(mutation.error)}
            </p>
          ) : null}
          <Button
            type="submit"
            size="lg"
            className="auth-form__submit"
            disabled={mutation.isPending}
          >
            {mutation.isPending ? (
              <>
                <LoaderCircle
                  className="auth-form__spinner"
                  size={16}
                  aria-hidden
                />
                Activating…
              </>
            ) : (
              "Activate account"
            )}
          </Button>
        </form>
      )}
    </AuthPageLayout>
  );
}

export function ResetPasswordPage() {
  const urlToken = useActionTokenFromUrl();
  const [manualToken, setManualToken] = useState("");
  const [enteredToken, setEnteredToken] = useState("");
  const [tokenError, setTokenError] = useState(false);
  const token = isValidAccountToken(urlToken) ? urlToken : manualToken;
  const navigate = useNavigate();
  const { clearSession } = useAuth();
  const { toast } = useToast();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const submitting = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [resetError, setResetError] = useState<unknown>(null);
  const [resetSucceeded, setResetSucceeded] = useState(false);
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const [retryAfterProvided, setRetryAfterProvided] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const remainingSeconds = retryAt
    ? Math.max(0, Math.ceil((retryAt - now) / 1000))
    : 0;
  useEffect(() => {
    if (!retryAt) return;
    const timer = window.setInterval(() => {
      const currentTime = Date.now();
      setNow(currentTime);
      if (currentTime >= retryAt) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [retryAt]);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: "", confirmPassword: "" },
  });

  const onSubmit = async ({ newPassword }: ResetPasswordFormValues) => {
    if (
      !environment.passwordResetEnabled ||
      !isValidAccountToken(token) ||
      submitting.current ||
      (retryAt !== null && Date.now() < retryAt)
    ) {
      return;
    }
    submitting.current = true;
    setIsSubmitting(true);
    setResetError(null);
    try {
      await confirmPasswordReset(token, newPassword);
      setResetSucceeded(true);
      clearSession();
      toast({
        title: "Password reset complete",
        description: "Sign in with your new password.",
      });
      navigate("/login", { replace: true });
    } catch (error) {
      setResetError(error);
      if (error instanceof ApiError && error.status === 429) {
        const retryAt = error.retryAt ?? Date.now() + 30_000;
        setRetryAfterProvided(error.retryAt !== null);
        setNow(Date.now());
        setRetryAt(retryAt);
      }
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <AuthPageLayout
      eyebrow="Account recovery"
      title="Choose a new password"
      description="Set a new password for your WorkMark account."
    >
      {!environment.passwordResetEnabled ? (
        <div className="auth-form">
          <p className="auth-form__message" role="status">
            Password reset confirmation is temporarily unavailable until the
            deployed backend has been verified.
          </p>
          <Link to="/forgot-password" className="auth-form__back-link">
            Request reset instructions
          </Link>
        </div>
      ) : !isValidAccountToken(token) ? (
        <form
          className="auth-form"
          onSubmit={(event) => {
            event.preventDefault();
            if (!isValidAccountToken(enteredToken)) {
              setTokenError(true);
              return;
            }
            setManualToken(enteredToken);
            setEnteredToken("");
            setTokenError(false);
          }}
        >
          <p
            className="auth-form__message auth-form__message--error"
            role="alert"
          >
            This reset link is missing or invalid. Enter the one-time token from
            your email, or request new reset instructions.
          </p>
          <div className="form-field">
            <label className="form-field__label" htmlFor="reset-token">
              Reset token
            </label>
            <Input
              id="reset-token"
              type="password"
              autoComplete="off"
              spellCheck={false}
              maxLength={64}
              value={enteredToken}
              onChange={(event) => setEnteredToken(event.target.value)}
              aria-invalid={tokenError}
              aria-describedby={tokenError ? "reset-token-error" : undefined}
            />
            {tokenError ? (
              <span className="form-field__error" id="reset-token-error">
                Enter a token containing 40 to 64 characters.
              </span>
            ) : null}
          </div>
          <Button type="submit" className="auth-form__submit">
            Continue
          </Button>
          <Link to="/forgot-password" className="auth-form__back-link">
            Request new reset instructions
          </Link>
        </form>
      ) : resetSucceeded ? (
        <div className="auth-form">
          <p className="auth-form__message" role="status">
            Your password was updated. Redirecting to sign in.
          </p>
        </div>
      ) : (
        <form
          className="auth-form"
          onSubmit={(event) => void handleSubmit(onSubmit)(event)}
          noValidate
        >
          <div className="form-field">
            <label className="form-field__label" htmlFor="reset-password">
              New password
            </label>
            <div className="auth-form__password">
              <Input
                id="reset-password"
                type={passwordVisible ? "text" : "password"}
                autoComplete="new-password"
                aria-invalid={Boolean(errors.newPassword)}
                aria-describedby={
                  errors.newPassword
                    ? "reset-password-error"
                    : "reset-password-hint"
                }
                {...register("newPassword")}
              />
              <PasswordVisibilityToggle
                visible={passwordVisible}
                onToggle={() => setPasswordVisible((visible) => !visible)}
              />
            </div>
            {errors.newPassword ? (
              <span className="form-field__error" id="reset-password-error">
                {errors.newPassword.message}
              </span>
            ) : (
              <span className="form-field__hint" id="reset-password-hint">
                At least 12 characters; no more than 72 UTF-16 code units or 72
                UTF-8 bytes.
              </span>
            )}
          </div>
          <div className="form-field">
            <label
              className="form-field__label"
              htmlFor="reset-confirm-password"
            >
              Confirm password
            </label>
            <Input
              id="reset-confirm-password"
              type={passwordVisible ? "text" : "password"}
              autoComplete="new-password"
              aria-invalid={Boolean(errors.confirmPassword)}
              aria-describedby={
                errors.confirmPassword
                  ? "reset-confirm-password-error"
                  : undefined
              }
              {...register("confirmPassword")}
            />
            {errors.confirmPassword ? (
              <span
                className="form-field__error"
                id="reset-confirm-password-error"
              >
                {errors.confirmPassword.message}
              </span>
            ) : null}
          </div>
          {resetError ? (
            <p
              className="auth-form__message auth-form__message--error"
              role="alert"
            >
              {getResetErrorMessage(resetError)}
            </p>
          ) : null}
          {remainingSeconds > 0 ? (
            <p className="auth-form__message" role="status">
              {retryAfterProvided
                ? `Wait ${remainingSeconds} seconds before trying again.`
                : `Client-side retry delay: ${remainingSeconds} seconds. Server limits may continue afterward.`}
            </p>
          ) : null}
          <Button
            type="submit"
            size="lg"
            className="auth-form__submit"
            disabled={isSubmitting || remainingSeconds > 0}
          >
            {isSubmitting ? (
              <>
                <LoaderCircle
                  className="auth-form__spinner"
                  size={16}
                  aria-hidden
                />
                Updating…
              </>
            ) : (
              "Update password"
            )}
          </Button>
          <Link to="/forgot-password" className="auth-form__back-link">
            Request new reset instructions
          </Link>
        </form>
      )}
    </AuthPageLayout>
  );
}

function isValidAccountToken(token: string | null): token is string {
  return (
    token !== null &&
    token.trim().length > 0 &&
    token.length >= 40 &&
    token.length <= 64
  );
}

function useActionTokenFromUrl() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [token] = useState(() => searchParams.get("token"));

  useLayoutEffect(() => {
    if (!searchParams.has("token")) return;

    const sanitizedParams = new URLSearchParams(searchParams);
    sanitizedParams.delete("token");
    setSearchParams(sanitizedParams, { replace: true });
  }, [searchParams, setSearchParams]);

  return token;
}

function getActivationErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 400) {
    return "We couldn’t activate this account. The link may be invalid, expired, or already used; check the password requirements or contact your administrator.";
  }
  if (error instanceof ApiError && error.status === 409) {
    return "This account cannot be activated right now. Contact your administrator.";
  }
  if (error instanceof ApiError && error.status === 401) {
    return "We couldn’t verify this activation request. Check the link or contact your administrator.";
  }
  return getAuthErrorMessage(error);
}

function getResetErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 400) {
    return "This reset link is invalid, expired, already used, or revoked. Request new reset instructions.";
  }
  if (error instanceof ApiError && error.status === 413) {
    return "This password-reset request is too large to process. Choose a shorter password and try again.";
  }
  if (error instanceof ApiError && error.status === 429) {
    return "Too many password-reset attempts. Wait before trying again.";
  }
  if (error instanceof ApiError && error.status === 503) {
    return "Password reset is temporarily unavailable. Please try again later.";
  }
  if (error instanceof ApiError && error.status === 401) {
    return "We couldn’t verify this reset link. Request new reset instructions.";
  }
  if (error instanceof ApiError && error.status === 403) {
    return "Password reset was blocked by the service. Contact your administrator for assistance.";
  }
  return getAuthErrorMessage(error);
}

function PasswordVisibilityToggle({
  visible,
  onToggle,
}: {
  visible: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      className="auth-form__password-toggle"
      aria-label={visible ? "Hide password" : "Show password"}
      aria-pressed={visible}
      onClick={onToggle}
    >
      {visible ? (
        <EyeOff size={17} aria-hidden="true" />
      ) : (
        <Eye size={17} aria-hidden="true" />
      )}
    </button>
  );
}
