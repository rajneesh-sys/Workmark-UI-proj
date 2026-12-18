import type {
  AttendanceStatus,
  AttendanceView,
  KnownAttendanceStatus,
} from "../../types/api";
import { getCompanyDate } from "../dashboard/dashboard-utils";

export const attendanceStatuses = [
  "IN_PROGRESS",
  "PRESENT",
  "ABSENT",
  "HALF_DAY",
  "LATE",
  "ON_LEAVE",
] as const satisfies readonly KnownAttendanceStatus[];

const statusPresentation: Record<
  KnownAttendanceStatus,
  { label: string; tone: "green" | "red" | "amber" | "blue" }
> = {
  IN_PROGRESS: { label: "In progress", tone: "blue" },
  PRESENT: { label: "Present", tone: "green" },
  ABSENT: { label: "Absent", tone: "red" },
  HALF_DAY: { label: "Half day", tone: "amber" },
  LATE: { label: "Late", tone: "amber" },
  ON_LEAVE: { label: "On leave", tone: "blue" },
};

export function eligibleCorrectionStatuses(
  checkIn: string,
  checkOut: string | null,
): readonly KnownAttendanceStatus[] {
  const startNanos = instantNanoseconds(checkIn);
  if (startNanos === null) return [];
  if (checkOut === null) return ["IN_PROGRESS"];
  const endNanos = instantNanoseconds(checkOut);
  if (endNanos === null) return [];
  const start = floorMicroseconds(startNanos);
  const end = floorMicroseconds(endNanos);
  if (end < start) return [];
  const exceptions: KnownAttendanceStatus[] = [
    "ABSENT",
    "HALF_DAY",
    "LATE",
    "ON_LEAVE",
  ];
  return end - start > 10_800_000_000n
    ? ["PRESENT", ...exceptions]
    : exceptions;
}

function floorMicroseconds(nanoseconds: bigint): bigint {
  const microseconds = nanoseconds / 1_000n;
  return nanoseconds % 1_000n < 0n ? microseconds - 1n : microseconds;
}

function instantNanoseconds(value: string): bigint | null {
  const milliseconds = Date.parse(value);
  if (!Number.isFinite(milliseconds)) return null;
  const fraction = /\.(\d{1,9})(?=Z|[+-]\d\d:\d\d$)/i.exec(value)?.[1] ?? "";
  const nanoseconds = BigInt(fraction.padEnd(9, "0") || "0");
  // Date.parse already includes the first three fractional digits.
  return BigInt(milliseconds) * 1_000_000n + (nanoseconds % 1_000_000n);
}

export function isKnownAttendanceStatus(
  status: AttendanceStatus,
): status is KnownAttendanceStatus {
  return attendanceStatuses.some((knownStatus) => knownStatus === status);
}

export function getAttendanceStatusPresentation(status: AttendanceStatus) {
  if (!isKnownAttendanceStatus(status)) {
    return { label: `Unknown status (${status})`, tone: "neutral" as const };
  }
  return statusPresentation[status];
}

export function getAttendanceAction(
  records: readonly AttendanceView[],
  companyDate: string,
): "check-in" | "check-out" | "unavailable" {
  const openRecord = records.find((record) => record.checkOutTime === null);
  if (openRecord) {
    return isKnownAttendanceStatus(openRecord.status)
      ? "check-out"
      : "unavailable";
  }
  if (records.some((record) => record.attendanceDate === companyDate)) {
    return "unavailable";
  }
  return "check-in";
}

export function formatAttendanceDate(value: string): string {
  const date = new Date(`${value}T00:00:00.000Z`);
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(date);
}

export function formatAttendanceTimestamp(
  value: string | null,
  timeZoneId: string,
): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "medium",
    timeZone: timeZoneId,
  }).format(new Date(value));
}

export function isValidTimeZone(timeZoneId: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: timeZoneId });
    return true;
  } catch (error) {
    if (error instanceof RangeError) return false;
    throw error;
  }
}

export function formatWorkingMinutes(value: number | null): string {
  if (value === null) return "—";
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  if (hours === 0) return `${minutes}m`;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

export function formatElapsedWorkingTime(
  checkIn: string,
  checkOut: string | null,
): string {
  if (checkOut === null) return "—";
  const start = instantNanoseconds(checkIn);
  const end = instantNanoseconds(checkOut);
  if (start === null || end === null || end < start) return "Invalid duration";
  const elapsed = end - start;
  const seconds = elapsed / 1_000_000_000n;
  const minutes = Number(seconds / 60n);
  const remainder = seconds % 60n;
  const nanos = elapsed % 1_000_000_000n;
  const fraction = nanos
    ? `.${nanos.toString().padStart(9, "0").replace(/0+$/, "")}`
    : "";
  return remainder || nanos
    ? `${formatWorkingMinutes(minutes)} ${remainder}${fraction}s`
    : formatWorkingMinutes(minutes);
}

export function getPreviousCompanyDate(companyDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(companyDate);
  if (!match) throw new Error("Company date must use YYYY-MM-DD.");
  const previous = new Date(0);
  previous.setUTCFullYear(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3]),
  );
  if (
    previous.getUTCFullYear() !== Number(match[1]) ||
    previous.getUTCMonth() + 1 !== Number(match[2]) ||
    previous.getUTCDate() !== Number(match[3])
  ) {
    throw new Error("Enter a valid company date.");
  }
  previous.setUTCDate(previous.getUTCDate() - 1);
  return previous.toISOString().slice(0, 10);
}

