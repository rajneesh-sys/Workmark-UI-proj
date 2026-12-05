import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { Building2, CheckCircle2, LoaderCircle, Plus } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { EmptyState } from "../../components/ui/EmptyState";
import { Input } from "../../components/ui/Input";
import { Textarea } from "../../components/ui/Textarea";
import type { CompanyRegistrationRequest } from "../../types/api";
import { registerCompany } from "./companies-api";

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
  const [created, setCreated] = useState<{
    companyName: string;
    adminEmail: string;
  } | null>(null);
  const form = useForm<OnboardingFormValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: emptyValues,
  });
  const mutation = useMutation({
    mutationFn: async (request: CompanyRegistrationRequest) => {
      const response = await registerCompany(request);
      return {
        companyName: response.companyName,
        adminEmail: response.companyAdminEmail,
      };
    },
    onSuccess: (response) => {
      setCreated(response);
    },
  });
  const onSubmit = form.handleSubmit((values) => {
    setCreated(null);
    mutation.mutate(toRequest(values));
  });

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
          description={`${created.companyName} was created. The initial administrator is ${created.adminEmail}. The backend handles account setup; no setup token is exposed here.`}
          action={
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                form.reset(emptyValues);
                setCreated(null);
              }}
            >
              <Plus size={16} aria-hidden="true" />
              Onboard another company
            </Button>
          }
        />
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
            backend manages its setup flow.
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
