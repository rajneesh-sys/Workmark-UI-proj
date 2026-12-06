import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useForm } from "react-hook-form";
import {
  Building2,
  CheckCircle2,
  LoaderCircle,
  Plus,
  Power,
} from "lucide-react";
import { Badge } from "../../components/ui/Badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/Dialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { Input } from "../../components/ui/Input";
import { Textarea } from "../../components/ui/Textarea";
import { queryKeys } from "../../services/query/query-keys";
import type { CompanyRegistrationRequest, CompanyView } from "../../types/api";
import { registerCompany, updateCompanyStatus } from "./companies-api";

const onboardingSchema = z.object({
  companyName: z.string().trim().min(1).max(160),
  companyEmail: z.string().trim().pipe(z.email().max(254)),
  phone: z.string().trim().max(40),
  address: z.string().trim().max(500),
  adminName: z.string().trim().min(1).max(160),
  adminEmail: z.string().trim().pipe(z.email().max(254)),
});

type OnboardingFormValues = z.infer<typeof onboardingSchema>;

const emptyValues: OnboardingFormValues = {
  companyName: "",
  companyEmail: "",
  phone: "",
  address: "",
  adminName: "",
  adminEmail: "",
};

function toRequest(values: OnboardingFormValues): CompanyRegistrationRequest {
  return {
    companyName: values.companyName,
    companyEmail: values.companyEmail,
    phone: values.phone || null,
    address: values.address || null,
    adminName: values.adminName,
    adminEmail: values.adminEmail,
  };
}

