import type { ReactNode } from "react";

interface DashboardPageProps {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
  children: ReactNode;
}

export function DashboardPage({
  eyebrow,
  title,
  description,
  actions,
  children,
}: DashboardPageProps) {
  return (
    <div className="dashboard-page">
      <header className="dashboard-page__header">
        <div>
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p>{description}</p>
        </div>
        {actions ? (
          <div className="dashboard-page__actions">{actions}</div>
        ) : null}
      </header>
      {children}
    </div>
  );
}
