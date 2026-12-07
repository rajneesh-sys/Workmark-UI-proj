import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { requestPasswordReset } from "../../services/api/auth-api";
import { ApiError } from "../../services/api/ApiError";
import { getAuthErrorMessage } from "./auth-errors";
import { AuthPageLayout } from "./AuthPageLayout";
import { emailSchema, type EmailFormValues } from "./login-schema";

const genericSuccess =
  "If an eligible account matches that email, password-reset instructions may be sent. Email delivery may take some time.";
const clientRetryDelayMs = 30_000;

export function ForgotPasswordPage() {
  const mutation = useMutation({
    mutationFn: requestPasswordReset,
    retry: false,
  });
  const submitting = useRef(false);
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
  } = useForm<EmailFormValues>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = async ({ email }: EmailFormValues) => {
    if (submitting.current || (retryAt !== null && Date.now() < retryAt))
      return;
    submitting.current = true;
    mutation.reset();
    try {
      await mutation.mutateAsync(email);
      setRetryAt(null);
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        setRetryAfterProvided(error.retryAt !== null);
        setNow(Date.now());
        setRetryAt(error.retryAt ?? Date.now() + clientRetryDelayMs);
      }
    } finally {
      submitting.current = false;
    }
  };

  return (
    <AuthPageLayout
      eyebrow="Account recovery"
      title="Forgot your password?"
      description="Enter your work email. If an eligible account matches, instructions may be sent; email delivery can take some time."
    >
      <form
        className="auth-form"
        onSubmit={(event) => void handleSubmit(onSubmit)(event)}
        noValidate
      >
        <div className="form-field">
          <label className="form-field__label" htmlFor="recovery-email">
            Email address
          </label>
          <Input
            id="recovery-email"
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "recovery-email-error" : undefined}
            {...register("email")}
          />
          {errors.email ? (
            <span className="form-field__error" id="recovery-email-error">
              {errors.email.message}
            </span>
          ) : null}
        </div>
        {mutation.isSuccess ? (
          <div className="auth-form__message" role="status">
            <p>{genericSuccess}</p>
            <p>
              Check your inbox and spam folder. A 202 acknowledgement does not
              confirm email delivery. If you already requested a reset, use
              existing unexpired instructions; repeated requests may be limited.
            </p>
          </div>
        ) : null}
        {mutation.error ? (
          <p
            className="auth-form__message auth-form__message--error"
            role="alert"
          >
            {getRecoveryErrorMessage(mutation.error)}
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
          disabled={mutation.isPending || remainingSeconds > 0}
        >
          {mutation.isPending ? (
            <>
              <LoaderCircle
                className="auth-form__spinner"
                size={16}
                aria-hidden
              />
              Sending…
            </>
          ) : mutation.isSuccess ? (
            "Request instructions again"
          ) : (
            "Send instructions"
          )}
        </Button>
        <Link to="/login" className="auth-form__back-link">
          Back to sign in
        </Link>
      </form>
    </AuthPageLayout>
  );
}

function getRecoveryErrorMessage(error: unknown): string {
  if (error instanceof ApiError && error.status === 413) {
    return "This request is too large to process. Check the email address and try again.";
  }
  if (error instanceof ApiError && error.status === 429) {
    return "Password-reset requests are temporarily rate-limited. Please wait and try again.";
  }
  if (error instanceof ApiError && error.status === 503) {
    return "Password-reset requests are temporarily unavailable. Please try again later.";
  }
  if (error instanceof ApiError && error.status === 500) {
    return "We couldn’t process the request right now. Please try again later.";
  }
  return getAuthErrorMessage(error);
}
