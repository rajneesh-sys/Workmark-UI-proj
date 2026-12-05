import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useForm } from "react-hook-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import {
  DataTable,
  type DataTableColumn,
} from "../../../components/ui/DataTable";
import { ErrorState } from "../../../components/ui/ErrorState";
import { Input } from "../../../components/ui/Input";
import { Pagination } from "../../../components/ui/Pagination";
import { Skeleton } from "../../../components/ui/Skeleton";
import { Textarea } from "../../../components/ui/Textarea";
import { useToast } from "../../../components/ui/Toast";
import type {
  EmployeeView,
  LeaveBalanceEntryView,
  LeaveTransactionType,
} from "../../../types/api";
import { EmployeePicker } from "../components/EmployeePicker";
import { LeaveBalanceCards } from "../components/LeaveBalanceCards";
import {
  useAddLeaveBalanceTransaction,
  useEmployeeLeaveBalances,
  useEmployeeLeaveLedger,
} from "../leave-query";
import { formatLeaveDays } from "../leave-utils";

const transactionTypes = [
  "ALLOCATION",
  "ACCRUAL",
  "MANUAL_ADJUSTMENT",
  "CARRY_FORWARD",
  "EXPIRY",
] as const satisfies readonly LeaveTransactionType[];

const transactionSchema = z
  .object({
    leaveType: z.enum(["CASUAL", "SICK", "EARNED"], {
      error: "Select a ledger-backed leave type.",
    }),
    transactionType: z.enum(transactionTypes, {
      error: "Select a transaction type.",
    }),
    deltaDays: z
      .string()
      .regex(
        /^-?\d{1,5}(?:\.\d{1,2})?$/,
        "Enter an amount with up to 5 integer and 2 decimal digits.",
      ),
    reason: z
      .string()
      .trim()
      .min(1, "Enter a reason for the adjustment.")
      .max(1000, "Reasons must be 1000 characters or fewer."),
  })
  .superRefine((values, context) => {
    const delta = Number(values.deltaDays);
    if (delta === 0) {
      context.addIssue({
        code: "custom",
        path: ["deltaDays"],
        message: "The transaction amount cannot be zero.",
      });
    } else if (
      ["ALLOCATION", "ACCRUAL", "CARRY_FORWARD"].includes(
        values.transactionType,
      ) &&
      delta < 0
    ) {
      context.addIssue({
        code: "custom",
        path: ["deltaDays"],
        message: "This transaction type requires a positive amount.",
      });
    } else if (values.transactionType === "EXPIRY" && delta > 0) {
      context.addIssue({
        code: "custom",
        path: ["deltaDays"],
        message: "Expiry requires a negative amount.",
      });
    }
  });

type TransactionFormValues = z.infer<typeof transactionSchema>;