export function getMonthDateRange(month: string): {
  from: string;
  to: string;
  year: number;
  monthNumber: number;
} {
  const match = /^(\d{4})-(\d{2})$/.exec(month);
  if (!match) throw new Error("Month must use YYYY-MM.");
  const year = Number(match[1]);
  const monthNumber = Number(match[2]);
  if (monthNumber < 1 || monthNumber > 12) {
    throw new Error("Month must be between 01 and 12.");
  }
  const lastDay = new Date(0);
  lastDay.setUTCFullYear(year, monthNumber, 0);
  const day = lastDay.getUTCDate();
  return {
    from: `${match[1]}-${match[2]}-01`,
    to: `${match[1]}-${match[2]}-${String(day).padStart(2, "0")}`,
    year,
    monthNumber,
  };
}

interface LocalDateTimeParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const localDateTimeFormatter = (timeZoneId: string) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: timeZoneId,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });

function localPartsAt(
  instant: Date,
  formatter: Intl.DateTimeFormat,
): LocalDateTimeParts {
  const parts = formatter.formatToParts(instant);
  const part = (type: string) =>
    Number(parts.find((item) => item.type === type)?.value);
  return {
    year: part("year"),
    month: part("month"),
    day: part("day"),
    hour: part("hour"),
    minute: part("minute"),
    second: part("second"),
  };
}

function wallTimeEpoch(parts: LocalDateTimeParts): number {
  const date = new Date(0);
  date.setUTCFullYear(parts.year, parts.month - 1, parts.day);
  date.setUTCHours(parts.hour, parts.minute, parts.second, 0);
  return date.getTime();
}

function sameLocalTime(
  left: LocalDateTimeParts,
  right: LocalDateTimeParts,
): boolean {
  return (
    left.year === right.year &&
    left.month === right.month &&
    left.day === right.day &&
    left.hour === right.hour &&
    left.minute === right.minute &&
    left.second === right.second
  );
}

export function companyLocalDateTimeToInstant(
  value: string,
  timeZoneId: string,
): string {
  const match =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?$/.exec(
      value,
    );
  if (!match) throw new Error("Enter a valid local date and time.");
  const requested: LocalDateTimeParts = {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
    second: Number(match[6] ?? "0"),
  };
  const fraction = Number((match[7] ?? "").padEnd(3, "0")) || 0;
  const wallEpoch = wallTimeEpoch(requested) + fraction;
  const normalized = new Date(wallEpoch);
  if (
    normalized.getUTCFullYear() !== requested.year ||
    normalized.getUTCMonth() + 1 !== requested.month ||
    normalized.getUTCDate() !== requested.day ||
    normalized.getUTCHours() !== requested.hour ||
    normalized.getUTCMinutes() !== requested.minute ||
    normalized.getUTCSeconds() !== requested.second
  ) {
    throw new Error("Enter a valid local date and time.");
  }

  const formatter = localDateTimeFormatter(timeZoneId);
  const candidates = new Set<number>();
  const probeStep = 30 * 60_000;

  for (
    let offset = -36 * 60 * 60_000;
    offset <= 36 * 60 * 60_000;
    offset += probeStep
  ) {
    const probe = new Date(wallEpoch + offset);
    const zoneParts = localPartsAt(probe, formatter);
    const zoneOffset =
      wallTimeEpoch(zoneParts) - Math.floor(probe.getTime() / 1000) * 1000;
    const candidate = wallEpoch - zoneOffset;
    if (
      sameLocalTime(localPartsAt(new Date(candidate), formatter), requested)
    ) {
      candidates.add(candidate);
    }
  }

  if (candidates.size === 0) {
    throw new Error(
      "That local time does not exist in the company timezone because of a clock change.",
    );
  }
  if (candidates.size > 1) {
    throw new Error(
      "That local time occurs twice in the company timezone. Choose another time.",
    );
  }
  const instant = candidates.values().next().value;
  if (instant === undefined) {
    throw new Error("Unable to determine the company-local time.");
  }
  return new Date(instant).toISOString();
}

export function instantToCompanyLocalDateTime(
  value: string,
  timeZoneId: string,
): string {
  const formatter = localDateTimeFormatter(timeZoneId);
  const parts = localPartsAt(new Date(value), formatter);
  const pad = (part: number) => String(part).padStart(2, "0");
  return `${String(parts.year).padStart(4, "0")}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}:${pad(parts.second)}`;
}

export { getCompanyDate };
