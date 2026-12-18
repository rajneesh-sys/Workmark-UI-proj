import { z } from "zod";
import { ApiError } from "../../services/api/ApiError";
import type {
  AttendanceCorrectionView,
  AttendanceSummary,
  AttendanceView,
  PageResponse,
} from "../../types/api";

const uuidSchema = z.uuid();
const dateSchema = z.iso.date();
const instantSchema = z.iso.datetime({ offset: true });

export const attendanceViewSchema: z.ZodType<AttendanceView> = z.object({
  id: uuidSchema,
  companyId: uuidSchema,
  employeeId: uuidSchema,
  attendanceDate: dateSchema,
  checkInTime: instantSchema,
  checkOutTime: instantSchema.nullable(),
  totalWorkingMinutes: z.number().int().nonnegative().nullable(),
  status: z.string().min(1),
});

export const attendanceSummarySchema: z.ZodType<AttendanceSummary> = z.object({
  employeeId: uuidSchema,
  year: z.number().int(),
  month: z.number().int().min(1).max(12),
  inProgressDays: z.number().int().nonnegative(),
  presentDays: z.number().int().nonnegative(),
  absentDays: z.number().int().nonnegative(),
  halfDays: z.number().int().nonnegative(),
  lateDays: z.number().int().nonnegative(),
  onLeaveDays: z.number().int().nonnegative(),
  totalWorkingMinutes: z.number().int().nonnegative(),
});

export const attendanceCorrectionViewSchema: z.ZodType<AttendanceCorrectionView> =
  z.object({
    id: uuidSchema,
    attendanceId: uuidSchema,
    employeeId: uuidSchema,
    correctedBy: uuidSchema,
    reason: z.string(),
    correctedAt: instantSchema,
    originalAttendanceDate: dateSchema,
    originalCheckInTime: instantSchema,
    originalCheckOutTime: instantSchema.nullable(),
    originalWorkingMinutes: z.number().int().nonnegative().nullable(),
    originalStatus: z.string().min(1),
    correctedAttendanceDate: dateSchema,
    correctedCheckInTime: instantSchema,
    correctedCheckOutTime: instantSchema.nullable(),
    correctedWorkingMinutes: z.number().int().nonnegative().nullable(),
    correctedStatus: z.string().min(1),
  });

export function attendancePageResponseSchema<TSchema extends z.ZodType>(
  itemSchema: TSchema,
): z.ZodType<PageResponse<z.infer<TSchema>>> {
  return z.object({
    content: z.array(itemSchema),
    pageNumber: z.number().int().nonnegative(),
    pageSize: z.number().int().positive(),
    totalElements: z.number().int().nonnegative(),
    totalPages: z.number().int().nonnegative(),
    first: z.boolean(),
    last: z.boolean(),
  });
}

const apiResponseSchema = z.object({
  success: z.literal(true),
  message: z.string(),
  data: z.unknown(),
  timestamp: instantSchema,
});

export function readAttendanceResponse<T>(
  response: unknown,
  dataSchema: z.ZodType<T>,
): T {
  const envelope = apiResponseSchema.safeParse(response);
  if (!envelope.success) {
    throw new ApiError({
      status: null,
      message:
        "WorkMark returned an unexpected attendance response. Please refresh and try again.",
      fieldErrors: {},
      kind: "unknown",
    });
  }
  const data = dataSchema.safeParse(envelope.data.data);
  if (!data.success) {
    throw new ApiError({
      status: null,
      message:
        "WorkMark returned an unexpected attendance response. Please refresh and try again.",
      fieldErrors: {},
      kind: "unknown",
    });
  }
  return data.data;
}
