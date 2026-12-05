import { Link } from "react-router-dom";
import { Building2, FileClock, LineChart } from "lucide-react";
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
            Company onboarding is available. The backend does not expose a
            company listing or platform analytics API.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="quick-action-list">
            <QuickAction
              to="/platform/companies/onboarding"
              label="Onboard a company"
              description="Create a company and its initial administrator"
              icon={Building2}
            />
          </div>
        </CardContent>
      </Card>
      <div className="dashboard-grid dashboard-grid--two">
        <EmptyState
          icon={FileClock}
          title="Company history is unavailable"
          description="The backend does not provide company status history, so no history timeline is shown."
        />
        <EmptyState
          icon={LineChart}
          title="Platform analytics are unavailable"
          description="No user-facing analytics or reporting endpoint is available. No platform statistics are fabricated."
        />
      </div>
      <p className="dashboard-note">
        <Link to="/platform/companies/onboarding">
          Continue to company onboarding
        </Link>
      </p>
    </DashboardPage>
  );
}
