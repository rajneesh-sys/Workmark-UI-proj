import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { Pencil } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../../components/ui/Card";
import { Badge } from "../../../components/ui/Badge";
import { Button } from "../../../components/ui/Button";
import {
  DataTable,
  type DataTableColumn,
} from "../../../components/ui/DataTable";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/Dialog";
import { ErrorState } from "../../../components/ui/ErrorState";
import { Input } from "../../../components/ui/Input";
import { Skeleton } from "../../../components/ui/Skeleton";
import { useToast } from "../../../components/ui/Toast";
import type { LeavePolicyView, LeaveView } from "../../../types/api";
import { leaveTypes } from "../leave-contracts";
import { useLeavePolicies, useUpdateLeavePolicy } from "../leave-query";

const policyFormSchema = z.object({
  annualAllocationDays: z
    .string()
    .regex(
      /^\d{1,5}(?:\.\d{1,2})?$/,
      "Enter a nonnegative amount (up to 2 decimals).",
    ),
  carryForwardLimitDays: z
    .string()
    .regex(
      /^\d{1,5}(?:\.\d{1,2})?$/,
      "Enter a nonnegative amount (up to 2 decimals).",
    ),
  allowNegativeBalance: z.enum(["true", "false"], {
    error: "Choose whether negative balances are allowed.",
  }),
  active: z.enum(["true", "false"], {
    error: "Choose whether this policy is active.",
  }),
});

type PolicyFormValues = z.infer<typeof policyFormSchema>;

