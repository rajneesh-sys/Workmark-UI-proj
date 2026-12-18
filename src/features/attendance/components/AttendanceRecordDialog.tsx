import { useEffect, useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useForm, useWatch } from "react-hook-form";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../../components/ui/Card";
import { Button } from "../../../components/ui/Button";
import { ConfirmationDialog } from "../../../components/ui/ConfirmationDialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../../components/ui/Dialog";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ErrorState } from "../../../components/ui/ErrorState";
import { FormField } from "../../../components/ui/FormField";
import { Input } from "../../../components/ui/Input";
import { Pagination } from "../../../components/ui/Pagination";
import { Skeleton } from "../../../components/ui/Skeleton";
import { Textarea } from "../../../components/ui/Textarea";
import { useToast } from "../../../components/ui/Toast";
import type {
  AttendanceCorrectionRequest,
  AttendanceCorrectionView,
  AttendanceView,
  KnownAttendanceStatus,
} from "../../../types/api";
import {
  useAttendanceCorrections,
  useCorrectAttendance,
} from "../attendance-query";
import {
  attendanceStatuses,
  companyLocalDateTimeToInstant,
  eligibleCorrectionStatuses,
  formatAttendanceDate,
  formatAttendanceTimestamp,
  formatElapsedWorkingTime,
  formatWorkingMinutes,
  instantToCompanyLocalDateTime,
  isKnownAttendanceStatus,
} from "../attendance-utils";
import { AttendanceStatusBadge } from "./AttendanceStatusBadge";

