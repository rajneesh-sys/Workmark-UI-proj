import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
} from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  LoaderCircle,
  Upload,
  UsersRound,
  XCircle,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Badge, type BadgeTone } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/Card";
import { ConfirmationDialog } from "../../components/ui/ConfirmationDialog";
import { Pagination } from "../../components/ui/Pagination";
import { useToast } from "../../components/ui/Toast";
import { ApiError } from "../../services/api/ApiError";
import { queryKeys } from "../../services/query/query-keys";
import type {
  EmployeeImportMode,
  EmployeeImportRow,
  EmployeeImportRowStatus,
  EmployeeImportView,
} from "../../types/api";
import {
  confirmEmployeeImport,
  downloadImportErrorReport,
  downloadImportTemplate,
  formatBytes,
  getImportLimits,
  importAcceptedExtensions,
  uploadEmployeeImport,
  validateImportFile,
  type ImportTemplateFormat,
} from "./employee-imports-api";

type Step = "upload" | "review" | "result";
type RowFilter = "ALL" | "VALID" | "INVALID" | "DUPLICATE";

const rowsPerPage = 50;
const stepLabels: Record<Step, string> = {
  upload: "Upload file",
  review: "Review & confirm",
  result: "Result",
};
const rowTone: Record<EmployeeImportRowStatus, BadgeTone> = {
  VALID: "green",
  CREATED: "green",
  INVALID: "red",
  DUPLICATE: "amber",
  SKIPPED: "neutral",
};
const rowLabel: Record<EmployeeImportRowStatus, string> = {
  VALID: "Valid",
  CREATED: "Created",
  INVALID: "Invalid",
  DUPLICATE: "Duplicate",
  SKIPPED: "Skipped",
};

function cell(row: EmployeeImportRow, field: string): string {
  return row.values[field] || "—";
}

function fullName(row: EmployeeImportRow): string {
  return `${row.values["firstName"] ?? ""} ${row.values["lastName"] ?? ""}`.trim();
}

function describeError(error: unknown): string {
  if (error instanceof ApiError) {
    return error.fieldErrors["file"] ?? error.message;
  }
  return "The request could not be completed. Please try again.";
}

function StepIndicator({ current }: { current: Step }) {
  const steps: Step[] = ["upload", "review", "result"];
  const index = steps.indexOf(current);
  return (
    <ol className="import-steps" aria-label="Import progress">
      {steps.map((step, position) => (
        <li
          key={step}
          className="import-steps__item"
          aria-current={step === current ? "step" : undefined}
          data-state={
            position < index
              ? "complete"
              : position === index
                ? "current"
                : "upcoming"
          }
        >
          <span className="import-steps__number" aria-hidden="true">
            {position + 1}
          </span>
          <span>{stepLabels[step]}</span>
        </li>
      ))}
    </ol>
  );
}

function Metric({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone?: "green" | "amber" | "red" | undefined;
}) {
  return (
    <div className="reporting-metric">
      <span className="reporting-metric__label">{label}</span>
      <strong
        className={`reporting-metric__value${tone ? ` reporting-metric__value--${tone}` : ""}`}
      >
        {value}
      </strong>
    </div>
  );
}

