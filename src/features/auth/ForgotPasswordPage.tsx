import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { LoaderCircle } from "lucide-react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { requestPasswordReset } from "../../services/api/auth-api";
import { getAuthErrorMessage } from "./auth-errors";
import { AuthPageLayout } from "./AuthPageLayout";
import { emailSchema, type EmailFormValues } from "./login-schema";

const genericSuccess =
  "If an eligible account matches that email, password-reset instructions will be sent.";

export function ForgotPasswordPage() {
  const mutation = useMutation({ mutationFn: requestPasswordReset });
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<EmailFormValues>({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: "" },
  });

  const onSubmit = handleSubmit(async ({ email }) => {
    mutation.reset();
    try {
      await mutation.mutateAsync(email);
    } catch {
      // The mutation error is rendered below with a safe, normalized message.
    }
  });

  return (
    <AuthPageLayout
      eyebrow="Account recovery"
      title="Forgot your password?"
      description="Enter your work email and, if the account is eligible, we’ll send password-reset instructions."
    >
      <form className="auth-form" onSubmit={onSubmit} noValidate>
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
          <p className="auth-form__message" role="status">
            {genericSuccess}
          </p>
        ) : null}
        {mutation.error ? (
          <p
            className="auth-form__message auth-form__message--error"
            role="alert"
          >
            {getAuthErrorMessage(mutation.error)}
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
              Sending…
            </>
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