function PolicyDialog({
  leaveType,
  policy,
  onOpenChange,
}: {
  leaveType: LeaveView["leaveType"];
  policy: LeavePolicyView | undefined;
  onOpenChange: (open: boolean) => void;
}) {
  const { toast } = useToast();
  const mutation = useUpdateLeavePolicy();
  const form = useForm<PolicyFormValues>({
    resolver: zodResolver(policyFormSchema),
    defaultValues: {
      annualAllocationDays:
        policy === undefined ? "" : String(policy.annualAllocationDays),
      carryForwardLimitDays:
        policy === undefined ? "" : String(policy.carryForwardLimitDays),
      ...(policy
        ? {
            allowNegativeBalance: policy.allowNegativeBalance
              ? "true"
              : "false",
            active: policy.active ? "true" : "false",
          }
        : {}),
    },
  });

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await mutation.mutateAsync({
        leaveType,
        request: {
          annualAllocationDays: Number(values["annualAllocationDays"]),
          carryForwardLimitDays: Number(values["carryForwardLimitDays"]),
          carryForwardExpiryMonths: 0,
          allowNegativeBalance: values["allowNegativeBalance"] === "true",
          active: values["active"] === "true",
        },
      });
      toast({ title: `${leaveType.replaceAll("_", " ")} policy saved` });
      onOpenChange(false);
    } catch {
      // The normalized mutation error is rendered in this dialog.
    }
  });

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {policy ? "Update" : "Configure"} {leaveType.replaceAll("_", " ")}{" "}
            policy
          </DialogTitle>
          <DialogDescription>
            Company-scoped policy values. Nonzero carry-forward expiry is not
            supported by the backend and is sent as 0.
          </DialogDescription>
        </DialogHeader>
        {mutation.isError ? (
          <p className="form-alert" role="alert">
            {mutation.error.message}
          </p>
        ) : null}
        <form
          className="feature-form feature-form--single"
          onSubmit={(event) => void onSubmit(event)}
          noValidate
        >
          <div className="form-field">
            <label
              className="form-field__label"
              htmlFor="leave-annual-allocation"
            >
              Annual allocation (days)
            </label>
            <Input
              id="leave-annual-allocation"
              type="number"
              min="0"
              max="99999.99"
              step="0.01"
              aria-invalid={Boolean(form.formState.errors.annualAllocationDays)}
              {...form.register("annualAllocationDays")}
            />
            {form.formState.errors.annualAllocationDays?.message ? (
              <span className="field-error" role="alert">
                {form.formState.errors.annualAllocationDays.message}
              </span>
            ) : null}
          </div>
          <div className="form-field">
            <label
              className="form-field__label"
              htmlFor="leave-carry-forward-limit"
            >
              Carry-forward limit (days)
            </label>
            <Input
              id="leave-carry-forward-limit"
              type="number"
              min="0"
              max="99999.99"
              step="0.01"
              aria-invalid={Boolean(
                form.formState.errors.carryForwardLimitDays,
              )}
              {...form.register("carryForwardLimitDays")}
            />
            {form.formState.errors.carryForwardLimitDays?.message ? (
              <span className="field-error" role="alert">
                {form.formState.errors.carryForwardLimitDays.message}
              </span>
            ) : null}
          </div>
          <div className="form-field">
            <label className="form-field__label" htmlFor="leave-allow-negative">
              Allow negative balance
            </label>
            <select
              id="leave-allow-negative"
              className="field-input"
              {...form.register("allowNegativeBalance")}
            >
              <option value="">Choose an option</option>
              <option value="false">No</option>
              <option value="true">Yes</option>
            </select>
            {form.formState.errors.allowNegativeBalance?.message ? (
              <span className="field-error" role="alert">
                {form.formState.errors.allowNegativeBalance.message}
              </span>
            ) : null}
          </div>
          <div className="form-field">
            <label className="form-field__label" htmlFor="leave-policy-active">
              Policy status
            </label>
            <select
              id="leave-policy-active"
              className="field-input"
              {...form.register("active")}
            >
              <option value="">Choose a status</option>
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
            {form.formState.errors.active?.message ? (
              <span className="field-error" role="alert">
                {form.formState.errors.active.message}
              </span>
            ) : null}
          </div>
          <div className="dialog-actions">
            <Button
              type="button"
              variant="secondary"
              disabled={mutation.isPending}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending ? "Saving..." : "Save policy"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function LeavePolicyPanel() {
  const policiesQuery = useLeavePolicies();
  const [editingType, setEditingType] = useState<LeaveView["leaveType"] | null>(
    null,
  );
  const policyByType = new Map(
    (policiesQuery.data ?? []).map((policy) => [policy.leaveType, policy]),
  );
  const columns: readonly DataTableColumn<LeaveView["leaveType"]>[] = [
    {
      key: "type",
      header: "Leave type",
      render: (leaveType) => leaveType.replaceAll("_", " "),
    },
    {
      key: "annual",
      header: "Annual allocation",
      render: (leaveType) =>
        policyByType.has(leaveType)
          ? `${policyByType.get(leaveType)?.annualAllocationDays} days`
          : "Not configured",
    },
    {
      key: "carry",
      header: "Carry-forward limit",
      render: (leaveType) =>
        policyByType.has(leaveType)
          ? `${policyByType.get(leaveType)?.carryForwardLimitDays} days`
          : "Not configured",
    },
    {
      key: "expiry",
      header: "Expiry",
      render: (leaveType) =>
        policyByType.has(leaveType)
          ? `${policyByType.get(leaveType)?.carryForwardExpiryMonths} months`
          : "Not configured",
    },
    {
      key: "active",
      header: "Status",
      render: (leaveType) => {
        const policy = policyByType.get(leaveType);
        return policy ? (
          <Badge tone={policy.active ? "green" : "neutral"}>
            {policy.active ? "Active" : "Inactive"}
          </Badge>
        ) : (
          <Badge tone="amber">Not configured</Badge>
        );
      },
    },
    {
      key: "actions",
      header: "Actions",
      render: (leaveType) => (
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => setEditingType(leaveType)}
        >
          <Pencil size={14} aria-hidden="true" />
          {policyByType.has(leaveType) ? "Edit" : "Configure"}
        </Button>
      ),
    },
  ];

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Leave policies</CardTitle>
          <CardDescription>
            Configure the backend-defined leave types for this company. HR and
            Company Admin permissions are checked again by the backend.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {policiesQuery.isPending ? (
            <div
              className="table-loading"
              role="status"
              aria-label="Loading leave policies"
            >
              <Skeleton />
              <Skeleton />
            </div>
          ) : policiesQuery.isError ? (
            <ErrorState
              title="Unable to load leave policies"
              description={policiesQuery.error.message}
              onRetry={() => void policiesQuery.refetch()}
            />
          ) : (
            <DataTable
              caption="Company leave policies"
              columns={columns}
              rows={leaveTypes}
              getRowKey={(leaveType) => leaveType}
            />
          )}
        </CardContent>
      </Card>
      {editingType ? (
        <PolicyDialog
          key={`${editingType}-${policyByType.get(editingType)?.id ?? "new"}`}
          leaveType={editingType}
          policy={policyByType.get(editingType)}
          onOpenChange={(open) => {
            if (!open) setEditingType(null);
          }}
        />
      ) : null}
    </>
  );
}
