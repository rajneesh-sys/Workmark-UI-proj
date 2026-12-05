import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { LoaderCircle, LockKeyhole } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/Card";
import { ErrorState } from "../../components/ui/ErrorState";
import { Input } from "../../components/ui/Input";
import { Skeleton } from "../../components/ui/Skeleton";
import { useToast } from "../../components/ui/Toast";
import { queryKeys } from "../../services/query/query-keys";
import { getCurrentUser } from "../../services/api/auth-api";
import { UserRole } from "../../types/auth";
import { useAuth } from "../auth/AuthProvider";
import { roleLabels } from "../../config/navigation";
import { getMyCompany } from "../companies/companies-api";
import { changePassword } from "./accounts-api";

const passwordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: z
      .string()
      .min(12, "Use at least 12 characters.")
      .max(72, "Use no more than 72 characters."),
  })
  .refine((value) => value.currentPassword !== value.newPassword, {
    message: "Choose a new password different from your current password.",
    path: ["newPassword"],
  });

type PasswordFormValues = z.infer<typeof passwordSchema>;

function PasswordChangeForm() {
  const { clearSession } = useAuth();
  const { toast } = useToast();
  const form = useForm<PasswordFormValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { currentPassword: "", newPassword: "" },
  });
  const mutation = useMutation({
    mutationFn: changePassword,
    retry: false,
    onSuccess: () => {
      toast({
        title: "Password changed",
        description:
          "All current sessions were invalidated. Please sign in again.",
      });
      clearSession();
    },
  });

  return (
    <form
      className="feature-form feature-form--single"
      onSubmit={form.handleSubmit((values) => mutation.mutate(values))}
      noValidate
    >
      {mutation.isError ? (
        <p className="form-alert" role="alert">
          {mutation.error.message}
        </p>
      ) : null}
      <div className="form-field">
        <label htmlFor="account-current-password">Current password</label>
        <Input
          id="account-current-password"
          type="password"
          autoComplete="current-password"
          aria-invalid={Boolean(form.formState.errors.currentPassword)}
          {...form.register("currentPassword")}
        />
        {form.formState.errors.currentPassword?.message ? (
          <span className="field-error">
            {form.formState.errors.currentPassword.message}
          </span>
        ) : null}
      </div>
      <div className="form-field">
        <label htmlFor="account-new-password">New password</label>
        <Input
          id="account-new-password"
          type="password"
          autoComplete="new-password"
          aria-invalid={Boolean(form.formState.errors.newPassword)}
          {...form.register("newPassword")}
        />
        {form.formState.errors.newPassword?.message ? (
          <span className="field-error">
            {form.formState.errors.newPassword.message}
          </span>
        ) : null}
        <small>
          Use 12–72 characters. The backend applies additional password policy
          checks.
        </small>
      </div>
      <div className="feature-form__actions">
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? (
            <LoaderCircle size={16} className="spin" aria-hidden="true" />
          ) : (
            <LockKeyhole size={16} aria-hidden="true" />
          )}
          {mutation.isPending ? "Changing password…" : "Change password"}
        </Button>
      </div>
    </form>
  );
}

export function AccountPage() {
  const currentUserQuery = useQuery({
    queryKey: queryKeys.currentUser,
    queryFn: ({ signal }) => getCurrentUser(signal),
    staleTime: 5 * 60_000,
  });
  const hasTenant = Boolean(
    currentUserQuery.data &&
    currentUserQuery.data.role !== UserRole.SuperAdmin &&
    currentUserQuery.data.companyId,
  );
  const companyQuery = useQuery({
    queryKey: queryKeys.company.current,
    queryFn: ({ signal }) => getMyCompany(signal),
    enabled: hasTenant,
    staleTime: 5 * 60_000,
  });

  return (
    <div className="feature-page">
      <header className="feature-page__header">
        <div>
          <span className="eyebrow">Account</span>
          <h1>Account settings</h1>
          <p>
            Review the identity supplied by the backend and manage your
            password.
          </p>
        </div>
      </header>
      <div className="dashboard-grid dashboard-grid--two">
        <Card>
          <CardHeader>
            <CardTitle>Account information</CardTitle>
            <CardDescription>
              Values come from the authenticated account contract; no account
              status or display name is exposed by this API.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {currentUserQuery.isPending ? (
              <div
                className="detail-loading"
                role="status"
                aria-label="Loading account information"
              >
                <Skeleton />
                <Skeleton />
                <Skeleton />
              </div>
            ) : currentUserQuery.isError ? (
              <ErrorState
                title="Unable to load account information"
                description={currentUserQuery.error.message}
                onRetry={() => void currentUserQuery.refetch()}
              />
            ) : (
              <dl className="dashboard-details">
                <div>
                  <dt>Email</dt>
                  <dd>{currentUserQuery.data.email}</dd>
                </div>
                <div>
                  <dt>Role</dt>
                  <dd>
                    <Badge tone="blue">
                      {roleLabels[currentUserQuery.data.role]}
                    </Badge>
                  </dd>
                </div>
                <div>
                  <dt>Employee link</dt>
                  <dd>
                    {currentUserQuery.data.employeeId
                      ? "Linked employee record"
                      : "No linked employee record"}
                  </dd>
                </div>
                {hasTenant ? (
                  <div>
                    <dt>Company</dt>
                    <dd>
                      {companyQuery.isPending
                        ? "Loading…"
                        : companyQuery.isError
                          ? "Unavailable"
                          : companyQuery.data.companyName}
                    </dd>
                  </div>
                ) : null}
              </dl>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Change password</CardTitle>
            <CardDescription>
              Changing your password invalidates every active access token for
              this account, so you will need to sign in again.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PasswordChangeForm />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
