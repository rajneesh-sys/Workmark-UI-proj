import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useForm } from "react-hook-form";
import { Button } from "../../../components/ui/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/Dialog";
import { Textarea } from "../../../components/ui/Textarea";
import type { LeaveView } from "../../../types/api";
import type { LeaveAction } from "../leave-utils";

const actionCommentSchema = z.object({
  comment: z
    .string()
    .trim()
    .min(1, "Enter a comment.")
    .max(1000, "Comments must be 1000 characters or fewer."),
});

type ActionCommentValues = z.infer<typeof actionCommentSchema>;

const actionCopy: Record<
  LeaveAction,
  { title: string; label: string; description: string; confirm: string }
> = {
  approve: {
    title: "Approve leave request",
    label: "Approval comment",
    description:
      "The backend checks the employee, leave policy, and available balance before approval.",
    confirm: "Approve request",
  },
  reject: {
    title: "Reject leave request",
    label: "Rejection comment",
    description: "A comment is required and will be recorded in leave history.",
    confirm: "Reject request",
  },
  cancel: {
    title: "Cancel leave request",
    label: "Cancellation comment",
    description:
      "The backend checks the current status and any applicable cancellation cutoff.",
    confirm: "Cancel request",
  },
};

interface LeaveActionDialogProps {
  action: LeaveAction;
  leave: LeaveView;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (comment: string) => Promise<void>;
  error: string | undefined;
  isPending: boolean;
}

export function LeaveActionDialog({
  action,
  leave,
  open,
  onOpenChange,
  onSubmit,
  error,
  isPending,
}: LeaveActionDialogProps) {
  const form = useForm<ActionCommentValues>({
    resolver: zodResolver(actionCommentSchema),
    defaultValues: { comment: "" },
  });
  const copy = actionCopy[action];
  const handleSubmit = form.handleSubmit(async ({ comment }) => {
    await onSubmit(comment);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
          <DialogDescription>
            {copy.description} Request {leave.id}.
          </DialogDescription>
        </DialogHeader>
        {error ? (
          <p className="form-alert" role="alert">
            {error}
          </p>
        ) : null}
        <form
          className="feature-form feature-form--single"
          onSubmit={(event) => void handleSubmit(event)}
        >
          <div className="form-field">
            <label className="form-field__label" htmlFor="leave-action-comment">
              {copy.label}
            </label>
            <Textarea
              id="leave-action-comment"
              rows={4}
              maxLength={1000}
              aria-invalid={Boolean(form.formState.errors.comment)}
              {...form.register("comment")}
            />
            {form.formState.errors.comment?.message ? (
              <span className="field-error" role="alert">
                {form.formState.errors.comment.message}
              </span>
            ) : null}
          </div>
          <div className="dialog-actions">
            <Button
              type="button"
              variant="secondary"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              Keep request
            </Button>
            <Button
              type="submit"
              variant={action === "approve" ? "primary" : "danger"}
              disabled={isPending}
            >
              {isPending ? "Submitting..." : copy.confirm}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