export function CompanyOnboardingPage() {
  const queryClient = useQueryClient();
  const [created, setCreated] = useState<{
    companyId: string;
    companyName: string;
    adminEmail: string;
    status: CompanyView["status"];
  } | null>(null);
  const [confirmingStatus, setConfirmingStatus] = useState(false);
  const [statusReason, setStatusReason] = useState("");
  const [statusReasonError, setStatusReasonError] = useState("");
  const form = useForm<OnboardingFormValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: emptyValues,
  });
  const mutation = useMutation({
    mutationFn: async (request: CompanyRegistrationRequest) => {
      const response = await registerCompany(request);
      return {
        companyId: response.companyId,
        companyName: response.companyName,
        adminEmail: response.companyAdminEmail,
        status: "ACTIVE" as const,
      };
    },
    onSuccess: (response) => {
      setCreated(response);
    },
    retry: false,
  });
  const statusMutation = useMutation({
    mutationFn: ({
      status,
      reason,
    }: {
      status: CompanyView["status"];
      reason: string;
    }) => {
      if (!created)
        throw new Error("Company onboarding result is unavailable.");
      return updateCompanyStatus(created.companyId, status, reason);
    },
    retry: false,
    onSuccess: async (company) => {
      setCreated((current) =>
        current ? { ...current, status: company.status } : current,
      );
      setConfirmingStatus(false);
      setStatusReason("");
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.company.platform.all,
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.company.platform.summary,
        }),
      ]);
    },
  });
  const nextStatus = created?.status === "ACTIVE" ? "INACTIVE" : "ACTIVE";
  const onSubmit = form.handleSubmit((values) => {
    setCreated(null);
    mutation.mutate(toRequest(values));
  });
  const submitStatusChange = () => {
    const reason = statusReason.trim();
    if (!reason || reason.length > 1000) {
      setStatusReasonError("Enter a reason of 1 to 1000 characters.");
      return;
    }
    setStatusReasonError("");
    statusMutation.mutate({ status: nextStatus, reason });
  };

  if (created) {
    return (
      <div className="feature-page">
        <header className="feature-page__header">
          <div>
            <span className="eyebrow">Platform</span>
            <h1>Company onboarding</h1>
            <p>Create a company and its first administrator.</p>
          </div>
        </header>
        <EmptyState
          icon={CheckCircle2}
          title="Company created"
          description={`${created.companyName} was created. The initial administrator is ${created.adminEmail}. Ask them to check their inbox and spam folder for setup instructions, then visit /activate to set a password using their unexpired token. You can review current activation status and resend eligible setup instructions from Companies. Setup tokens are never displayed here.`}
          action={
            <div className="feature-page__actions">
              <Badge tone={created.status === "ACTIVE" ? "green" : "amber"}>
                {created.status === "ACTIVE" ? "Active" : "Suspended"}
              </Badge>
              <Button
                type="button"
                variant={created.status === "ACTIVE" ? "danger" : "secondary"}
                onClick={() => setConfirmingStatus(true)}
              >
                <Power size={16} aria-hidden="true" />
                {created.status === "ACTIVE"
                  ? "Suspend company"
                  : "Reactivate company"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  form.reset(emptyValues);
                  statusMutation.reset();
                  setCreated(null);
                }}
              >
                <Plus size={16} aria-hidden="true" />
                Onboard another company
              </Button>
            </div>
          }
        />
        <Dialog
          open={confirmingStatus}
          onOpenChange={(open) => {
            setConfirmingStatus(open);
            if (!open) {
              setStatusReason("");
              setStatusReasonError("");
              statusMutation.reset();
            }
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {nextStatus === "INACTIVE"
                  ? "Suspend this company?"
                  : "Reactivate this company?"}
              </DialogTitle>
              <DialogDescription>
                {nextStatus === "INACTIVE"
                  ? "Suspending blocks company accounts and invalidates their current sessions. Archiving is a separate action; restoring an archived company returns it to Suspended."
                  : "Reactivation allows eligible company accounts to sign in again. Previously invalidated sessions remain invalid."}
              </DialogDescription>
            </DialogHeader>
            <div className="form-field">
              <label
                className="form-field__label"
                htmlFor="onboarding-status-reason"
              >
                Reason (required)
              </label>
              <Textarea
                id="onboarding-status-reason"
                value={statusReason}
                maxLength={1000}
                rows={3}
                aria-invalid={Boolean(statusReasonError)}
                aria-describedby={
                  statusReasonError
                    ? "onboarding-status-reason-error"
                    : undefined
                }
                onChange={(event) => {
                  setStatusReason(event.target.value);
                  setStatusReasonError("");
                }}
              />
              {statusReasonError ? (
                <span
                  className="form-field__error"
                  id="onboarding-status-reason-error"
                >
                  {statusReasonError}
                </span>
              ) : null}
            </div>
            {statusMutation.error ? (
              <p className="form-alert" role="alert">
                {statusMutation.error.message}
              </p>
            ) : null}
            <div className="dialog-actions">
              <Button
                type="button"
                variant="secondary"
                disabled={statusMutation.isPending}
                onClick={() => setConfirmingStatus(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant={nextStatus === "INACTIVE" ? "danger" : "primary"}
                disabled={statusMutation.isPending}
                onClick={submitStatusChange}
              >
                {statusMutation.isPending
                  ? "Updating…"
                  : nextStatus === "INACTIVE"
                    ? "Suspend company"
                    : "Reactivate company"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="feature-page">
      <header className="feature-page__header">
        <div>
          <span className="eyebrow">Platform</span>
          <h1>Company onboarding</h1>
          <p>
            Create a company and its initial administrator using the supported
            backend workflow.
          </p>
        </div>
      </header>
      <Card>
        <CardHeader>
          <CardTitle>Company and administrator</CardTitle>
          <CardDescription>
            An administrator account is created in an inactive state and the
            backend environment is responsible for setup delivery. This frontend
            never displays setup tokens.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {mutation.isError ? (
            <p className="form-alert" role="alert">
              {mutation.error.message}
            </p>
          ) : null}
          <form
            className="feature-form"
            onSubmit={(event) => void onSubmit(event)}
          >
            <div className="form-field">
              <label htmlFor="onboarding-company-name">Company name</label>
              <Input
                id="onboarding-company-name"
                {...form.register("companyName")}
              />
              {form.formState.errors.companyName?.message ? (
                <span className="field-error">
                  {form.formState.errors.companyName.message}
                </span>
              ) : null}
            </div>
            <div className="form-field">
              <label htmlFor="onboarding-company-email">Company email</label>
              <Input
                id="onboarding-company-email"
                type="email"
                {...form.register("companyEmail")}
              />
              {form.formState.errors.companyEmail?.message ? (
                <span className="field-error">
                  {form.formState.errors.companyEmail.message}
                </span>
              ) : null}
            </div>
            <div className="form-field">
              <label htmlFor="onboarding-phone">Phone (optional)</label>
              <Input
                id="onboarding-phone"
                type="tel"
                {...form.register("phone")}
              />
              {form.formState.errors.phone?.message ? (
                <span className="field-error">
                  {form.formState.errors.phone.message}
                </span>
              ) : null}
            </div>
            <div className="form-field">
              <label htmlFor="onboarding-admin-name">Administrator name</label>
              <Input
                id="onboarding-admin-name"
                {...form.register("adminName")}
              />
              {form.formState.errors.adminName?.message ? (
                <span className="field-error">
                  {form.formState.errors.adminName.message}
                </span>
              ) : null}
            </div>
            <div className="form-field">
              <label htmlFor="onboarding-admin-email">
                Administrator email
              </label>
              <Input
                id="onboarding-admin-email"
                type="email"
                {...form.register("adminEmail")}
              />
              {form.formState.errors.adminEmail?.message ? (
                <span className="field-error">
                  {form.formState.errors.adminEmail.message}
                </span>
              ) : null}
            </div>
            <div className="form-field form-field--wide">
              <label htmlFor="onboarding-address">Address (optional)</label>
              <Textarea
                id="onboarding-address"
                rows={3}
                {...form.register("address")}
              />
              {form.formState.errors.address?.message ? (
                <span className="field-error">
                  {form.formState.errors.address.message}
                </span>
              ) : null}
            </div>
            <div className="feature-form__actions form-field--wide">
              <Button type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? (
                  <LoaderCircle size={16} className="spin" aria-hidden="true" />
                ) : (
                  <Building2 size={16} aria-hidden="true" />
                )}
                {mutation.isPending ? "Creating…" : "Create company"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
