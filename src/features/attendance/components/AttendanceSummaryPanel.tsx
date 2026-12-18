import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../../components/ui/Card";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ErrorState } from "../../../components/ui/ErrorState";
import { Skeleton } from "../../../components/ui/Skeleton";
import type { AttendanceSummary } from "../../../types/api";
import { formatWorkingMinutes } from "../attendance-utils";

interface AttendanceSummaryPanelProps {
  summary: AttendanceSummary | undefined;
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  hasEmployee: boolean;
  unavailableDescription?: string;
}

export function AttendanceSummaryPanel({
  summary,
  isPending,
  isError,
  onRetry,
  hasEmployee,
  unavailableDescription = "A monthly summary is available after selecting an authorized employee.",
}: AttendanceSummaryPanelProps) {
  return (
    <Card className="attendance-summary-panel">
      <CardHeader>
        <CardTitle>Monthly attendance summary</CardTitle>
        <CardDescription>
          Totals returned by WorkMark for one employee and the selected month.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {!hasEmployee ? (
          <EmptyState
            title="Monthly summary unavailable"
            description={unavailableDescription}
          />
        ) : isPending ? (
          <div
            className="attendance-summary-grid"
            role="status"
            aria-label="Loading monthly attendance summary"
          >
            {Array.from({ length: 7 }, (_, index) => (
              <Skeleton key={index} />
            ))}
          </div>
        ) : isError ? (
          <ErrorState
            title="Unable to load monthly summary"
            description="Check your connection and retry."
            onRetry={onRetry}
          />
        ) : summary ? (
          <dl className="attendance-summary-grid">
            <div>
              <dt>In progress</dt>
              <dd>{summary.inProgressDays}</dd>
            </div>
            <div>
              <dt>Present days</dt>
              <dd>{summary.presentDays}</dd>
            </div>
            <div>
              <dt>Absent days</dt>
              <dd>{summary.absentDays}</dd>
            </div>
            <div>
              <dt>Half days</dt>
              <dd>{summary.halfDays}</dd>
            </div>
            <div>
              <dt>Late days</dt>
              <dd>{summary.lateDays}</dd>
            </div>
            <div>
              <dt>On leave</dt>
              <dd>{summary.onLeaveDays}</dd>
            </div>
            <div>
              <dt>Recorded working time</dt>
              <dd>{formatWorkingMinutes(summary.totalWorkingMinutes)}</dd>
            </div>
          </dl>
        ) : (
          <EmptyState
            title="Monthly summary unavailable"
            description="WorkMark did not return a summary for this selection."
          />
        )}
      </CardContent>
    </Card>
  );
}
