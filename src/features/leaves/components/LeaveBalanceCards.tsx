import { Card, CardContent } from "../../../components/ui/Card";
import { EmptyState } from "../../../components/ui/EmptyState";
import { ErrorState } from "../../../components/ui/ErrorState";
import { Skeleton } from "../../../components/ui/Skeleton";
import type { LeaveBalanceView } from "../../../types/api";
import { formatLeaveDays } from "../leave-utils";

interface LeaveBalanceCardsProps {
  balances: LeaveBalanceView[] | undefined;
  isPending: boolean;
  isError: boolean;
  error: Error | null;
  onRetry: () => void;
}

export function LeaveBalanceCards({
  balances,
  isPending,
  isError,
  error,
  onRetry,
}: LeaveBalanceCardsProps) {
  if (isPending) {
    return (
      <div
        className="leave-balance-grid"
        role="status"
        aria-label="Loading leave balances"
      >
        <Skeleton />
        <Skeleton />
        <Skeleton />
      </div>
    );
  }
  if (isError) {
    return (
      <ErrorState
        title="Unable to load leave balances"
        description={error?.message ?? "The balance request failed."}
        onRetry={onRetry}
      />
    );
  }
  if (!balances?.length) {
    return (
      <EmptyState
        title="No leave balances available"
        description="No ledger-backed leave balances were returned for this employee."
      />
    );
  }

  return (
    <div className="leave-balance-grid">
      {balances.map((balance) => (
        <Card key={balance.leaveType} className="leave-balance-card">
          <CardContent>
            <span className="leave-balance-card__type">
              {balance.leaveType.replaceAll("_", " ")}
            </span>
            <strong>{formatLeaveDays(balance.balanceDays)}</strong>
            <span>days available</span>
            <small>
              Annual allocation: {formatLeaveDays(balance.annualAllocationDays)}{" "}
              days
            </small>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
