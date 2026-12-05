import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Building2, LoaderCircle, Save } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/Card";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { ConfirmationDialog } from "../../components/ui/ConfirmationDialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorState } from "../../components/ui/ErrorState";
import { Input } from "../../components/ui/Input";
import { Textarea } from "../../components/ui/Textarea";
import { queryKeys } from "../../services/query/query-keys";
import { UserRole } from "../../types/auth";
import type { CompanyUpdateRequest } from "../../types/api";
import { useAuth } from "../auth/AuthProvider";
import { getMyCompany, updateMyCompany } from "./companies-api";
import { formatDate } from "../dashboard/dashboard-utils";

const companySchema = z.object({
  companyName: z.string().trim().min(1).max(160),
  email: z.string().trim().pipe(z.email().max(254)),
  phone: z.string().trim().max(40),
  address: z.string().trim().max(500),
  timeZoneId: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .refine((value) => {
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: value });
        return true;
      } catch {
        return false;
      }
    }, "Enter a valid IANA timezone identifier."),
});

type CompanyFormValues = z.infer<typeof companySchema>;

function CompanyProfileForm({ values }: { values: CompanyFormValues }) {
  const queryClient = useQueryClient();
  const [confirmingTimeZone, setConfirmingTimeZone] = useState(false);
  const [pendingRequest, setPendingRequest] =
    useState<CompanyUpdateRequest | null>(null);
  const form = useForm<CompanyFormValues>({
    resolver: zodResolver(companySchema),
    defaultValues: values,
  });
  const mutation = useMutation({
    mutationFn: (request: CompanyUpdateRequest) => updateMyCompany(request),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.company.current,
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.attendance.all,
        }),
      ]);
      setConfirmingTimeZone(false);
      setPendingRequest(null);
    },
    retry: false,
  });
  const makeRequest = (value: CompanyFormValues): CompanyUpdateRequest => ({
    companyName: value.companyName,
    email: value.email,
    phone: value.phone || null,
    address: value.address || null,
    timeZoneId: value.timeZoneId,
  });
  const onSubmit = form.handleSubmit((value) => {
    const request = makeRequest(value);
    if (value.timeZoneId !== values.timeZoneId) {
      setPendingRequest(request);
      setConfirmingTimeZone(true);
      return;
    }
    mutation.mutate(request);
  });

  return (
    <form
      className="feature-form feature-form--single"
      onSubmit={(event) => void onSubmit(event)}
    >
      {mutation.isError && !confirmingTimeZone ? (
        <p className="form-alert" role="alert">
          {mutation.error.message}
        </p>
      ) : null}
      <div className="form-field">
        <label htmlFor="company-name">Company name</label>
        <Input id="company-name" {...form.register("companyName")} />
        {form.formState.errors.companyName?.message ? (
          <span className="field-error">
            {form.formState.errors.companyName.message}
          </span>
        ) : null}
      </div>
      <div className="form-field">
        <label htmlFor="company-email">Company email</label>
        <Input id="company-email" type="email" {...form.register("email")} />
        {form.formState.errors.email?.message ? (
          <span className="field-error">
            {form.formState.errors.email.message}
          </span>
        ) : null}
      </div>
      <div className="form-field">
        <label htmlFor="company-phone">Phone (optional)</label>
        <Input id="company-phone" type="tel" {...form.register("phone")} />
        {form.formState.errors.phone?.message ? (
          <span className="field-error">
            {form.formState.errors.phone.message}
          </span>
        ) : null}
      </div>
      <div className="form-field">
        <label htmlFor="company-address">Address (optional)</label>
        <Textarea id="company-address" rows={3} {...form.register("address")} />
        {form.formState.errors.address?.message ? (
          <span className="field-error">
            {form.formState.errors.address.message}
          </span>
        ) : null}
      </div>
      <div className="form-field">
        <label htmlFor="company-time-zone">Company time zone</label>
        <Input
          id="company-time-zone"
          {...form.register("timeZoneId")}
          placeholder="America/New_York"
          aria-describedby="company-time-zone-help"
        />
        <small id="company-time-zone-help">
          Use a valid IANA timezone identifier, for example America/New_York.
        </small>
        {form.formState.errors.timeZoneId?.message ? (
          <span className="field-error">
            {form.formState.errors.timeZoneId.message}
          </span>
        ) : null}
      </div>
      <div className="feature-form__actions">
        <Button type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? (
            <LoaderCircle size={16} className="spin" aria-hidden="true" />
          ) : (
            <Save size={16} aria-hidden="true" />
          )}
          {mutation.isPending ? "Saving…" : "Save company profile"}
        </Button>
      </div>
      <ConfirmationDialog
        open={confirmingTimeZone}
        onOpenChange={(open) => {
          setConfirmingTimeZone(open);
          if (!open) setPendingRequest(null);
        }}
        title="Change the company time zone?"
        description="Attendance dates will use the new company time zone going forward. Historical attendance records and stored timestamps will not be rewritten."
        confirmLabel={mutation.isPending ? "Saving…" : "Confirm time zone"}
        isPending={mutation.isPending}
        closeOnConfirm={false}
        {...(mutation.error ? { error: mutation.error.message } : {})}
        onConfirm={() => {
          if (pendingRequest) mutation.mutate(pendingRequest);
        }}
      />
    </form>
  );
}

