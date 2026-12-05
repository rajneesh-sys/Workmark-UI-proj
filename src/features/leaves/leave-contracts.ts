import { z } from "zod";
import { ApiError } from "../../services/api/ApiError";
import type {
  LeaveBalanceEntryView,
  LeaveBalanceView,
  LeavePolicyView,
  LeaveStatusHistoryView,
  LeaveView,
  PageResponse,
} from "../../types/api";

export const leaveTypes = ["CASUAL", "SICK", "EARNED", "UNPAID"] as const;

const uuidSchema = z.uuid();
const leaveTypeSchema = z.enum(leaveTypes);
const leaveStatusSchema = z.string().min(1);
const dateSchema = z.iso.date();
const instantSchema = z.iso.datetime();

export const leaveViewSchema: z.ZodType<LeaveView> = z.object({
  id: uuidSchema,
  companyId: uuidSchema,
  employeeId: uuidSchema,
  leaveType: leaveTypeSchema,
  startDate: dateSchema,
  endDate: dateSchema,
  numberOfDays: z.number(),
  reason: z.string(),
  status: leaveStatusSchema,
  approvedBy: uuidSchema.nullable(),
  createdAt: instantSchema,
});

export const leaveBalanceSchema: z.ZodType<LeaveBalanceView> = z.object({
  employeeId: uuidSchema,
  leaveType: leaveTypeSchema,
  balanceDays: z.number(),
  annualAllocationDays: z.number(),
  carryForwardLimitDays: z.number(),
  carryForwardExpiryMonths: z.number().int(),
  allowNegativeBalance: z.boolean(),
});

export const leaveHistorySchema: z.ZodType<LeaveStatusHistoryView> = z.object({
  id: uuidSchema,
  leaveRequestId: uuidSchema,
  previousStatus: leaveStatusSchema.nullable(),
  newStatus: leaveStatusSchema,
  actorId: uuidSchema,
  action: z.enum(["SUBMITTED", "APPROVED", "REJECTED", "CANCELLED"]),
  comment: z.string(),
  actionAt: instantSchema,
});

export const leavePolicySchema: z.ZodType<LeavePolicyView> = z.object({
  id: uuidSchema,
  companyId: uuidSchema,
  leaveType: leaveTypeSchema,
  annualAllocationDays: z.number(),
  carryForwardLimitDays: z.number(),
  carryForwardExpiryMonths: z.number().int(),
  allowNegativeBalance: z.boolean(),
  active: z.boolean(),
});

export const leaveBalanceEntrySchema: z.ZodType<LeaveBalanceEntryView> =
  z.object({
    id: uuidSchema,
    employeeId: uuidSchema,
    leaveType: leaveTypeSchema,
    transactionType: z.enum([
      "ALLOCATION",
      "ACCRUAL",
      "CONSUMPTION",
      "RESTORATION",
      "MANUAL_ADJUSTMENT",
      "CARRY_FORWARD",
      "EXPIRY",
    ]),
    deltaDays: z.number(),
    leaveRequestId: uuidSchema.nullable(),
    actorId: uuidSchema,
    reason: z.string(),
    effectiveAt: instantSchema,
    expiresAt: instantSchema.nullable(),
  });

export function pageResponseSchema<TSchema extends z.ZodType>(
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

export function readLeaveResponse<T>(
  response: unknown,
  dataSchema: z.ZodType<T>,
): T {
  const envelope = apiResponseSchema.safeParse(response);
  if (!envelope.success) {
    throw new ApiError({
      status: null,
      message:
        "WorkMark returned an unexpected leave response. Please refresh and try again.",
      fieldErrors: {},
      kind: "unknown",
    });
  }
  const data = dataSchema.safeParse(envelope.data.data);
  if (!data.success) {
    throw new ApiError({
      status: null,
      message:
        "WorkMark returned an unexpected leave response. Please refresh and try again.",
      fieldErrors: {},
      kind: "unknown",
    });
  }
  return data.data;
}
