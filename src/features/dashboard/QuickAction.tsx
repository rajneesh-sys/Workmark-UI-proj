import type { LucideIcon } from "lucide-react";
import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";

interface QuickActionProps {
  to: string;
  label: string;
  description: string;
  icon: LucideIcon;
}

export function QuickAction({
  to,
  label,
  description,
  icon: Icon,
}: QuickActionProps) {
  return (
    <Link className="quick-action" to={to}>
      <span className="quick-action__icon">
        <Icon size={18} aria-hidden="true" />
      </span>
      <span className="quick-action__copy">
        <strong>{label}</strong>
        <small>{description}</small>
      </span>
      <ArrowUpRight size={16} aria-hidden="true" />
    </Link>
  );
}