interface AttendanceRecordDialogProps {
  record: AttendanceView | null;
  timeZoneId: string;
  canCorrect: boolean;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const correctionFormSchema = z.object({
  attendanceDate: z.iso.date(),
  checkInTime: z.string().min(1, "Enter a check-in time."),
  checkOutTime: z.string(),
  status: z.enum(attendanceStatuses),
  reason: z.string().trim().min(1, "Enter a correction reason.").max(1000),
});

type CorrectionFormValues = z.infer<typeof correctionFormSchema>;

function unchangedLocalTime(
  value: string,
  original: string,
  timeZoneId: string,
): boolean {
  const normalize = (text: string) => {
    const match = /^(.{16})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(text);
    return match
      ? `${match[1]}:${match[2] ?? "00"}.${(match[3] ?? "").padEnd(3, "0")}`
      : text;
  };
  return (
    normalize(value) ===
    normalize(instantToCompanyLocalDateTime(original, timeZoneId))
  );
}

function hasKnownAttendanceStatus(
  record: AttendanceView,
): record is AttendanceView & { status: KnownAttendanceStatus } {
  return isKnownAttendanceStatus(record.status);
}

function CorrectionHistory({
  attendanceId,
  timeZoneId,
}: {
  attendanceId: string;
  timeZoneId: string;
}) {
  const [page, setPage] = useState(0);
  const params = { page, size: 20, sort: "correctedAt,desc" };
  const query = useAttendanceCorrections(attendanceId, params);

  if (query.isPending) {
    return (
      <div
        className="table-loading"
        role="status"
        aria-label="Loading corrections"
      >
        <Skeleton />
      </div>
    );
  }
  if (query.isError) {
    return (
      <ErrorState
        title="Unable to load correction history"
        description="Check your connection and retry."
        onRetry={() => void query.refetch()}
      />
    );
  }
  if (query.data.content.length === 0) {
    return (
      <EmptyState
        title="No corrections recorded"
        description="This attendance record has no correction history."
      />
    );
  }

  return (
    <>
      <ol className="attendance-correction-history">
        {query.data.content.map((correction: AttendanceCorrectionView) => (
          <li key={correction.id}>
            <strong>
              Corrected{" "}
              {formatAttendanceTimestamp(correction.correctedAt, timeZoneId)}
            </strong>
            <span>By account {correction.correctedBy}</span>
            <p>{correction.reason}</p>
            <div className="attendance-correction-history__change">
              <span>
                Before:{" "}
                {formatAttendanceDate(correction.originalAttendanceDate)}
                {" · "}
                {formatAttendanceTimestamp(
                  correction.originalCheckInTime,
                  timeZoneId,
                )}
                {" – "}
                {formatAttendanceTimestamp(
                  correction.originalCheckOutTime,
                  timeZoneId,
                )}
                {" · "}
                {formatWorkingMinutes(correction.originalWorkingMinutes)}
              </span>
              <AttendanceStatusBadge status={correction.originalStatus} />
              <span>
                After:{" "}
                {formatAttendanceDate(correction.correctedAttendanceDate)}
                {" · "}
                {formatAttendanceTimestamp(
                  correction.correctedCheckInTime,
                  timeZoneId,
                )}
                {" – "}
                {formatAttendanceTimestamp(
                  correction.correctedCheckOutTime,
                  timeZoneId,
                )}
                {" · "}
                {formatWorkingMinutes(correction.correctedWorkingMinutes)}
              </span>
              <AttendanceStatusBadge status={correction.correctedStatus} />
            </div>
          </li>
        ))}
      </ol>
      {query.data.totalPages > 1 ? (
        <Pagination
          page={query.data.pageNumber}
          totalPages={query.data.totalPages}
          onPageChange={setPage}
        />
      ) : null}
    </>
  );
}

function AttendanceCorrectionForm({
  record,
  timeZoneId,
  onComplete,
}: {
  record: AttendanceView & { status: KnownAttendanceStatus };
  timeZoneId: string;
  onComplete: () => void;
}) {
  const [pendingRequest, setPendingRequest] =
    useState<AttendanceCorrectionRequest | null>(null);
  const mutation = useCorrectAttendance();
  const { toast } = useToast();
  const form = useForm<CorrectionFormValues>({
    resolver: zodResolver(correctionFormSchema),
    defaultValues: {
      attendanceDate: record.attendanceDate,
      checkInTime: instantToCompanyLocalDateTime(
        record.checkInTime,
        timeZoneId,
      ),
      checkOutTime: record.checkOutTime
        ? instantToCompanyLocalDateTime(record.checkOutTime, timeZoneId)
        : "",
      status: record.status,
      reason: "",
    },
  });
  const [checkInValue, checkOutValue, selectedStatus] = useWatch({
    control: form.control,
    name: ["checkInTime", "checkOutTime", "status"],
  });
  const eligibility = useMemo(() => {
    try {
      const checkIn = unchangedLocalTime(
        checkInValue,
        record.checkInTime,
        timeZoneId,
      )
        ? record.checkInTime
        : companyLocalDateTimeToInstant(checkInValue, timeZoneId);
      const checkOut = checkOutValue
        ? record.checkOutTime &&
          unchangedLocalTime(checkOutValue, record.checkOutTime, timeZoneId)
          ? record.checkOutTime
          : companyLocalDateTimeToInstant(checkOutValue, timeZoneId)
        : null;
      const statuses = eligibleCorrectionStatuses(checkIn, checkOut);
      return {
        statuses,
        error: statuses.length ? null : "Check-out cannot be before check-in.",
      };
    } catch (error) {
      return {
        statuses: [] as readonly KnownAttendanceStatus[],
        error:
          error instanceof Error
            ? error.message
            : "Enter valid attendance times.",
      };
    }
  }, [
    checkInValue,
    checkOutValue,
    timeZoneId,
    record.checkInTime,
    record.checkOutTime,
  ]);
  const { setValue } = form;
  useEffect(() => {
    const first = eligibility.statuses[0];
    if (first && !eligibility.statuses.includes(selectedStatus)) {
      setValue("status", first, { shouldValidate: true });
    }
  }, [eligibility.statuses, selectedStatus, setValue]);

  function stageCorrection(values: CorrectionFormValues) {
    let checkInTime: string;
    try {
      checkInTime = unchangedLocalTime(
        values.checkInTime,
        record.checkInTime,
        timeZoneId,
      )
        ? record.checkInTime
        : companyLocalDateTimeToInstant(values.checkInTime, timeZoneId);
    } catch (error) {
      form.setError("checkInTime", {
        message:
          error instanceof Error
            ? error.message
            : "Enter a valid check-in time.",
      });
      return;
    }

    let checkOutTime: string | null = null;
    if (values.checkOutTime) {
      try {
        checkOutTime =
          record.checkOutTime &&
          unchangedLocalTime(
            values.checkOutTime,
            record.checkOutTime,
            timeZoneId,
          )
            ? record.checkOutTime
            : companyLocalDateTimeToInstant(values.checkOutTime, timeZoneId);
      } catch (error) {
        form.setError("checkOutTime", {
          message:
            error instanceof Error
              ? error.message
              : "Enter a valid check-out time.",
        });
        return;
      }
      if (Date.parse(checkOutTime) < Date.parse(checkInTime)) {
        form.setError("checkOutTime", {
          message: "Check-out cannot be before check-in.",
        });
        return;
      }
    }

    if (
      !eligibleCorrectionStatuses(checkInTime, checkOutTime).includes(
        values.status,
      )
    ) {
      form.setError("status", {
        message: "Choose a status allowed for these times.",
      });
      return;
    }
    setPendingRequest({
      attendanceDate: values.attendanceDate,
      checkInTime,
      checkOutTime,
      status: values.status,
      reason: values.reason.trim(),
    });
  }

  function confirmCorrection() {
    if (!pendingRequest || mutation.isPending) return;
    mutation.mutate(
      { attendanceId: record.id, request: pendingRequest },
      {
        onSuccess: () => {
          toast({
            title: "Attendance corrected",
            description: "The correction and its audit history were recorded.",
          });
          onComplete();
        },
      },
    );
  }

  return (
    <>
      <Card className="attendance-correction-form">
        <CardHeader>
          <CardTitle>Correct attendance</CardTitle>
          <CardDescription>
            Local date and time values are interpreted in {timeZoneId}. Saving
            creates an immutable correction-history entry.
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
            onSubmit={(event) => {
              void form.handleSubmit(stageCorrection)(event);
            }}
            noValidate
          >
            <FormField
              label="Attendance date"
              htmlFor="correction-attendance-date"
              {...(form.formState.errors.attendanceDate?.message
                ? { error: form.formState.errors.attendanceDate.message }
                : {})}
            >
              <Input
                id="correction-attendance-date"
                type="date"
                aria-invalid={Boolean(form.formState.errors.attendanceDate)}
                {...form.register("attendanceDate")}
              />
            </FormField>
            <FormField
              label="Check-in time"
              htmlFor="correction-check-in"
              {...(form.formState.errors.checkInTime?.message
                ? { error: form.formState.errors.checkInTime.message }
                : {})}
            >
              <Input
                id="correction-check-in"
                type="datetime-local"
                step="1"
                aria-invalid={Boolean(form.formState.errors.checkInTime)}
                {...form.register("checkInTime")}
              />
            </FormField>
            <FormField
              label="Check-out time (optional)"
              htmlFor="correction-check-out"
              {...(form.formState.errors.checkOutTime?.message
                ? { error: form.formState.errors.checkOutTime.message }
                : {})}
            >
              <Input
                id="correction-check-out"
                type="datetime-local"
                step="1"
                aria-invalid={Boolean(form.formState.errors.checkOutTime)}
                {...form.register("checkOutTime")}
              />
            </FormField>
            <FormField
              label="Status"
              htmlFor="correction-status"
              {...(form.formState.errors.status?.message
                ? { error: form.formState.errors.status.message }
                : {})}
            >
              <select
                id="correction-status"
                className="field-input"
                disabled={eligibility.statuses.length === 0}
                aria-invalid={Boolean(form.formState.errors.status)}
                {...form.register("status")}
              >
                {eligibility.statuses.length === 0 ? (
                  <option value="">Enter valid times first</option>
                ) : null}
                {eligibility.statuses.map((status) => (
                  <option key={status} value={status}>
                    {status.replaceAll("_", " ")}
                  </option>
                ))}
              </select>
            </FormField>
            <p className="attendance-action__note">
              {eligibility.error ??
                "Present requires more than three hours. Completed records may use an authorized exception."}
            </p>
            <FormField
              label="Correction reason"
              htmlFor="correction-reason"
              {...(form.formState.errors.reason?.message
                ? { error: form.formState.errors.reason.message }
                : {})}
            >
              <Textarea
                id="correction-reason"
                maxLength={1000}
                aria-invalid={Boolean(form.formState.errors.reason)}
                {...form.register("reason")}
              />
            </FormField>
            <div className="feature-form__actions attendance-correction-form__actions">
              <Button
                type="submit"
                disabled={
                  mutation.isPending || eligibility.statuses.length === 0
                }
              >
                Review correction
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <ConfirmationDialog
        open={pendingRequest !== null}
        onOpenChange={(open) => {
          if (!open) setPendingRequest(null);
        }}
        title="Confirm attendance correction"
        description="This updates the attendance record and permanently adds a correction entry to its audit history."
        confirmLabel="Save correction"
        destructive
        isPending={mutation.isPending}
        closeOnConfirm={false}
        {...(mutation.error ? { error: mutation.error.message } : {})}
        onConfirm={confirmCorrection}
      />
    </>
  );
}

export function AttendanceRecordDialog({
  record,
  timeZoneId,
  canCorrect,
  open,
  onOpenChange,
}: AttendanceRecordDialogProps) {
  if (!record) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="attendance-record-dialog">
        <DialogHeader>
          <DialogTitle>Attendance details</DialogTitle>
          <DialogDescription>
            Record details and, where permitted, its immutable correction
            history.
          </DialogDescription>
        </DialogHeader>
        <dl className="attendance-record-details">
          <div>
            <dt>Attendance date</dt>
            <dd>{formatAttendanceDate(record.attendanceDate)}</dd>
          </div>
          <div>
            <dt>Status</dt>
            <dd>
              <AttendanceStatusBadge status={record.status} />
            </dd>
          </div>
          <div>
            <dt>Check-in</dt>
            <dd>{formatAttendanceTimestamp(record.checkInTime, timeZoneId)}</dd>
          </div>
          <div>
            <dt>Check-out</dt>
            <dd>
              {formatAttendanceTimestamp(record.checkOutTime, timeZoneId)}
            </dd>
          </div>
          <div>
            <dt>Recorded working time</dt>
            <dd>
              {formatElapsedWorkingTime(
                record.checkInTime,
                record.checkOutTime,
              )}
            </dd>
          </div>
          <div>
            <dt>Employee record</dt>
            <dd>{record.employeeId}</dd>
          </div>
        </dl>
        {canCorrect ? (
          <>
            <Card className="attendance-correction-history-card">
              <CardHeader>
                <CardTitle>Correction history</CardTitle>
                <CardDescription>
                  Changes are returned from the backend audit endpoint.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <CorrectionHistory
                  attendanceId={record.id}
                  timeZoneId={timeZoneId}
                />
              </CardContent>
            </Card>
            {hasKnownAttendanceStatus(record) ? (
              <AttendanceCorrectionForm
                key={`${record.id}:${record.attendanceDate}:${record.checkInTime}:${record.checkOutTime}`}
                record={record}
                timeZoneId={timeZoneId}
                onComplete={() => onOpenChange(false)}
              />
            ) : (
              <p className="attendance-action__note" role="status">
                This record has an unknown status. Correction is unavailable
                until the status contract is verified.
              </p>
            )}
          </>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
