import { useState } from "react";
import { Navigate } from "react-router-dom";
import { Card, CardContent } from "../../../components/ui/Card";
import { UserRole } from "../../../types/auth";
import type { EmployeeView } from "../../../types/api";
import { useAuth } from "../../auth/AuthProvider";
import { EmployeePicker } from "../components/EmployeePicker";
import { LeaveRequestListPanel } from "../components/LeaveRequestListPanel";
import { LeaveBalanceAdminPanel } from "./LeaveBalanceAdminPanel";
import { LeavePolicyPanel } from "./LeavePolicyPanel";

type StaffLeaveTab =
  "approvals" | "employee-requests" | "policies" | "balances";

function EmployeeRequestsPanel() {
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeView | null>(
    null,
  );

  return (
    <div className="leave-admin-grid">
      <Card>
        <CardContent>
          <EmployeePicker
            selected={selectedEmployee}
            onSelect={setSelectedEmployee}
          />
        </CardContent>
      </Card>
      <LeaveRequestListPanel
        scope="employee"
        employeeId={selectedEmployee?.id ?? ""}
        title="Employee leave history"
        description="Historical records for the selected employee, limited by the backend to your authorized scope."
        emptyTitle="No leave requests"
        emptyDescription="No leave requests were returned for this employee."
      />
    </div>
  );
}

export function StaffLeavePage() {
  const { user } = useAuth();
  const manager = user?.role === UserRole.Manager;
  const allowed =
    manager ||
    user?.role === UserRole.CompanyAdmin ||
    user?.role === UserRole.HR;
  const [activeTab, setActiveTab] = useState<StaffLeaveTab>("approvals");

  if (!allowed) {
    return <Navigate to="/forbidden" replace />;
  }

  const tabs: { id: StaffLeaveTab; label: string }[] = [
    { id: "approvals", label: "Pending approvals" },
    { id: "employee-requests", label: "Employee requests" },
    ...(manager
      ? []
      : [
          { id: "policies" as const, label: "Leave policies" },
          { id: "balances" as const, label: "Balances" },
        ]),
  ];

  return (
    <div className="feature-page">
      <header className="feature-page__header">
        <div>
          <span className="eyebrow">Time away</span>
          <h1>Leave management</h1>
          <p>
            {manager
              ? "Review requests and records within your authorized direct-report scope."
              : "Review company-scoped leave requests, policies, and balances returned by WorkMark."}
          </p>
        </div>
      </header>

      <div className="leave-tabs" role="tablist" aria-label="Leave management">
        {tabs.map((tab) => (
          <button
            type="button"
            role="tab"
            id={`leave-tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`leave-panel-${tab.id}`}
            className="leave-tabs__tab"
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <section
        role="tabpanel"
        id={`leave-panel-${activeTab}`}
        aria-labelledby={`leave-tab-${activeTab}`}
      >
        {activeTab === "approvals" ? (
          <LeaveRequestListPanel
            scope="pending"
            title="Pending leave requests"
            description={
              manager
                ? "Requests returned for your authorized direct reports only."
                : "Pending requests returned for the authenticated company."
            }
            emptyTitle="No pending leave requests"
            emptyDescription="There are no pending requests in the data available to your role."
          />
        ) : activeTab === "employee-requests" ? (
          <EmployeeRequestsPanel />
        ) : activeTab === "policies" && !manager ? (
          <LeavePolicyPanel />
        ) : activeTab === "balances" && !manager ? (
          <LeaveBalanceAdminPanel />
        ) : null}
      </section>
    </div>
  );
}
