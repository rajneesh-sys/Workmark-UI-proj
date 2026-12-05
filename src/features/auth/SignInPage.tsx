import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { login } from "../../services/api/auth-api";
import { ApiError } from "../../services/api/ApiError";
import { useAuth } from "./AuthProvider";
import { AuthPageLayout } from "./AuthPageLayout";
import { getAuthErrorMessage } from "./auth-errors";
import { loginSchema, type LoginFormValues } from "./login-schema";
import { getRoleLandingPath } from "./permissions";

export function SignInPage() {
  const { establishSession } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const mutation = useMutation({ mutationFn: login });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit(async (values) => {
    mutation.reset();
    try {
      const session = await mutation.mutateAsync(values);
      establishSession(session);
      navigate(
        getPostLoginPath(location.state) ??
          getRoleLandingPath(session.user.role),
        { replace: true },
      );
    } catch {
      // The mutation error is rendered below with a safe, normalized message.
    }

    function getPostLoginPath(state: unknown): string | null {
      if (!state || typeof state !== "object" || !("from" in state))
        return null;
      const from = state.from;
      if (!from || typeof from !== "object" || !("pathname" in from))
        return null;
      const pathname = from.pathname;
      if (
        typeof pathname !== "string" ||
        !pathname.startsWith("/") ||
        pathname.startsWith("//") ||
        pathname === "/" ||
        [
          "/login",
          "/forgot-password",
          "/activate",
          "/reset-password",
          "/unauthorized",
        ].includes(pathname)
      ) {
        return null;
      }
      return pathname;
    }
  });

  const errorMessage =
    mutation.error instanceof ApiError && mutation.error.status === 401
      ? "The email or password is incorrect."
      : mutation.error
        ? getAuthErrorMessage(mutation.error)
        : null;

  return (
    <AuthPageLayout
      eyebrow="Welcome back"
      title="Sign in to WorkMark"
      description="Use your work account to continue to your workspace."
    >
      <form className="auth-form" onSubmit={onSubmit} noValidate>
        <div className="form-field">
          <label className="form-field__label" htmlFor="login-email">
            Email address
          </label>
          <Input
            id="login-email"
            type="email"
            autoComplete="username"
            placeholder="you@company.com"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "login-email-error" : undefined}
            {...register("email")}
          />
          {errors.email ? (
            <span className="form-field__error" id="login-email-error">
              {errors.email.message}
            </span>
          ) : null}
        </div>
        <div className="form-field">
          <div className="auth-form__label-row">
            <label className="form-field__label" htmlFor="login-password">
              Password
            </label>
            <Link to="/forgot-password" className="auth-form__link">
              Forgot password?
            </Link>
          </div>
          <div className="auth-form__password">
            <Input
              id="login-password"
              type={passwordVisible ? "text" : "password"}
              autoComplete="current-password"
              aria-invalid={Boolean(errors.password)}
              aria-describedby={
                errors.password ? "login-password-error" : undefined
              }
              {...register("password")}
            />
            <button
              type="button"
              className="auth-form__password-toggle"
              aria-label={passwordVisible ? "Hide password" : "Show password"}
              aria-pressed={passwordVisible}
              onClick={() => setPasswordVisible((visible) => !visible)}
            >
              {passwordVisible ? (
                <EyeOff size={17} aria-hidden="true" />
              ) : (
                <Eye size={17} aria-hidden="true" />
              )}
            </button>
          </div>
          {errors.password ? (
            <span className="form-field__error" id="login-password-error">
              {errors.password.message}
            </span>
          ) : null}
        </div>
        {errorMessage ? (
          <p
            className="auth-form__message auth-form__message--error"
            role="alert"
          >
            {errorMessage}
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
              Signing in…
            </>
          ) : (
            "Sign in"
          )}
        </Button>
      </form>
    </AuthPageLayout>
  );
}
