import { useState } from "react";
import { Button } from "../../../components/ui/Button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../../components/ui/Card";
import { ConfirmationDialog } from "../../../components/ui/ConfirmationDialog";
import { ErrorState } from "../../../components/ui/ErrorState";
import { Skeleton } from "../../../components/ui/Skeleton";
import { useToast } from "../../../components/ui/Toast";
import type { AttendanceView } from "../../../types/api";
import { useCheckIn, useCheckOut } from "../attendance-query";
import {
  formatAttendanceDate,
  formatAttendanceTimestamp,
  formatElapsedWorkingTime,
  formatWorkingMinutes,
  getAttendanceAction,
} from "../attendance-utils";
import { AttendanceStatusBadge } from "./AttendanceStatusBadge";

interface AttendanceActionPanelProps {
  records: AttendanceView[] | undefined;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  companyDate: string;
  timeZoneId: string;
  employeeId?: string;
  employeeActive?: boolean;
}

type AttendanceAction = "check-in" | "check-out";

export function AttendanceActionPanel({
  records,
  isPending,
  isError,
  onRetry,
  companyDate,
  timeZoneId,
  employeeId,
  employeeActive = true,
}: AttendanceActionPanelProps) {
  const [confirmAction, setConfirmAction] = useState<AttendanceAction | null>(
    null,
  );
  const checkInMutation = useCheckIn();
  const checkOutMutation = useCheckOut();
  const { toast } = useToast();
  const mutationPending =
    checkInMutation.isPending || checkOutMutation.isPending;
  const mutationError = checkInMutation.error ?? checkOutMutation.error;
  const action =
    employeeActive && records
      ? getAttendanceAction(records, companyDate)
      : "unavailable";
  const openRecord = records?.find((record) => record.checkOutTime === null);
  const todayRecord = records?.find(
    (record) => record.attendanceDate === companyDate,
  );

  function confirm() {
    if (!confirmAction || mutationPending) return;
    const mutation =
      confirmAction === "check-in" ? checkInMutation : checkOutMutation;
    mutation.mutate(employeeId, {
      onSuccess: (record) => {
        toast({
          title:
            confirmAction === "check-in"
              ? "Attendance checked in"
              : "Attendance checked out",
          description: `WorkMark recorded the action for ${formatAttendanceDate(record.attendanceDate)}.`,
        });
        setConfirmAction(null);
      },
    });
  }

  return (
    <Card className="attendance-action-panel">
      <CardHeader>
        <CardTitle>Attendance actions</CardTitle>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="attendance-action__loading" role="status">
            <Skeleton />
            <span>Checking recent attendance records…</span>
          </div>
        ) : isError ? (
          <ErrorState
            title="Unable to confirm attendance state"
            description="Check your connection and retry before recording an attendance action."
            onRetry={onRetry}
          />
        ) : (
          <>
            {mutationError && confirmAction === null ? (
              <p className="form-alert" role="alert">
                {mutationError.message}
              </p>
            ) : null}
            {openRecord ? (
              <div className="attendance-action__record">
                <AttendanceStatusBadge status={openRecord.status} />
                <span>
                  Open session ·{" "}
                  {formatAttendanceDate(openRecord.attendanceDate)}
                </span>
                <span>
                  Checked in{" "}
                  {formatAttendanceTimestamp(
                    openRecord.checkInTime,
                    timeZoneId,
                  )}
                </span>
                <span>
                  Recorded duration:{" "}
                  {formatWorkingMinutes(openRecord.totalWorkingMinutes)}
                </span>
              </div>
            ) : todayRecord ? (
              <div className="attendance-action__record">
                <AttendanceStatusBadge status={todayRecord.status} />
                <span>
                  Today’s attendance record is already present. A second
                  check-in is not available.
                </span>
                <span>
                  Check in{" "}
                  {formatAttendanceTimestamp(
                    todayRecord.checkInTime,
                    timeZoneId,
                  )}
                </span>
                <span>
                  Check out{" "}
                  {formatAttendanceTimestamp(
                    todayRecord.checkOutTime,
                    timeZoneId,
                  )}
                </span>
                <span>
                  Recorded duration:{" "}
                  {formatElapsedWorkingTime(
                    todayRecord.checkInTime,
                    todayRecord.checkOutTime,
                  )}
                </span>
              </div>
            ) : (
              <p className="attendance-action__note">
                No record was returned for {formatAttendanceDate(companyDate)}.
                A missing record does not mean absence.
              </p>
            )}
            {!employeeActive ? (
              <p className="attendance-action__note" role="status">
                Attendance actions are unavailable for inactive employees.
              </p>
            ) : action === "check-in" ? (
              <Button
                type="button"
                disabled={mutationPending}
                onClick={() => setConfirmAction("check-in")}
              >
                Check in
              </Button>
            ) : action === "check-out" ? (
              <Button
                type="button"
                disabled={mutationPending}
                onClick={() => setConfirmAction("check-out")}
              >
                Check out
              </Button>
            ) : (
              <p className="attendance-action__note" role="status">
                No action is available for this attendance state.
              </p>
            )}
            <p className="attendance-action__note">
              A completed session must exceed three hours to be marked Present.
              Exactly three hours or less is marked Absent.
            </p>
            <p className="attendance-action__note">
              WorkMark records server time in the company timezone. The API does
              not expose a separate open-session endpoint, so older open
              sessions are confirmed by the backend when an action is submitted.
            </p>
          </>
        )}
      </CardContent>
      <ConfirmationDialog
        open={confirmAction !== null}
        onOpenChange={(open) => {
          if (!open) setConfirmAction(null);
        }}
        title={
          confirmAction === "check-in"
            ? "Confirm check-in"
            : "Confirm check-out"
        }
        description="WorkMark will record the action using server time. You cannot enter or change the timestamp."
        confirmLabel={
          mutationPending
            ? "Submitting…"
            : confirmAction === "check-in"
              ? "Confirm check-in"
              : "Confirm check-out"
        }
        isPending={mutationPending}
        closeOnConfirm={false}
        {...(mutationError ? { error: mutationError.message } : {})}
        onConfirm={confirm}
      />
    </Card>
  );
}
