import type { BadgeTone } from "../../components/ui/Badge";
import type { LeaveStatus } from "../../types/api";

export type LeaveAction = "approve" | "reject" | "cancel";

export function getLeaveStatusPresentation(status: LeaveStatus): {
  label: string;
  tone: BadgeTone;
} {
  switch (status) {
    case "PENDING":
      return { label: "Pending", tone: "amber" };
    case "APPROVED":
      return { label: "Approved", tone: "green" };
    case "REJECTED":
      return { label: "Rejected", tone: "red" };
    case "CANCELLED":
      return { label: "Cancelled", tone: "neutral" };
    default:
      return { label: "Unknown status", tone: "neutral" };
  }
}

export function canReviewLeave(status: LeaveStatus): boolean {
  return status === "PENDING";
}

export function canCancelLeave(
  status: LeaveStatus,
  startDate: string,
  companyDate: string | null,
): boolean {
  if (status === "PENDING") return true;
  return (
    status === "APPROVED" && companyDate !== null && startDate > companyDate
  );
}

export function getCompanyDate(
  timeZone: string,
  now: Date = new Date(),
): string | null {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(now);
    const values = Object.fromEntries(
      parts.map((part) => [part.type, part.value]),
    );
    if (!values["year"] || !values["month"] || !values["day"]) return null;
    return `${values["year"]}-${values["month"]}-${values["day"]}`;
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

export function formatLeaveDate(date: string): string {
  const [year = 0, month = 0, day = 0] = date.split("-").map(Number);
  if (!year || !month || !day) return date;
  return new Intl.DateTimeFormat(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(new Date(year, month - 1, day));
}

export function formatLeaveDays(days: number): string {
  return new Intl.NumberFormat(undefined, {
    maximumFractionDigits: 2,
  }).format(days);
}
