import type { ReactNode } from "react";
import { Link } from "react-router-dom";

interface AuthPageLayoutProps {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}

export function AuthPageLayout({
  eyebrow,
  title,
  description,
  children,
}: AuthPageLayoutProps) {
  return (
    <section className="auth-placeholder">
      <Link
        className="auth-placeholder__brand"
        to="/"
        aria-label="WorkMark home"
      >
        <span className="brand-mark brand-mark--light" aria-hidden="true">
          W
        </span>
        <span>WorkMark</span>
      </Link>
      <div className="auth-placeholder__content auth-page">
        <span className="eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{description}</p>
        {children}
      </div>
      <div className="auth-placeholder__footer">
        <span>Designed for people at work</span>
        <span>© WorkMark</span>
      </div>
    </section>
  );
}
