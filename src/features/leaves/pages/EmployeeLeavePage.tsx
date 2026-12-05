import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "../../../components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../../components/ui/Card";
import { ApplyLeaveDialog } from "../components/ApplyLeaveDialog";
import { LeaveBalanceCards } from "../components/LeaveBalanceCards";
import { LeaveRequestListPanel } from "../components/LeaveRequestListPanel";
import { useMyLeaveBalances } from "../leave-query";

export function EmployeeLeavePage() {
  const [applyDialogOpen, setApplyDialogOpen] = useState(false);
  const balancesQuery = useMyLeaveBalances();

  return (
    <div className="feature-page">
      <header className="feature-page__header">
        <div>
          <span className="eyebrow">Time away</span>
          <h1>My leave</h1>
          <p>
            Review your leave balances and requests. WorkMark determines
            eligibility and available balance on the server.
          </p>
        </div>
        <Button type="button" onClick={() => setApplyDialogOpen(true)}>
          <Plus size={16} aria-hidden="true" />
          Apply for leave
        </Button>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Leave balances</CardTitle>
          <CardDescription>
            Ledger-backed balances returned for your authenticated employee
            account. Unpaid leave is not ledger-backed.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <LeaveBalanceCards
            balances={balancesQuery.data}
            isPending={balancesQuery.isPending}
            isError={balancesQuery.isError}
            error={balancesQuery.error}
            onRetry={() => void balancesQuery.refetch()}
          />
        </CardContent>
      </Card>

      <LeaveRequestListPanel
        scope="mine"
        title="My requests"
        description="Your own leave history returned by the authenticated self-service endpoint."
        emptyTitle="No leave requests yet"
        emptyDescription="Requests you submit will appear here."
      />

      {applyDialogOpen ? (
        <ApplyLeaveDialog open onOpenChange={setApplyDialogOpen} />
      ) : null}
    </div>
  );
}
