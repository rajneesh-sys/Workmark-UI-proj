import { Building2, LineChart } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { DashboardPage } from "./DashboardPage";
import { QuickAction } from "./QuickAction";

export function SuperAdminDashboard() {
  return (
    <DashboardPage
      eyebrow="Platform workspace"
      title="Platform administration"
      description="Tools available to the Super Admin role, based on the current backend API contract."
    >
      <Card>
        <CardHeader>
          <CardTitle>Supported platform actions</CardTitle>
          <CardDescription>
            Review companies and administrator setup, or onboard a new company.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="quick-action-list">
            <QuickAction
              to="/platform/companies"
              label="Manage companies"
              description="Search companies, review lifecycle history, and manage status"
              icon={Building2}
            />
            <QuickAction
              to="/platform/companies/onboarding"
              label="Onboard a company"
              description="Create a company and its initial administrator"
              icon={Building2}
            />
          </div>
        </CardContent>
      </Card>
      <EmptyState
        icon={LineChart}
        title="Platform analytics are unavailable"
        description="General user-facing analytics and reporting are not supported. Company summary counts are available in the Companies page; no other platform statistics are fabricated."
      />
    </DashboardPage>
  );
}
