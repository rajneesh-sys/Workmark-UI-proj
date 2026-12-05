import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useWatch } from "react-hook-form";
import { useForm } from "react-hook-form";
import { useToast } from "../../../components/ui/Toast";
import { Button } from "../../../components/ui/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/Dialog";
import { Input } from "../../../components/ui/Input";
import { Textarea } from "../../../components/ui/Textarea";
import { ApiError } from "../../../services/api/ApiError";
import type { LeaveView } from "../../../types/api";
import { leaveTypes } from "../leave-contracts";
import { useApplyLeave } from "../leave-query";

const applyLeaveSchema = z
  .object({
    leaveType: z.enum(leaveTypes, { error: "Select a leave type." }),
    startDate: z.iso.date("Enter a valid start date."),
    endDate: z.iso.date("Enter a valid end date."),
    reason: z
      .string()
      .trim()
      .min(1, "Enter a reason for your request.")
      .max(1000, "Reasons must be 1000 characters or fewer."),
  })
  .refine((values) => values.endDate >= values.startDate, {
    message: "The end date must be on or after the start date.",
    path: ["endDate"],
  });

type ApplyLeaveValues = z.infer<typeof applyLeaveSchema>;

interface ApplyLeaveDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const requestFields: Readonly<Record<string, keyof ApplyLeaveValues>> = {
  leaveType: "leaveType",
  startDate: "startDate",
  endDate: "endDate",
  reason: "reason",
};

export function ApplyLeaveDialog({
  open,
  onOpenChange,
}: ApplyLeaveDialogProps) {
  const { toast } = useToast();
  const mutation = useApplyLeave();
  const form = useForm<ApplyLeaveValues>({
    resolver: zodResolver(applyLeaveSchema),
    defaultValues: { startDate: "", endDate: "", reason: "" },
  });
  const startDate = useWatch({
    control: form.control,
    name: "startDate",
  });

  const onSubmit = form.handleSubmit(async (values) => {
    mutation.reset();
    try {
      await mutation.mutateAsync(
        values satisfies Pick<
          LeaveView,
          "leaveType" | "startDate" | "endDate" | "reason"
        >,
      );
      toast({ title: "Leave request submitted" });
      onOpenChange(false);
    } catch (error) {
      if (error instanceof ApiError) {
        for (const [field, message] of Object.entries(error.fieldErrors)) {
          const formField = requestFields[field];
          if (formField) form.setError(formField, { message });
        }
      }
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Apply for leave</DialogTitle>
          <DialogDescription>
            Dates are inclusive calendar days. WorkMark validates overlaps and
            employee status on submission; policy and balance checks apply
            during approval.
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
            <label className="form-field__label" htmlFor="leave-type">
              Leave type
            </label>
            <select
              id="leave-type"
              className="field-input"
              aria-invalid={Boolean(form.formState.errors.leaveType)}
              {...form.register("leaveType")}
            >
              <option value="">Select a leave type</option>
              {leaveTypes.map((leaveType) => (
                <option key={leaveType} value={leaveType}>
                  {leaveType.replaceAll("_", " ")}
                </option>
              ))}
            </select>
            {form.formState.errors.leaveType?.message ? (
              <span className="field-error" role="alert">
                {form.formState.errors.leaveType.message}
              </span>
            ) : null}
          </div>
          <div className="feature-form feature-form--dates">
            <div className="form-field">
              <label className="form-field__label" htmlFor="leave-start-date">
                Start date
              </label>
              <Input
                id="leave-start-date"
                type="date"
                aria-invalid={Boolean(form.formState.errors.startDate)}
                {...form.register("startDate")}
              />
              {form.formState.errors.startDate?.message ? (
                <span className="field-error" role="alert">
                  {form.formState.errors.startDate.message}
                </span>
              ) : null}
            </div>
            <div className="form-field">
              <label className="form-field__label" htmlFor="leave-end-date">
                End date
              </label>
              <Input
                id="leave-end-date"
                type="date"
                min={startDate || undefined}
                aria-invalid={Boolean(form.formState.errors.endDate)}
                {...form.register("endDate")}
              />
              {form.formState.errors.endDate?.message ? (
                <span className="field-error" role="alert">
                  {form.formState.errors.endDate.message}
                </span>
              ) : null}
            </div>
          </div>
          <div className="form-field">
            <label className="form-field__label" htmlFor="leave-reason">
              Reason
            </label>
            <Textarea
              id="leave-reason"
              rows={4}
              maxLength={1000}
              aria-invalid={Boolean(form.formState.errors.reason)}
              {...form.register("reason")}
            />
            {form.formState.errors.reason?.message ? (
              <span className="field-error" role="alert">
                {form.formState.errors.reason.message}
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
              {mutation.isPending ? "Submitting..." : "Submit request"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