function RowTable({
  rows,
  caption,
}: {
  rows: readonly EmployeeImportRow[];
  caption: string;
}) {
  const [page, setPage] = useState(0);
  const totalPages = Math.max(1, Math.ceil(rows.length / rowsPerPage));
  const visible = rows.slice(page * rowsPerPage, (page + 1) * rowsPerPage);
  return (
    <>
      <div className="table-scroll">
        <table className="data-table import-table">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr>
              <th scope="col">Row</th>
              <th scope="col">Status</th>
              <th scope="col">Employee code</th>
              <th scope="col">Name</th>
              <th scope="col">Email</th>
              <th scope="col">Department</th>
              <th scope="col">Manager code</th>
              <th scope="col">Joining date</th>
              <th scope="col">Issues</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.rowNumber} data-row-status={row.status}>
                <td>{row.rowNumber}</td>
                <td>
                  <Badge tone={rowTone[row.status]}>
                    {rowLabel[row.status]}
                  </Badge>
                </td>
                <td>{cell(row, "employeeCode")}</td>
                <td>
                  {row.employeeId ? (
                    <Link
                      className="table-primary-link"
                      to={`/team/${encodeURIComponent(row.employeeId)}`}
                    >
                      {fullName(row)}
                    </Link>
                  ) : (
                    fullName(row) || "—"
                  )}
                </td>
                <td>{cell(row, "email")}</td>
                <td>{cell(row, "department")}</td>
                <td>{cell(row, "managerEmployeeCode")}</td>
                <td>{cell(row, "joiningDate")}</td>
                <td>
                  {row.errors.length === 0 && row.warnings.length === 0 ? (
                    <span className="import-row-ok">
                      <CheckCircle2 size={14} aria-hidden="true" /> Ready
                    </span>
                  ) : (
                    <ul className="import-row-issues">
                      {row.errors.map((error, index) => (
                        <li key={`e-${index}`} className="import-row-issue">
                          <XCircle size={13} aria-hidden="true" />
                          <span>{error.message}</span>
                        </li>
                      ))}
                      {row.warnings.map((warning, index) => (
                        <li
                          key={`w-${index}`}
                          className="import-row-issue import-row-issue--warning"
                        >
                          <AlertTriangle size={13} aria-hidden="true" />
                          <span>{warning.message}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 ? (
        <Pagination
          page={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      ) : null}
    </>
  );
}

export function EmployeeImportPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>("upload");
  const [file, setFile] = useState<File | null>(null);
  const [fileMessage, setFileMessage] = useState<string | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [importView, setImportView] = useState<EmployeeImportView | null>(null);
  const [filter, setFilter] = useState<RowFilter>("ALL");
  const [mode, setMode] = useState<EmployeeImportMode>("ALL_OR_NOTHING");
  const [provisionAccounts, setProvisionAccounts] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const limitsQuery = useQuery({
    queryKey: queryKeys.employees.imports.limits,
    queryFn: ({ signal }) => getImportLimits(signal),
    staleTime: 10 * 60 * 1000,
  });

  const templateMutation = useMutation({
    mutationFn: (format: ImportTemplateFormat) =>
      downloadImportTemplate(format),
    onSuccess: ({ filename }) =>
      toast({ title: "Template downloaded", description: filename }),
  });
  const uploadMutation = useMutation({
    mutationFn: (selected: File) => uploadEmployeeImport(selected),
    onSuccess: (view) => {
      setImportView(view);
      setFilter("ALL");
      setMode("ALL_OR_NOTHING");
      setProvisionAccounts(false);
      setStep("review");
    },
  });
  const confirmMutation = useMutation({
    mutationFn: (importId: string) =>
      confirmEmployeeImport(importId, { mode, provisionAccounts }),
    onSuccess: async (view) => {
      setImportView(view);
      setStep("result");
      if (view.status === "COMPLETED") {
        await queryClient.invalidateQueries({
          queryKey: queryKeys.employees.all,
        });
        toast({
          title: "Employees imported",
          description: `${view.summary.createdRows ?? 0} employee record(s) created.`,
        });
      }
    },
  });
  const reportMutation = useMutation({
    mutationFn: (importId: string) => downloadImportErrorReport(importId),
    onSuccess: ({ filename }) =>
      toast({ title: "Error report downloaded", description: filename }),
  });

  const selectFile = useCallback(
    (candidate: File | null) => {
      uploadMutation.reset();
      if (!candidate) {
        setFile(null);
        setFileMessage(null);
        return;
      }
      if (!limitsQuery.data) {
        setFile(null);
        setFileMessage(
          "Upload limits are unavailable. Retry loading them before selecting a file.",
        );
        return;
      }
      const validation = validateImportFile(
        candidate,
        limitsQuery.data.maxFileBytes,
      );
      setFile(validation.ok ? candidate : null);
      setFileMessage(validation.ok ? null : (validation.message ?? null));
    },
    [limitsQuery.data, uploadMutation],
  );
  const onInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    selectFile(event.target.files?.[0] ?? null);
  };
  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragActive(false);
    selectFile(event.dataTransfer.files?.[0] ?? null);
  };
  const resetToUpload = () => {
    setStep("upload");
    setImportView(null);
    setFile(null);
    setFileMessage(null);
    uploadMutation.reset();
    confirmMutation.reset();
    if (inputRef.current) inputRef.current.value = "";
  };

  const rows = useMemo(() => importView?.rows ?? [], [importView]);
  const filteredRows = useMemo(
    () =>
      filter === "ALL" ? rows : rows.filter((row) => row.status === filter),
    [filter, rows],
  );
  const summary = importView?.summary;
  const problemRows = summary ? summary.invalidRows + summary.duplicateRows : 0;
  const warningRows = rows.filter((row) => row.warnings.length > 0).length;
  const expired = importView?.status === "EXPIRED";
  const importableRows =
    mode === "ALL_OR_NOTHING"
      ? problemRows === 0
        ? (summary?.validRows ?? 0)
        : 0
      : (summary?.validRows ?? 0);
  const canConfirm =
    Boolean(importView) &&
    !expired &&
    importView?.status === "PENDING_CONFIRMATION" &&
    importableRows > 0 &&
    !confirmMutation.isPending;

  return (
    <div className="feature-page">
      <header className="feature-page__header">
        <div>
          <Link className="back-link" to="/team">
            <ArrowLeft size={15} aria-hidden="true" />
            Employee directory
          </Link>
          <span className="eyebrow">People</span>
          <h1>Import employees</h1>
          <p>
            Create many employee records at once from a CSV or Excel file. Every
            row is validated before anything is saved.
          </p>
        </div>
      </header>

      <StepIndicator current={step} />

      {step === "upload" ? (
        <div className="import-grid">
          <Card>
            <CardHeader>
              <CardTitle>1. Download a template</CardTitle>
              <CardDescription>
                Fill one employee per row. Keep the header row unchanged and use
                YYYY-MM-DD for dates. Formulas are not accepted.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="import-template-actions">
                <Button
                  type="button"
                  variant="secondary"
                  disabled={templateMutation.isPending}
                  onClick={() => templateMutation.mutate("xlsx")}
                >
                  <FileSpreadsheet size={16} aria-hidden="true" />
                  Excel template (.xlsx)
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  disabled={templateMutation.isPending}
                  onClick={() => templateMutation.mutate("csv")}
                >
                  <Download size={16} aria-hidden="true" />
                  CSV template (.csv)
                </Button>
              </div>
              {templateMutation.isError ? (
                <p className="form-alert" role="alert">
                  {describeError(templateMutation.error)}
                </p>
              ) : null}
              <dl className="import-columns">
                {(limitsQuery.data?.columns ?? []).map((column) => (
                  <div key={column.field} className="import-columns__item">
                    <dt>
                      {column.header}
                      {column.required ? (
                        <Badge tone="blue">Required</Badge>
                      ) : null}
                    </dt>
                    <dd>{column.description}</dd>
                  </div>
                ))}
              </dl>
              {limitsQuery.data ? (
                <p className="reporting-note">
                  Accepted formats: {importAcceptedExtensions.join(", ")}.
                  Maximum {formatBytes(limitsQuery.data.maxFileBytes)} and{" "}
                  {limitsQuery.data.maxRows} rows per file. Manager codes may
                  reference existing employees or other rows in the same file.
                </p>
              ) : limitsQuery.isError ? (
                <div className="form-alert" role="alert">
                  <p>
                    Unable to load current upload limits. Upload is disabled
                    until they are available.
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={limitsQuery.isFetching}
                    onClick={() => void limitsQuery.refetch()}
                  >
                    {limitsQuery.isFetching ? "Retrying…" : "Retry limits"}
                  </Button>
                </div>
              ) : (
                <p className="reporting-note" aria-live="polite">
                  Loading current upload limits…
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>2. Upload the completed file</CardTitle>
              <CardDescription>
                The file is validated and previewed first; nothing is imported
                until you confirm.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div
                className={`import-dropzone${dragActive ? "import-dropzone--active" : ""}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={onDrop}
              >
                <Upload size={22} aria-hidden="true" />
                <p>
                  Drag and drop your file here, or{" "}
                  <button
                    type="button"
                    className="import-dropzone__browse"
                    disabled={!limitsQuery.data}
                    onClick={() => inputRef.current?.click()}
                  >
                    browse
                  </button>
                </p>
                <label className="sr-only" htmlFor="employee-import-file">
                  Import file
                </label>
                <input
                  ref={inputRef}
                  id="employee-import-file"
                  type="file"
                  className="sr-only"
                  accept={importAcceptedExtensions.join(",")}
                  disabled={!limitsQuery.data}
                  onChange={onInputChange}
                  data-testid="employee-import-file"
                />
                {file ? (
                  <p className="import-file" aria-live="polite">
                    <FileSpreadsheet size={15} aria-hidden="true" />
                    <strong>{file.name}</strong>
                    <span>{formatBytes(file.size)}</span>
                  </p>
                ) : null}
              </div>
              {fileMessage ? (
                <p className="form-alert" role="alert">
                  {fileMessage}
                </p>
              ) : null}
              {uploadMutation.isError ? (
                <p className="form-alert" role="alert">
                  {describeError(uploadMutation.error)}
                </p>
              ) : null}
              <div className="feature-form__actions">
                <Button
                  type="button"
                  disabled={!file || uploadMutation.isPending}
                  onClick={() => file && uploadMutation.mutate(file)}
                >
                  {uploadMutation.isPending ? (
                    <LoaderCircle
                      size={16}
                      className="spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <Upload size={16} aria-hidden="true" />
                  )}
                  {uploadMutation.isPending
                    ? "Validating…"
                    : "Validate and preview"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {step === "review" && importView && summary ? (
        <>
          <section
            className="reporting-metrics import-metrics"
            aria-label="Validation summary"
          >
            <Metric label="Rows in file" value={summary.totalRows} />
            <Metric label="Valid" value={summary.validRows} tone="green" />
            <Metric label="Invalid" value={summary.invalidRows} tone="red" />
            <Metric
              label="Duplicates"
              value={summary.duplicateRows}
              tone="amber"
            />
          </section>

          <Card>
            <CardHeader>
              <CardTitle>Review {importView.fileName}</CardTitle>
              <CardDescription>
                {problemRows === 0
                  ? `All ${summary.totalRows} row(s) passed validation and can be imported.`
                  : `${problemRows} row(s) need attention. Fix them in the file and upload again, or import only the valid rows.`}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {importView.ignoredColumns.length > 0 ? (
                <p className="import-notice" role="status">
                  <AlertTriangle size={14} aria-hidden="true" />
                  Ignored columns: {importView.ignoredColumns.join(", ")}
                </p>
              ) : null}
              {warningRows > 0 ? (
                <p className="import-notice" role="status">
                  <AlertTriangle size={14} aria-hidden="true" />
                  {warningRows} row(s) already have a login account for their
                  e-mail; those rows can be imported but accounts cannot be
                  provisioned for them.
                </p>
              ) : null}
              {expired ? (
                <p className="form-alert" role="alert">
                  This preview has expired. Upload the file again to continue.
                </p>
              ) : null}

              <div
                className="leave-tabs import-filters"
                role="tablist"
                aria-label="Filter rows"
              >
                {(
                  [
                    ["ALL", `All (${summary.totalRows})`],
                    ["VALID", `Valid (${summary.validRows})`],
                    ["INVALID", `Invalid (${summary.invalidRows})`],
                    ["DUPLICATE", `Duplicate (${summary.duplicateRows})`],
                  ] as const
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    className="leave-tabs__tab"
                    aria-selected={filter === value}
                    onClick={() => setFilter(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <RowTable
                key={`${importView.id}-${filter}`}
                rows={filteredRows}
                caption="Import preview rows"
              />

              <fieldset className="import-options">
                <legend>Import options</legend>
                <label className="import-option">
                  <input
                    type="radio"
                    name="import-mode"
                    value="ALL_OR_NOTHING"
                    checked={mode === "ALL_OR_NOTHING"}
                    onChange={() => setMode("ALL_OR_NOTHING")}
                  />
                  <span>
                    <strong>Import all rows</strong>
                    <small>
                      Nothing is imported unless every row is valid
                      (recommended).
                    </small>
                  </span>
                </label>
                <label className="import-option">
                  <input
                    type="radio"
                    name="import-mode"
                    value="VALID_ROWS_ONLY"
                    checked={mode === "VALID_ROWS_ONLY"}
                    onChange={() => setMode("VALID_ROWS_ONLY")}
                  />
                  <span>
                    <strong>Import valid rows only</strong>
                    <small>
                      Skip the {problemRows} row(s) with problems and import the
                      rest in one transaction.
                    </small>
                  </span>
                </label>
                <label className="import-option">
                  <input
                    type="checkbox"
                    checked={provisionAccounts}
                    onChange={(event) =>
                      setProvisionAccounts(event.target.checked)
                    }
                  />
                  <span>
                    <strong>Also create login accounts</strong>
                    <small>
                      Each imported employee receives an activation e-mail
                      through the secure account setup flow. No passwords are
                      generated or displayed.
                    </small>
                  </span>
                </label>
              </fieldset>

              {confirmMutation.isError ? (
                <p className="form-alert" role="alert">
                  {describeError(confirmMutation.error)}
                </p>
              ) : null}

              <div className="feature-form__actions import-actions">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={resetToUpload}
                >
                  Upload a different file
                </Button>
                {problemRows > 0 ? (
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={reportMutation.isPending}
                    onClick={() => reportMutation.mutate(importView.id)}
                  >
                    <Download size={16} aria-hidden="true" />
                    Download error report
                  </Button>
                ) : null}
                <Button
                  type="button"
                  disabled={!canConfirm}
                  onClick={() => setConfirmOpen(true)}
                >
                  {confirmMutation.isPending ? (
                    <LoaderCircle
                      size={16}
                      className="spin"
                      aria-hidden="true"
                    />
                  ) : (
                    <UsersRound size={16} aria-hidden="true" />
                  )}
                  {confirmMutation.isPending
                    ? "Importing…"
                    : `Import ${importableRows} employee(s)`}
                </Button>
              </div>
            </CardContent>
          </Card>

          <ConfirmationDialog
            open={confirmOpen}
            onOpenChange={setConfirmOpen}
            title={`Import ${importableRows} employee(s)?`}
            description={
              mode === "VALID_ROWS_ONLY" && problemRows > 0
                ? `${importableRows} valid row(s) will be created and ${problemRows} row(s) will be skipped. ${provisionAccounts ? "Login accounts will be created and activation e-mails queued." : "No login accounts will be created."} Rows are re-validated before saving.`
                : `${importableRows} employee record(s) will be created in a single transaction. ${provisionAccounts ? "Login accounts will be created and activation e-mails queued." : "No login accounts will be created."} Rows are re-validated before saving.`
            }
            confirmLabel="Confirm import"
            onConfirm={() => confirmMutation.mutate(importView.id)}
          />
        </>
      ) : null}

      {step === "result" && importView && summary ? (
        <Card>
          <CardHeader>
            <CardTitle>
              {importView.status === "COMPLETED" ? (
                <span className="import-result-title import-result-title--success">
                  <CheckCircle2 size={20} aria-hidden="true" /> Import completed
                </span>
              ) : (
                <span className="import-result-title import-result-title--error">
                  <XCircle size={20} aria-hidden="true" /> Import not applied
                </span>
              )}
            </CardTitle>
            <CardDescription>
              {importView.status === "COMPLETED"
                ? `${summary.createdRows ?? 0} employee record(s) were created from ${importView.fileName}.`
                : (importView.failureReason ??
                  "The rows were re-validated at confirmation time and could not be imported.")}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <section
              className="reporting-metrics import-metrics"
              aria-label="Import result summary"
            >
              <Metric
                label="Created"
                value={summary.createdRows ?? 0}
                tone="green"
              />
              <Metric
                label="Skipped"
                value={summary.skippedRows ?? 0}
                tone={(summary.skippedRows ?? 0) > 0 ? "amber" : undefined}
              />
              <Metric label="Rows in file" value={summary.totalRows} />
              {importView.provisionAccounts ? (
                <Metric
                  label="Accounts provisioned"
                  value={summary.accountsProvisioned ?? 0}
                />
              ) : null}
            </section>
            {rows.some((row) => row.status !== "CREATED") ? (
              <>
                <h2 className="import-section-title">
                  Rows that were not imported
                </h2>
                <RowTable
                  rows={rows.filter((row) => row.status !== "CREATED")}
                  caption="Rows that were not imported"
                />
              </>
            ) : null}
            <div className="feature-form__actions import-actions">
              {rows.some((row) => row.status !== "CREATED") ? (
                <Button
                  type="button"
                  variant="secondary"
                  disabled={reportMutation.isPending}
                  onClick={() => reportMutation.mutate(importView.id)}
                >
                  <Download size={16} aria-hidden="true" />
                  Download error report
                </Button>
              ) : null}
              <Button type="button" variant="secondary" onClick={resetToUpload}>
                Import another file
              </Button>
              <Button type="button" onClick={() => navigate("/team")}>
                <UsersRound size={16} aria-hidden="true" />
                Open employee directory
              </Button>
            </div>
            {reportMutation.isError ? (
              <p className="form-alert" role="alert">
                {describeError(reportMutation.error)}
              </p>
            ) : null}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