export function CompanyProfilePage() {
  const { user } = useAuth();
  const canEdit = user?.role === UserRole.CompanyAdmin;
  const companyQuery = useQuery({
    queryKey: queryKeys.company.current,
    queryFn: ({ signal }) => getMyCompany(signal),
    staleTime: 5 * 60_000,
  });

  return (
    <div className="feature-page">
      <header className="feature-page__header">
        <div>
          <span className="eyebrow">Company</span>
          <h1>Company profile</h1>
          <p>Company details for your authenticated tenant.</p>
        </div>
      </header>
      {companyQuery.isPending ? (
        <div
          className="detail-loading"
          role="status"
          aria-label="Loading company profile"
        >
          <div className="skeleton" />
          <div className="skeleton" />
          <div className="skeleton" />
        </div>
      ) : companyQuery.isError ? (
        <ErrorState
          title="Unable to load company profile"
          description={companyQuery.error.message}
          onRetry={() => void companyQuery.refetch()}
        />
      ) : companyQuery.data ? (
        <div className="dashboard-grid dashboard-grid--two">
          <Card>
            <CardHeader>
              <CardTitle>{companyQuery.data.companyName}</CardTitle>
              <CardDescription>
                Company information returned for the current tenant.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <dl className="dashboard-details">
                <div>
                  <dt>Company email</dt>
                  <dd>{companyQuery.data.email}</dd>
                </div>
                <div>
                  <dt>Phone</dt>
                  <dd>{companyQuery.data.phone ?? "Not provided"}</dd>
                </div>
                <div>
                  <dt>Address</dt>
                  <dd>{companyQuery.data.address ?? "Not provided"}</dd>
                </div>
                <div>
                  <dt>Time zone</dt>
                  <dd>{companyQuery.data.timeZoneId}</dd>
                </div>
                <div>
                  <dt>Status</dt>
                  <dd>
                    <Badge
                      tone={
                        companyQuery.data.status === "ACTIVE"
                          ? "green"
                          : "neutral"
                      }
                    >
                      {companyQuery.data.status}
                    </Badge>
                  </dd>
                </div>
                <div>
                  <dt>Created</dt>
                  <dd>{formatDate(companyQuery.data.createdAt)}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>
          {canEdit ? (
            <Card>
              <CardHeader>
                <CardTitle>Update company information</CardTitle>
                <CardDescription>
                  Company profile changes are available to Company Admin only.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <CompanyProfileForm
                  key={companyQuery.data.updatedAt}
                  values={{
                    companyName: companyQuery.data.companyName,
                    email: companyQuery.data.email,
                    phone: companyQuery.data.phone ?? "",
                    address: companyQuery.data.address ?? "",
                    timeZoneId: companyQuery.data.timeZoneId,
                  }}
                />
              </CardContent>
            </Card>
          ) : (
            <EmptyState
              icon={Building2}
              title="Company profile is read-only"
              description="Only Company Admin can update company profile information."
            />
          )}
        </div>
      ) : (
        <EmptyState
          icon={Building2}
          title="Company profile unavailable"
          description="No company profile was returned for this account."
        />
      )}
    </div>
  );
}
