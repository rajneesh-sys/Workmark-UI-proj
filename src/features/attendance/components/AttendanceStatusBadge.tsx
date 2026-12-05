import { Badge } from "../../../components/ui/Badge";
import type { AttendanceStatus } from "../../../types/api";
import { getAttendanceStatusPresentation } from "../attendance-utils";

interface AttendanceStatusBadgeProps {
  status: AttendanceStatus;
}

export function AttendanceStatusBadge({ status }: AttendanceStatusBadgeProps) {
  const presentation = getAttendanceStatusPresentation(status);
  return (
    <Badge
      tone={presentation.tone}
      aria-label={`Attendance status: ${presentation.label}`}
    >
      {presentation.label}
    </Badge>
  );
}
