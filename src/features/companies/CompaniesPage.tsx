import { Building2 } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyState } from "../../components/ui/EmptyState";

export function CompaniesPage() {
  return (
    <div className="feature-page">
      <header className="feature-page__header">
        <div>
          <span className="eyebrow">Platform</span>
          <h1>Companies</h1>
          <p>Company onboarding and lifecycle management.</p>
        </div>
      </header>
      <EmptyState
        icon={Building2}
        title="Company directory unavailable"
        description="The backend does not currently provide a company directory or company details lookup. Activation status, resend, archive, restore, and deletion are also unavailable. After onboarding, you can change the new company’s active status on the confirmation screen."
        action={
          <Link
            className="button button--primary button--md"
            to="/platform/companies/onboarding"
          >
            Onboard a company
          </Link>
        }
      />
    </div>
  );
}
