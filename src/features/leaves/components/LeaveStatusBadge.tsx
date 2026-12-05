import { Badge } from "../../../components/ui/Badge";
import type { LeaveStatus } from "../../../types/api";
import { getLeaveStatusPresentation } from "../leave-utils";

export function LeaveStatusBadge({ status }: { status: LeaveStatus }) {
  const presentation = getLeaveStatusPresentation(status);
  return <Badge tone={presentation.tone}>{presentation.label}</Badge>;
}