function formatInstant(value: string) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function LeaveBalanceAdminPanel() {
  const { toast } = useToast();
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeView | null>(
    null,
  );
  const employeeId = selectedEmployee?.id ?? "";
  const [ledgerPageState, setLedgerPageState] = useState({
    employeeId,
    page: 0,
  });
  const ledgerPage =
    ledgerPageState.employeeId === employeeId ? ledgerPageState.page : 0;
  const balancesQuery = useEmployeeLeaveBalances(employeeId);
  const ledgerQuery = useEmployeeLeaveLedger(employeeId, ledgerPage);
  const mutation = useAddLeaveBalanceTransaction();
  const form = useForm<TransactionFormValues>({
    resolver: zodResolver(transactionSchema),
    defaultValues: { deltaDays: "", reason: "" },
  });

  function setLedgerPage(page: number) {
    setLedgerPageState({ employeeId, page });
  }

  const onSubmit = form.handleSubmit(async (values) => {
    if (!selectedEmployee) return;
    try {
      await mutation.mutateAsync({
        employeeId: selectedEmployee.id,
        leaveType: values.leaveType,
        transactionType: values.transactionType,
        deltaDays: Number(values.deltaDays),
        reason: values.reason.trim(),
      });
      form.reset({ deltaDays: "", reason: "" });
      toast({ title: "Leave balance transaction recorded" });
    } catch {
      // The normalized mutation error is rendered with the form.
    }
  });

  const columns: readonly DataTableColumn<LeaveBalanceEntryView>[] = [
    {
      key: "effectiveAt",
      header: "Effective",
      render: (entry) => formatInstant(entry.effectiveAt),
    },
    {
      key: "leaveType",
      header: "Leave type",
      render: (entry) => entry.leaveType.replaceAll("_", " "),
    },
    {
      key: "transactionType",
      header: "Transaction",
      render: (entry) => entry.transactionType.replaceAll("_", " "),
    },
    {
      key: "deltaDays",
      header: "Change",
      render: (entry) => `${formatLeaveDays(entry.deltaDays)} days`,
    },
    {
      key: "reason",
      header: "Reason",
      render: (entry) => entry.reason,
    },
  ];

  return (
    <div className="leave-admin-grid">
      <Card>
        <CardHeader>
          <CardTitle>Employee leave balances</CardTitle>
          <CardDescription>
            Choose an employee returned by the backend's role-scoped directory.
            No tenant or employee scope is inferred by the browser.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <EmployeePicker
            selected={selectedEmployee}
            onSelect={setSelectedEmployee}
          />
          {selectedEmployee ? (
            <section className="leave-balance-section">
              <h3>
                {selectedEmployee.firstName} {selectedEmployee.lastName}
              </h3>
              <LeaveBalanceCards
                balances={balancesQuery.data}
                isPending={balancesQuery.isPending}
                isError={balancesQuery.isError}
                error={balancesQuery.error}
                onRetry={() => void balancesQuery.refetch()}
              />
            </section>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Record a balance transaction</CardTitle>
          <CardDescription>
            The backend enforces active policy, annual allocation,
            carry-forward, signed transaction, and resulting-balance rules.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!selectedEmployee ? (
            <p className="leave-panel-note">
              Select an employee above before recording a transaction.
            </p>
          ) : selectedEmployee.status !== "ACTIVE" ? (
            <p className="leave-panel-note" role="status">
              Balance transactions are unavailable for inactive employees.
            </p>
          ) : (
            <>
              {mutation.isError ? (
                <p className="form-alert" role="alert">
                  {mutation.error.message}
                </p>
              ) : null}
              <form
                className="feature-form"
                onSubmit={(event) => void onSubmit(event)}
                noValidate
              >
                <div className="form-field">
                  <label
                    className="form-field__label"
                    htmlFor="balance-leave-type"
                  >
                    Leave type
                  </label>
                  <select
                    id="balance-leave-type"
                    className="field-input"
                    {...form.register("leaveType")}
                  >
                    <option value="">Select a type</option>
                    <option value="CASUAL">Casual</option>
                    <option value="SICK">Sick</option>
                    <option value="EARNED">Earned</option>
                  </select>
                  {form.formState.errors.leaveType?.message ? (
                    <span className="field-error" role="alert">
                      {form.formState.errors.leaveType.message}
                    </span>
                  ) : null}
                </div>
                <div className="form-field">
                  <label
                    className="form-field__label"
                    htmlFor="balance-transaction-type"
                  >
                    Transaction
                  </label>
                  <select
                    id="balance-transaction-type"
                    className="field-input"
                    {...form.register("transactionType")}
                  >
                    <option value="">Select a transaction</option>
                    {transactionTypes.map((type) => (
                      <option key={type} value={type}>
                        {type.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                  {form.formState.errors.transactionType?.message ? (
                    <span className="field-error" role="alert">
                      {form.formState.errors.transactionType.message}
                    </span>
                  ) : null}
                </div>
                <div className="form-field">
                  <label className="form-field__label" htmlFor="balance-delta">
                    Amount (days)
                  </label>
                  <Input
                    id="balance-delta"
                    type="number"
                    min="-99999.99"
                    max="99999.99"
                    step="0.01"
                    aria-invalid={Boolean(form.formState.errors.deltaDays)}
                    {...form.register("deltaDays")}
                  />
                  {form.formState.errors.deltaDays?.message ? (
                    <span className="field-error" role="alert">
                      {form.formState.errors.deltaDays.message}
                    </span>
                  ) : null}
                </div>
                <div className="form-field form-field--wide">
                  <label className="form-field__label" htmlFor="balance-reason">
                    Reason
                  </label>
                  <Textarea
                    id="balance-reason"
                    rows={3}
                    maxLength={1000}
                    {...form.register("reason")}
                  />
                  {form.formState.errors.reason?.message ? (
                    <span className="field-error" role="alert">
                      {form.formState.errors.reason.message}
                    </span>
                  ) : null}
                </div>
                <div className="feature-form__actions form-field--wide">
                  <Button type="submit" disabled={mutation.isPending}>
                    {mutation.isPending ? "Recording..." : "Record transaction"}
                  </Button>
                </div>
              </form>
            </>
          )}
        </CardContent>
      </Card>

      {selectedEmployee ? (
        <Card className="leave-admin-grid__wide">
          <CardHeader>
            <CardTitle>Balance ledger</CardTitle>
            <CardDescription>
              Immutable transactions returned by the backend, newest first.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {ledgerQuery.isPending ? (
              <div
                className="table-loading"
                role="status"
                aria-label="Loading balance ledger"
              >
                <Skeleton />
                <Skeleton />
              </div>
            ) : ledgerQuery.isError ? (
              <ErrorState
                title="Unable to load balance ledger"
                description={ledgerQuery.error.message}
                onRetry={() => void ledgerQuery.refetch()}
              />
            ) : ledgerQuery.data.content.length === 0 ? (
              <p className="leave-panel-note">
                No balance transactions were returned for this employee.
              </p>
            ) : (
              <>
                <DataTable
                  caption="Employee leave balance ledger"
                  columns={columns}
                  rows={ledgerQuery.data.content}
                  getRowKey={(entry) => entry.id}
                />
                {ledgerQuery.data.totalPages > 1 ? (
                  <Pagination
                    page={ledgerQuery.data.pageNumber}
                    totalPages={ledgerQuery.data.totalPages}
                    onPageChange={setLedgerPage}
                  />
                ) : null}
              </>
            )}
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
