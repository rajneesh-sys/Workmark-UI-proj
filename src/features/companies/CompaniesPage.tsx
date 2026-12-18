import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Archive,
  Building2,
  Mail,
  RotateCcw,
  Search,
  ShieldAlert,
  UserRound,
} from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Badge, type BadgeTone } from "../../components/ui/Badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/Card";
import { Button } from "../../components/ui/Button";
import { DataTable, type DataTableColumn } from "../../components/ui/DataTable";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/Dialog";
import { EmptyState } from "../../components/ui/EmptyState";
import { ErrorState } from "../../components/ui/ErrorState";
import { Input } from "../../components/ui/Input";
import { Pagination } from "../../components/ui/Pagination";
import { Skeleton } from "../../components/ui/Skeleton";
import { Textarea } from "../../components/ui/Textarea";
import { queryKeys } from "../../services/query/query-keys";
import type {
  CompanyHistoryEntry,
  CompanyAdminActivationStatus,
  PlatformCompany,
  PlatformCompanyStatus,
} from "../../types/api";
import {
  getCompanyHistory,
  getPlatformCompany,
  getPlatformCompanySummary,
  listPlatformCompanies,
  resendCompanyAdminActivation,
  transitionCompany,
  type CompanyLifecycleAction,
} from "./companies-api";

type SortField = "id" | "companyName" | "createdAt" | "status" | "timeZoneId";
type LifecycleTarget = {
  company: PlatformCompany;
  action: CompanyLifecycleAction;
};

const lifecycleLabels: Record<PlatformCompanyStatus, string> = {
  ACTIVE: "Active",
  SUSPENDED: "Suspended",
  ARCHIVED: "Archived",
};

const activationLabels = {
  ACTIVE: "Active",
  PENDING: "Pending",
  EXPIRED: "Expired",
  INACTIVE: "Inactive",
} as const;

function companyTone(status: PlatformCompanyStatus): BadgeTone {
  if (status === "ACTIVE") return "green";
  if (status === "SUSPENDED") return "amber";
  return "neutral";
}

function activationTone(status: CompanyAdminActivationStatus): BadgeTone {
  if (status === "ACTIVE") return "green";
  if (status === "PENDING") return "blue";
  if (status === "EXPIRED") return "amber";
  return "neutral";
}

