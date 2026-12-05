import { ErrorState } from "../../components/ui/ErrorState";
import { Skeleton } from "../../components/ui/Skeleton";
import { ApiError } from "../../services/api/ApiError";

export function DashboardLoading({ label }: { label: string }) {
  return (
    <div className="dashboard-loading" role="status" aria-label={label}>
      <Skeleton className="dashboard-loading__line" />
      <Skeleton className="dashboard-loading__line" />
      <Skeleton className="dashboard-loading__line dashboard-loading__line--short" />
    </div>
  );
}

export function DashboardError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  const description =
    error instanceof ApiError
      ? error.message
      : "This information could not be loaded. Please try again.";
  return (
    <ErrorState
      title="Unable to load this information"
      description={description}
      onRetry={onRetry}
    />
  );
}
