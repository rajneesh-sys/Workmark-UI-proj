import type { LucideIcon } from "lucide-react";
import { Card, CardContent } from "../../components/ui/Card";

interface DashboardStatProps {
  label: string;
  value: string | number;
  description: string;
  icon: LucideIcon;
}

export function DashboardStat({
  label,
  value,
  description,
  icon: Icon,
}: DashboardStatProps) {
  return (
    <Card className="dashboard-stat">
      <CardContent>
        <div className="dashboard-stat__top">
          <span>{label}</span>
          <span className="dashboard-stat__icon">
            <Icon size={18} aria-hidden="true" />
          </span>
        </div>
        <strong className="dashboard-stat__value">{value}</strong>
        <p>{description}</p>
      </CardContent>
    </Card>
  );
}