function SortHeader({
  label,
  field,
  currentSort,
  onSort,
}: {
  label: string;
  field: SortField;
  currentSort: string;
  onSort: (field: SortField) => void;
}) {
  const [sortField, direction] = currentSort.split(",");
  const current = sortField === field;
  return (
    <button
      type="button"
      className="table-sort"
      aria-label={`Sort by ${label}`}
      aria-pressed={current}
      onClick={() => onSort(field)}
    >
      {label}
      {current ? (direction === "asc" ? " ↑" : " ↓") : null}
    </button>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function actionDescription(
  action: CompanyLifecycleAction,
  companyName: string,
) {
  switch (action) {
    case "suspend":
      return `Suspend ${companyName}. Company users will be blocked and their current sessions invalidated. Reactivating later will not restore those sessions.`;
    case "reactivate":
      return `Reactivate ${companyName}. Eligible users may sign in again, but previously invalidated sessions stay invalid.`;
    case "archive":
      return `Archive ${companyName}. Company access will be blocked and existing sessions invalidated. This is not permanent deletion.`;
    case "restore":
      return `Restore ${companyName} to Suspended. Restoring does not reactivate it; use the separate Reactivate action after review.`;
  }
}

function actionLabel(action: CompanyLifecycleAction) {
  return action.charAt(0).toUpperCase() + action.slice(1);
}

function confirmActionLabel(action: CompanyLifecycleAction) {
  return action === "restore" ? "Restore to Suspended" : actionLabel(action);
}

function historyStatus(status: PlatformCompanyStatus | null) {
  return status ? lifecycleLabels[status] : "—";
}

function HistoryList({ entries }: { entries: CompanyHistoryEntry[] }) {
  if (entries.length === 0) {
    return (
      <p className="company-history__empty">No lifecycle changes recorded.</p>
    );
  }
  return (
    <ol className="company-history">
      {entries.map((entry) => (
        <li key={entry.id}>
          <div className="company-history__heading">
            <strong>
              {historyStatus(entry.previousStatus)} →{" "}
              {historyStatus(entry.newStatus)}
            </strong>
            <time dateTime={entry.changedAt}>
              {formatDate(entry.changedAt)}
            </time>
          </div>
          <p>
            {entry.reason ?? "No reason recorded for this historical change."}
          </p>
        </li>
      ))}
    </ol>
  );
}

export function CompaniesPage() {
  const queryClient = useQueryClient();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<PlatformCompanyStatus | "">("");
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(20);
  const [sort, setSort] = useState("createdAt,desc");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const detailsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const detailsDialogRef = useRef<HTMLDivElement | null>(null);
  const lifecycleTriggerRef = useRef<HTMLButtonElement | null>(null);
  const resendTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [lifecycleTarget, setLifecycleTarget] =
    useState<LifecycleTarget | null>(null);
  const [reason, setReason] = useState("");
  const [reasonError, setReasonError] = useState("");
  const [resendTarget, setResendTarget] = useState<PlatformCompany | null>(
    null,
  );
  const [successMessage, setSuccessMessage] = useState("");

  const params = {
    page,
    size,
    sort: [sort],
    ...(search ? { search } : {}),
    ...(status ? { status } : {}),
  };
  const listQuery = useQuery({
    queryKey: queryKeys.company.platform.list({
      page,
      size,
      sort,
      search,
      status,
    }),
    queryFn: ({ signal }) => listPlatformCompanies(params, signal),
  });
  const summaryQuery = useQuery({
    queryKey: queryKeys.company.platform.summary,
    queryFn: ({ signal }) => getPlatformCompanySummary(signal),
  });
  const detailQuery = useQuery({
    queryKey: queryKeys.company.platform.detail(selectedId ?? ""),
    queryFn: ({ signal }) => getPlatformCompany(selectedId ?? "", signal),
    enabled: selectedId !== null,
  });
  const historyQuery = useQuery({
    queryKey: queryKeys.company.platform.history(selectedId ?? ""),
    queryFn: ({ signal }) => getCompanyHistory(selectedId ?? "", signal),
    enabled: selectedId !== null,
  });

  const invalidatePlatformCompanyData = async (companyId?: string) => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: queryKeys.company.platform.all,
      }),
      queryClient.invalidateQueries({
        queryKey: queryKeys.company.platform.summary,
      }),
      ...(companyId
        ? [
            queryClient.invalidateQueries({
              queryKey: queryKeys.company.platform.detail(companyId),
            }),
            queryClient.invalidateQueries({
              queryKey: queryKeys.company.platform.history(companyId),
            }),
          ]
        : []),
    ]);
  };

  const lifecycleMutation = useMutation({
    mutationFn: (target: LifecycleTarget & { reason: string }) =>
      transitionCompany(target.company.id, target.action, {
        reason: target.reason,
      }),
    retry: false,
    onSuccess: async (_result, variables) => {
      await invalidatePlatformCompanyData(variables.company.id);
      setLifecycleTarget(null);
      setReason("");
      setReasonError("");
      setSuccessMessage(
        `${variables.company.companyName} was ${variables.action === "restore" ? "restored to Suspended" : `${variables.action}d`}.`,
      );
    },
  });

  const resendMutation = useMutation({
    mutationFn: (company: PlatformCompany) =>
      resendCompanyAdminActivation(company.id),
    retry: false,
    onSuccess: async (_result, company) => {
      await invalidatePlatformCompanyData(company.id);
      setResendTarget(null);
      setSuccessMessage(
        `Activation instructions were queued for ${company.companyAdmin?.email ?? "the company administrator"}.`,
      );
    },
  });

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPage(0);
    setSearch(searchInput.trim().slice(0, 254));
  };

  const handleSort = (field: SortField) => {
    const [currentField, direction] = sort.split(",");
    setSort(
      `${field},${currentField === field && direction === "asc" ? "desc" : "asc"}`,
    );
    setPage(0);
  };

  const handleLifecycleConfirm = () => {
    const normalizedReason = reason.trim();
    if (!normalizedReason || normalizedReason.length > 1000) {
      setReasonError("Enter a reason of 1 to 1000 characters.");
      return;
    }
    if (!lifecycleTarget) return;
    setReasonError("");
    setSuccessMessage("");
    lifecycleMutation.mutate({ ...lifecycleTarget, reason: normalizedReason });
  };

  const closeLifecycleDialog = () => {
    if (lifecycleMutation.isPending) return;
    setLifecycleTarget(null);
    setReason("");
    setReasonError("");
    lifecycleMutation.reset();
  };

  const closeResendDialog = () => {
    if (resendMutation.isPending) return;
    setResendTarget(null);
    resendMutation.reset();
  };

  const restoreActionFocus = (
    event: Event,
    trigger: HTMLButtonElement | null,
  ) => {
    const target =
      trigger?.isConnected && !trigger.disabled
        ? trigger
        : detailsDialogRef.current;
    if (target?.isConnected) {
      event.preventDefault();
      target.focus();
    }
  };

  const columns: readonly DataTableColumn<PlatformCompany>[] = [
    {
      key: "companyName",
      header: (
        <SortHeader
          label="Company"
          field="companyName"
          currentSort={sort}
          onSort={handleSort}
        />
      ),
      render: (company) => (
        <span className="table-primary-text">{company.companyName}</span>
      ),
    },
    {
      key: "admin",
      header: "Company Admin",
      render: (company) =>
        company.companyAdmin ? (
          <span>
            {company.companyAdmin.name ?? company.companyAdmin.email}
            {company.companyAdmin.name ? (
              <small className="company-table__secondary">
                {company.companyAdmin.email}
              </small>
            ) : null}
          </span>
        ) : (
          "—"
        ),
    },
    {
      key: "activation",
      header: "Admin activation",
      render: (company) =>
        company.companyAdmin ? (
          <Badge tone={activationTone(company.companyAdmin.activationStatus)}>
            {activationLabels[company.companyAdmin.activationStatus]}
          </Badge>
        ) : (
          "—"
        ),
    },
    {
      key: "status",
      header: (
        <SortHeader
          label="Status"
          field="status"
          currentSort={sort}
          onSort={handleSort}
        />
      ),
      render: (company) => (
        <Badge tone={companyTone(company.status)}>
          {lifecycleLabels[company.status]}
        </Badge>
      ),
    },
    {
      key: "employeeCount",
      header: "Employees",
      render: (company) => company.employeeCount.toLocaleString(),
    },
    {
      key: "createdAt",
      header: (
        <SortHeader
          label="Created"
          field="createdAt"
          currentSort={sort}
          onSort={handleSort}
        />
      ),
      render: (company) => formatDate(company.createdAt),
    },
    {
      key: "actions",
      header: "Actions",
      render: (company) => (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={(event) => {
            detailsTriggerRef.current = event.currentTarget;
            setSuccessMessage("");
            setSelectedId(company.id);
          }}
        >
          View details
        </Button>
      ),
    },
  ];

  return (
    <div className="feature-page">
      <header className="feature-page__header">
        <div>
          <span className="eyebrow">Platform</span>
          <h1>Companies</h1>
          <p>Review onboarded companies, administrator setup, and lifecycle.</p>
        </div>
        <Link
          className="button button--primary button--md"
          to="/platform/companies/onboarding"
        >
          Onboard a company
        </Link>
      </header>

      {successMessage ? (
        <p className="auth-form__message" role="status">
          {successMessage}
        </p>
      ) : null}

      {summaryQuery.isError ? (
        <ErrorState
          title="Unable to load company summary"
          description={summaryQuery.error.message}
          onRetry={() => void summaryQuery.refetch()}
        />
      ) : summaryQuery.isPending ? (
        <div
          className="dashboard-grid dashboard-grid--stats"
          role="status"
          aria-label="Loading company summary"
        >
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} />
          ))}
        </div>
      ) : (
        <div className="dashboard-grid dashboard-grid--stats">
          {[
            ["Total companies", summaryQuery.data.totalCompanies],
            ["Active", summaryQuery.data.activeCompanies],
            ["Suspended", summaryQuery.data.suspendedCompanies],
            ["Archived", summaryQuery.data.archivedCompanies],
            [
              "Pending admin activation",
              summaryQuery.data.pendingAdminActivationCompanies,
            ],
          ].map(([label, value]) => (
            <Card key={label}>
              <CardHeader>
                <CardDescription>{label}</CardDescription>
                <CardTitle>{Number(value).toLocaleString()}</CardTitle>
              </CardHeader>
            </Card>
          ))}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Company directory</CardTitle>
          <CardDescription>
            {listQuery.isSuccess
              ? `${listQuery.data.totalElements.toLocaleString()} companies match these filters.`
              : "Search by company name, administrator email, or exact company ID."}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="directory-search company-directory__filters"
            onSubmit={handleSearch}
          >
            <label className="sr-only" htmlFor="company-search">
              Search companies
            </label>
            <Input
              id="company-search"
              type="search"
              maxLength={254}
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Company, admin email, or company ID"
            />
            <label className="sr-only" htmlFor="company-status-filter">
              Filter by company status
            </label>
            <select
              id="company-status-filter"
              className="field-input company-directory__status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value as PlatformCompanyStatus | "");
                setPage(0);
              }}
            >
              <option value="">Active and suspended</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="ARCHIVED">Archived</option>
            </select>
            <label className="sr-only" htmlFor="company-page-size">
              Companies per page
            </label>
            <select
              id="company-page-size"
              className="field-input company-directory__page-size"
              value={size}
              onChange={(event) => {
                setSize(Number(event.target.value));
                setPage(0);
              }}
            >
              {[10, 20, 50, 100].map((pageSize) => (
                <option key={pageSize} value={pageSize}>
                  {pageSize} per page
                </option>
              ))}
            </select>
            <Button type="submit">
              <Search size={16} aria-hidden="true" />
              Search
            </Button>
          </form>

          {listQuery.isPending ? (
            <div
              className="table-loading"
              role="status"
              aria-label="Loading companies"
            >
              <Skeleton />
              <Skeleton />
              <Skeleton />
              <Skeleton />
              <Skeleton />
            </div>
          ) : listQuery.isError ? (
            <ErrorState
              title="Unable to load companies"
              description={listQuery.error.message}
              onRetry={() => void listQuery.refetch()}
            />
          ) : listQuery.data.content.length === 0 ? (
            <EmptyState
              icon={Building2}
              title={
                search || status
                  ? "No matching companies"
                  : "No companies found"
              }
              description={
                search || status
                  ? "Change your search or status filter and try again."
                  : "No companies are available in the platform directory yet."
              }
              action={
                !search && !status ? (
                  <Link
                    className="button button--primary button--md"
                    to="/platform/companies/onboarding"
                  >
                    Onboard a company
                  </Link>
                ) : undefined
              }
            />
          ) : (
            <>
              <DataTable
                caption="Platform company directory"
                columns={columns}
                rows={listQuery.data.content}
                getRowKey={(company) => company.id}
              />
              <Pagination
                page={listQuery.data.pageNumber}
                totalPages={listQuery.data.totalPages}
                onPageChange={setPage}
              />
            </>
          )}
        </CardContent>
      </Card>

      <Dialog
        open={lifecycleTarget !== null}
        onOpenChange={(open) => {
          if (!open) closeLifecycleDialog();
        }}
      >
        <DialogContent
          onCloseAutoFocus={(event) =>
            restoreActionFocus(event, lifecycleTriggerRef.current)
          }
        >
          <DialogHeader>
            <DialogTitle>
              {lifecycleTarget
                ? `${actionLabel(lifecycleTarget.action)} company?`
                : "Update company lifecycle"}
            </DialogTitle>
            <DialogDescription>
              {lifecycleTarget
                ? actionDescription(
                    lifecycleTarget.action,
                    lifecycleTarget.company.companyName,
                  )
                : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="form-field">
            <label
              className="form-field__label"
              htmlFor="company-lifecycle-reason"
            >
              Reason (required)
            </label>
            <Textarea
              id="company-lifecycle-reason"
              value={reason}
              maxLength={1000}
              rows={3}
              aria-invalid={Boolean(reasonError)}
              aria-describedby={
                reasonError ? "company-reason-error" : undefined
              }
              onChange={(event) => {
                setReason(event.target.value);
                setReasonError("");
              }}
            />
            {reasonError ? (
              <span className="form-field__error" id="company-reason-error">
                {reasonError}
              </span>
            ) : null}
          </div>
          {lifecycleMutation.error ? (
            <p className="form-alert" role="alert">
              {lifecycleMutation.error.message}
            </p>
          ) : null}
          <div className="dialog-actions">
            <Button
              type="button"
              variant="secondary"
              disabled={lifecycleMutation.isPending}
              onClick={closeLifecycleDialog}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant={
                lifecycleTarget?.action === "suspend" ||
                lifecycleTarget?.action === "archive"
                  ? "danger"
                  : "primary"
              }
              disabled={lifecycleMutation.isPending}
              onClick={handleLifecycleConfirm}
            >
              {lifecycleMutation.isPending
                ? "Saving…"
                : lifecycleTarget
                  ? confirmActionLabel(lifecycleTarget.action)
                  : "Confirm"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog
        open={selectedId !== null}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
      >
        <DialogContent
          ref={detailsDialogRef}
          className="company-details-dialog"
          onEscapeKeyDown={(event) => {
            // A newly opened confirmation may not yet be the active Radix layer.
            if (resendTarget) {
              event.preventDefault();
              closeResendDialog();
            } else if (lifecycleTarget) {
              event.preventDefault();
              closeLifecycleDialog();
            }
          }}
          onCloseAutoFocus={(event) => {
            if (detailsTriggerRef.current?.isConnected) {
              event.preventDefault();
              detailsTriggerRef.current.focus();
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>
              {detailQuery.data?.companyName ?? "Company details"}
            </DialogTitle>
            <DialogDescription>
              Company profile, administrator activation, and lifecycle history.
            </DialogDescription>
          </DialogHeader>
          {detailQuery.isPending ? (
            <div
              className="table-loading"
              role="status"
              aria-label="Loading company details"
            >
              <Skeleton />
              <Skeleton />
              <Skeleton />
            </div>
          ) : detailQuery.isError ? (
            <ErrorState
              title="Unable to load company details"
              description={detailQuery.error.message}
              onRetry={() => void detailQuery.refetch()}
            />
          ) : detailQuery.data ? (
            <div className="company-details">
              <dl className="company-details__grid">
                <div>
                  <dt>Status</dt>
                  <dd>
                    <Badge tone={companyTone(detailQuery.data.status)}>
                      {lifecycleLabels[detailQuery.data.status]}
                    </Badge>
                  </dd>
                </div>
                <div>
                  <dt>Company email</dt>
                  <dd>{detailQuery.data.email}</dd>
                </div>
                <div>
                  <dt>Phone</dt>
                  <dd>{detailQuery.data.phone ?? "—"}</dd>
                </div>
                <div>
                  <dt>Timezone</dt>
                  <dd>{detailQuery.data.timeZoneId}</dd>
                </div>
                <div>
                  <dt>Employees</dt>
                  <dd>{detailQuery.data.employeeCount.toLocaleString()}</dd>
                </div>
                <div>
                  <dt>Created</dt>
                  <dd>{formatDate(detailQuery.data.createdAt)}</dd>
                </div>
                <div className="company-details__wide">
                  <dt>Address</dt>
                  <dd>{detailQuery.data.address ?? "—"}</dd>
                </div>
              </dl>

              <section
                className="company-details__section"
                aria-labelledby="company-admin-heading"
              >
                <h3 id="company-admin-heading">
                  <UserRound size={16} aria-hidden="true" />
                  Company Admin
                </h3>
                {detailQuery.data.companyAdmin ? (
                  <div className="company-admin-card">
                    <div>
                      <strong>
                        {detailQuery.data.companyAdmin.name ??
                          "Name unavailable"}
                      </strong>
                      <span>
                        <Mail size={14} aria-hidden="true" />
                        {detailQuery.data.companyAdmin.email}
                      </span>
                    </div>
                    <Badge
                      tone={activationTone(
                        detailQuery.data.companyAdmin.activationStatus,
                      )}
                    >
                      {
                        activationLabels[
                          detailQuery.data.companyAdmin.activationStatus
                        ]
                      }
                    </Badge>
                  </div>
                ) : (
                  <p>No administrator is associated with this company.</p>
                )}
              </section>

              <div className="company-management-actions">
                {detailQuery.data.status === "ACTIVE" ? (
                  <>
                    <Button
                      type="button"
                      variant="danger"
                      onClick={(event) => {
                        lifecycleTriggerRef.current = event.currentTarget;
                        setLifecycleTarget({
                          company: detailQuery.data!,
                          action: "suspend",
                        });
                        setReason("");
                        setReasonError("");
                      }}
                    >
                      <ShieldAlert size={15} aria-hidden="true" />
                      Suspend
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={(event) => {
                        lifecycleTriggerRef.current = event.currentTarget;
                        setLifecycleTarget({
                          company: detailQuery.data!,
                          action: "archive",
                        });
                        setReason("");
                        setReasonError("");
                      }}
                    >
                      <Archive size={15} aria-hidden="true" />
                      Archive
                    </Button>
                  </>
                ) : null}
                {detailQuery.data.status === "SUSPENDED" ? (
                  <>
                    <Button
                      type="button"
                      onClick={(event) => {
                        lifecycleTriggerRef.current = event.currentTarget;
                        setLifecycleTarget({
                          company: detailQuery.data!,
                          action: "reactivate",
                        });
                        setReason("");
                        setReasonError("");
                      }}
                    >
                      Reactivate
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={(event) => {
                        lifecycleTriggerRef.current = event.currentTarget;
                        setLifecycleTarget({
                          company: detailQuery.data!,
                          action: "archive",
                        });
                        setReason("");
                        setReasonError("");
                      }}
                    >
                      <Archive size={15} aria-hidden="true" />
                      Archive
                    </Button>
                  </>
                ) : null}
                {detailQuery.data.status === "ARCHIVED" ? (
                  <Button
                    type="button"
                    onClick={(event) => {
                      lifecycleTriggerRef.current = event.currentTarget;
                      setLifecycleTarget({
                        company: detailQuery.data!,
                        action: "restore",
                      });
                      setReason("");
                      setReasonError("");
                    }}
                  >
                    <RotateCcw size={15} aria-hidden="true" />
                    Restore to Suspended
                  </Button>
                ) : null}
                {detailQuery.data.status === "ACTIVE" &&
                (detailQuery.data.companyAdmin?.activationStatus ===
                  "PENDING" ||
                  detailQuery.data.companyAdmin?.activationStatus ===
                    "EXPIRED") ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={(event) => {
                      resendTriggerRef.current = event.currentTarget;
                      setResendTarget(detailQuery.data!);
                    }}
                  >
                    <Mail size={15} aria-hidden="true" />
                    Resend activation
                  </Button>
                ) : null}
              </div>

              <section
                className="company-details__section"
                aria-labelledby="company-history-heading"
              >
                <h3 id="company-history-heading">Lifecycle history</h3>
                {historyQuery.isPending ? (
                  <div
                    className="table-loading"
                    role="status"
                    aria-label="Loading lifecycle history"
                  >
                    <Skeleton />
                    <Skeleton />
                  </div>
                ) : historyQuery.isError ? (
                  <ErrorState
                    title="Unable to load lifecycle history"
                    description={historyQuery.error.message}
                    onRetry={() => void historyQuery.refetch()}
                  />
                ) : (
                  <HistoryList entries={historyQuery.data} />
                )}
              </section>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={resendTarget !== null}
        onOpenChange={(open) => {
          if (!open) closeResendDialog();
        }}
      >
        <DialogContent
          onCloseAutoFocus={(event) =>
            restoreActionFocus(event, resendTriggerRef.current)
          }
        >
          <DialogHeader>
            <DialogTitle>Resend activation email?</DialogTitle>
            <DialogDescription>
              A fresh one-time setup token will replace the previous token and
              activation instructions will be queued to{" "}
              {resendTarget?.companyAdmin?.email ?? "the administrator"}. Tokens
              are never shown in WorkMark.
            </DialogDescription>
          </DialogHeader>
          {resendMutation.error ? (
            <p className="form-alert" role="alert">
              {resendMutation.error.message}
            </p>
          ) : null}
          <div className="dialog-actions">
            <Button
              type="button"
              variant="secondary"
              disabled={resendMutation.isPending}
              onClick={closeResendDialog}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={resendMutation.isPending || !resendTarget}
              onClick={() => {
                if (resendTarget) {
                  setSuccessMessage("");
                  resendMutation.mutate(resendTarget);
                }
              }}
            >
              {resendMutation.isPending ? "Queueing…" : "Resend activation"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
