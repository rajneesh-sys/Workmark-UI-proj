import { z } from "zod";
import { ApiError } from "../../services/api/ApiError";
import type { HolidayCalendarView, HolidayView } from "../../types/api";

const uuidSchema = z.uuid();
const dateSchema = z.iso.date();
const instantSchema = z.iso.datetime();

export const holidayCalendarSchema: z.ZodType<HolidayCalendarView> = z.object({
  id: uuidSchema,
  companyId: uuidSchema,
  calendarName: z.string().min(1).max(200),
  year: z.number().int().min(1900).max(2099),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  effectiveFrom: dateSchema,
  effectiveTo: dateSchema.nullable(),
  createdBy: uuidSchema,
  updatedBy: uuidSchema,
  createdAt: instantSchema,
  updatedAt: instantSchema,
});

export const holidaySchema: z.ZodType<HolidayView> = z.object({
  id: uuidSchema,
  calendarId: uuidSchema,
  holidayDate: dateSchema,
  holidayName: z.string().min(1).max(200),
  holidayType: z.enum(["MANDATORY", "OPTIONAL"]),
  description: z.string().max(500).nullable(),
  createdAt: instantSchema,
});

export const createCalendarSchema = z.object({
  calendarName: z.string().trim().min(1).max(200),
  year: z.number().int().min(1900).max(2099),
  effectiveFrom: dateSchema,
  effectiveTo: dateSchema.nullable(),
});

export const createHolidaySchema = z.object({
  holidayDate: dateSchema,
  holidayName: z.string().trim().min(1).max(200),
  holidayType: z.enum(["MANDATORY", "OPTIONAL"]),
  description: z.string().trim().max(500).nullable(),
});

export function readHolidayResponse<T>(
  response: unknown,
  schema: z.ZodType<T>,
): T {
  const parsed = schema.safeParse(response);
  if (!parsed.success) {
    throw new ApiError({
      status: null,
      message:
        "WorkMark returned an unexpected holiday calendar response. Refresh and try again.",
      fieldErrors: {},
      kind: "unknown",
    });
  }
  return parsed.data;
}
