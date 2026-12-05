import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useLayoutEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import {
  activateAccount,
  confirmPasswordReset,
} from "../../services/api/auth-api";
import { ApiError } from "../../services/api/ApiError";
import { getAuthErrorMessage } from "./auth-errors";
import { AuthPageLayout } from "./AuthPageLayout";
import {
  activationSchema,
  resetPasswordSchema,
  type ActivationFormValues,
  type ResetPasswordFormValues,
} from "./login-schema";

export function ActivateAccountPage() {
  const token = useActionTokenFromUrl();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const mutation = useMutation({
    mutationFn: (password: string) => activateAccount(token ?? "", password),
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ActivationFormValues>({
    resolver: zodResolver(activationSchema),
    defaultValues: { password: "" },
  });

  const onSubmit = handleSubmit(async ({ password }) => {
    if (!isValidAccountToken(token)) return;
    mutation.reset();
    try {
      await mutation.mutateAsync(password);
    } catch {
      // The mutation error is rendered below with a safe, normalized message.
    }
  });

  return (
    <AuthPageLayout
      eyebrow="Account setup"
      title={
        mutation.isSuccess ? "Your account is ready" : "Activate your account"
      }
      description={
        mutation.isSuccess
          ? "Your password has been set. Sign in to continue."
          : "Choose a password to finish setting up your WorkMark account."
      }
    >
      {!isValidAccountToken(token) ? (
        <div className="auth-form">
          <p
            className="auth-form__message auth-form__message--error"
            role="alert"
          >
            This activation link is missing or invalid. Ask your administrator
            for a new invitation.
          </p>
          <Link to="/login" className="auth-form__back-link">
            Back to sign in
          </Link>
        </div>
      ) : mutation.isSuccess ? (
        <Link className="button button--primary auth-form__submit" to="/login">
          Continue to sign in
        </Link>
      ) : (
        <form className="auth-form" onSubmit={onSubmit} noValidate>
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
  const token = useActionTokenFromUrl();
  const navigate = useNavigate();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const mutation = useMutation({
    mutationFn: (newPassword: string) =>
      confirmPasswordReset(token ?? "", newPassword),
  });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { newPassword: "" },
  });

  const onSubmit = handleSubmit(async ({ newPassword }) => {
    if (!isValidAccountToken(token) || !import.meta.env.DEV) return;
    mutation.reset();
    try {
      await mutation.mutateAsync(newPassword);
    } catch {
      // The mutation error is rendered below with a safe, normalized message.
    }
  });

  return (
    <AuthPageLayout
      eyebrow="Account recovery"
      title="Choose a new password"
      description="Set a new password for your WorkMark account."
    >
      {!import.meta.env.DEV ? (
        <div className="auth-form">
          <p className="auth-form__message" role="status">
            Password reset confirmation is unavailable here until backend
            request-validation behavior has been independently verified.
          </p>
          <Link to="/login" className="auth-form__back-link">
            Back to sign in
          </Link>
        </div>
      ) : !isValidAccountToken(token) ? (
        <div className="auth-form">
          <p
            className="auth-form__message auth-form__message--error"
            role="alert"
          >
            This reset link is missing or invalid. Request a new password-reset
            email.
          </p>
          <Link to="/forgot-password" className="auth-form__back-link">
            Request another link
          </Link>
        </div>
      ) : mutation.isSuccess ? (
        <div className="auth-form">
          <p className="auth-form__message" role="status">
            Your password was updated. Sign in with your new password.
          </p>
          <Button
            type="button"
            className="auth-form__submit"
            onClick={() => navigate("/login", { replace: true })}
          >
            Continue to sign in
          </Button>
        </div>
      ) : (
        <form className="auth-form" onSubmit={onSubmit} noValidate>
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
                At least 12 characters; no more than 72 UTF-8 bytes.
              </span>
            )}
          </div>
          {mutation.error ? (
            <p
              className="auth-form__message auth-form__message--error"
              role="alert"
            >
              {getResetErrorMessage(mutation.error)}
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
                Updating…
              </>
            ) : (
              "Update password"
            )}
          </Button>
        </form>
      )}
    </AuthPageLayout>
  );
}

function isValidAccountToken(token: string | null): token is string {
  return token !== null && token.length >= 40 && token.length <= 64;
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
  return getAuthErrorMessage(error);
}

function getResetErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 400) {
    return "We couldn’t update your password. Check password requirements and make sure the reset link is valid and unexpired.";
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
