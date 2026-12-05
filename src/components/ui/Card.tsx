import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "../../lib/cn";

export function Card({ className, ...props }: HTMLAttributes<HTMLElement>) {
  return <section className={cn("card", className)} {...props} />;
}

export function CardHeader({ children }: { children: ReactNode }) {
  return <div className="card__header">{children}</div>;
}

export function CardTitle({ children }: { children: ReactNode }) {
  return <h2 className="card__title">{children}</h2>;
}

export function CardDescription({ children }: { children: ReactNode }) {
  return <p className="card__description">{children}</p>;
}

export function CardContent({ children }: { children: ReactNode }) {
  return <div className="card__content">{children}</div>;
}
