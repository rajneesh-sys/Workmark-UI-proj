import { Link } from "react-router-dom";
import { ShieldAlert, ShieldCheck } from "lucide-react";

interface StatusPageProps {
  code: string;
  title: string;
  description: string;
  icon: typeof ShieldAlert;
  actionHref?: string;
  actionLabel?: string;
}

function StatusPage({
  code,
  title,
  description,
  icon: Icon,
  actionHref = "/workspace",
  actionLabel = "Back to workspace",
}: StatusPageProps) {
  return (
    <main className="status-page">
      <div className="status-page__content">
        <span className="status-page__code">{code}</span>
        <div className="status-page__icon">
          <Icon size={24} aria-hidden="true" />
        </div>
        <h1>{title}</h1>
        <p>{description}</p>
        <Link className="button button--primary" to={actionHref}>
          {actionLabel}
        </Link>
      </div>
    </main>
  );
}

export function UnauthorizedPage() {
  return (
    <StatusPage
      code="401"
      title="Sign in to continue"
      description="Your session is missing or has expired. Sign in again to continue."
      icon={ShieldAlert}
      actionHref="/login"
      actionLabel="Go to sign in"
    />
  );
}

export function ForbiddenPage() {
  return (
    <StatusPage
      code="403"
      title="You don’t have access"
      description="Your account does not have permission to view this page."
      icon={ShieldCheck}
    />
  );
}

export function NotFoundPage() {
  return (
    <StatusPage
      code="404"
      title="Page not found"
      description="The page may have moved or is not part of this workspace."
      icon={ShieldAlert}
    />
  );
}
