import type { UserRole } from "./auth";

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
}

export interface ApiErrorResponse {
  success: false;
  message: string;
  data: Record<string, string> | null;
  timestamp: string;
}

export interface PageResponse<T> {
  content: T[];
  pageNumber: number;
  pageSize: number;
  totalElements: number;
  totalPages: number;
  first: boolean;
  last: boolean;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: AuthUserView;
}

export interface AuthUserView {
  id: string;
  companyId: string | null;
  employeeId: string | null;
  email: string;
  role: UserRole;
}

export type CompanyAccountRequest =
  | {
      role: "HR";
      displayName: string;
      email: string;
    }
  | {
      role: "MANAGER";
      employeeId: string;
      email: string;
    };

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface CompanyRegistrationRequest {
  companyName: string;
  companyEmail: string;
  phone: string | null;
  address: string | null;
  adminName: string;
  adminEmail: string;
}

export interface CompanyUpdateRequest {
  companyName: string;
  email: string;
  phone: string | null;
  address: string | null;
  timeZoneId: string | null;
}

export interface CompanyOnboardingResponse {
  companyId: string;
  companyName: string;
  companyAdminId: string;
  companyAdminEmail: string;
  passwordSetupToken?: string | null;
  passwordSetupExpiresAt?: string | null;
}

export interface CompanyView {
  id: string;
  companyName: string;
  email: string;
  phone: string | null;
  address: string | null;
  timeZoneId: string;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED";
  createdAt: string;
  updatedAt: string;
}

export type PlatformCompanyStatus = "ACTIVE" | "SUSPENDED" | "ARCHIVED";
export type CompanyAdminActivationStatus =
  "ACTIVE" | "PENDING" | "EXPIRED" | "INACTIVE";

export interface PlatformCompanyAdmin {
  id: string;
  name: string | null;
  email: string;
  activationStatus: CompanyAdminActivationStatus;
}

export interface PlatformCompany {
  id: string;
  companyName: string;
  email: string;
  phone: string | null;
  address: string | null;
  timeZoneId: string;
  status: PlatformCompanyStatus;
  createdAt: string;
  updatedAt: string;
  companyAdmin: PlatformCompanyAdmin | null;
  employeeCount: number;
}

export interface PlatformCompanySummary {
  totalCompanies: number;
  activeCompanies: number;
  suspendedCompanies: number;
  archivedCompanies: number;
  pendingAdminActivationCompanies: number;
}

export interface CompanyHistoryEntry {
  id: string;
  companyId: string;
  previousStatus: PlatformCompanyStatus;
  newStatus: PlatformCompanyStatus;
  actorId: string;
  changedAt: string;
  reason: string | null;
}

export interface HolidayCalendarView {
  id: string;
  companyId: string;
  calendarName: string;
  year: number;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  effectiveFrom: string;
  effectiveTo: string | null;
  createdBy: string;
  updatedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface HolidayView {
  id: string;
  calendarId: string;
  holidayDate: string;
  holidayName: string;
  holidayType: "MANDATORY" | "OPTIONAL";
  description: string | null;
  createdAt: string;
}

export interface LifecycleReasonRequest {
  reason: string;
}

export interface EmployeeRequest {
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  departmentId: string | null;
  managerId: string | null;
  designation: string | null;
  joiningDate: string;
}

export interface EmployeeView {
  id: string;
  companyId: string;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string | null;
  departmentId: string | null;
  managerId: string | null;
  designation: string | null;
  joiningDate: string;
  status: "ACTIVE" | "INACTIVE";
}

export type EmployeeImportStatus =
  "PENDING_CONFIRMATION" | "COMPLETED" | "REJECTED" | "FAILED" | "EXPIRED";
export type EmployeeImportMode = "ALL_OR_NOTHING" | "VALID_ROWS_ONLY";
export type EmployeeImportFileFormat = "CSV" | "XLSX" | "XLS";
export type EmployeeImportRowStatus =
  "VALID" | "INVALID" | "DUPLICATE" | "CREATED" | "SKIPPED";

export interface EmployeeImportRowError {
  field: string | null;
  code: string;
  message: string;
}

export interface EmployeeImportRow {
  rowNumber: number;
  status: EmployeeImportRowStatus;
  values: Record<string, string>;
  errors: EmployeeImportRowError[];
  warnings: EmployeeImportRowError[];
  employeeId: string | null;
}

export interface EmployeeImportSummary {
  totalRows: number;
  validRows: number;
  invalidRows: number;
  duplicateRows: number;
  createdRows: number | null;
  skippedRows: number | null;
  accountsProvisioned: number | null;
}

export interface EmployeeImportView {
  id: string;
  fileName: string;
  fileFormat: EmployeeImportFileFormat;
  status: EmployeeImportStatus;
  mode: EmployeeImportMode | null;
  provisionAccounts: boolean;
  actorId: string;
  actorEmail: string | null;
  createdAt: string;
  expiresAt: string;
  completedAt: string | null;
  failureReason: string | null;
  summary: EmployeeImportSummary;
  ignoredColumns: string[];
  rows?: EmployeeImportRow[] | null;
}

export interface EmployeeImportConfirmRequest {
  mode: EmployeeImportMode;
  provisionAccounts: boolean;
}

export interface EmployeeImportTemplateColumn {
  field: string;
  header: string;
  required: boolean;
  description: string;
  example: string;
}

export interface EmployeeImportLimits {
  maxFileBytes: number;
  maxRows: number;
  acceptedExtensions: string[];
  columns: EmployeeImportTemplateColumn[];
}

export interface DepartmentRequest {
  departmentName: string;
  description: string | null;
}

export interface DepartmentView {
  id: string;
  companyId: string;
  departmentName: string;
  description: string | null;
  status: "ACTIVE" | "INACTIVE";
}

export interface LeaveView {
  id: string;
  companyId: string;
  employeeId: string;
  leaveType: "CASUAL" | "SICK" | "EARNED" | "UNPAID";
  startDate: string;
  endDate: string;
  numberOfDays: number;
  reason: string;
  status: LeaveStatus;
  approvedBy: string | null;
  createdAt: string;
}

export type LeaveStatus =
  "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED" | (string & {});

export interface LeaveBalanceView {
  employeeId: string;
  leaveType: "CASUAL" | "SICK" | "EARNED" | "UNPAID";
  balanceDays: number;
  annualAllocationDays: number;
  carryForwardLimitDays: number;
  carryForwardExpiryMonths: number;
  allowNegativeBalance: boolean;
}

export interface LeaveStatusHistoryView {
  id: string;
  leaveRequestId: string;
  previousStatus: LeaveStatus | null;
  newStatus: LeaveStatus;
  actorId: string;
  action: "SUBMITTED" | "APPROVED" | "REJECTED" | "CANCELLED";
  comment: string;
  actionAt: string;
}

export interface LeavePolicyRequest {
  annualAllocationDays: number;
  carryForwardLimitDays: number;
  carryForwardExpiryMonths: number;
  allowNegativeBalance: boolean;
  active: boolean;
}

export interface LeavePolicyView extends LeavePolicyRequest {
  id: string;
  companyId: string;
  leaveType: LeaveView["leaveType"];
}

export type LeaveTransactionType =
  | "ALLOCATION"
  | "ACCRUAL"
  | "CONSUMPTION"
  | "RESTORATION"
  | "MANUAL_ADJUSTMENT"
  | "CARRY_FORWARD"
  | "EXPIRY";

export interface LeaveBalanceTransactionRequest {
  employeeId: string;
  leaveType: Exclude<LeaveView["leaveType"], "UNPAID">;
  transactionType: Exclude<LeaveTransactionType, "CONSUMPTION" | "RESTORATION">;
  deltaDays: number;
  reason: string;
}

export interface LeaveBalanceEntryView {
  id: string;
  employeeId: string;
  leaveType: LeaveView["leaveType"];
  transactionType: LeaveTransactionType;
  deltaDays: number;
  leaveRequestId: string | null;
  actorId: string;
  reason: string;
  effectiveAt: string;
  expiresAt: string | null;
}

export interface AttendanceView {
  id: string;
  companyId: string;
  employeeId: string;
  attendanceDate: string;
  checkInTime: string;
  checkOutTime: string | null;
  totalWorkingMinutes: number | null;
  status: AttendanceStatus;
}

export type KnownAttendanceStatus =
  "IN_PROGRESS" | "PRESENT" | "ABSENT" | "HALF_DAY" | "LATE" | "ON_LEAVE";

export type AttendanceStatus = KnownAttendanceStatus | (string & {});

export interface AttendanceSummary {
  employeeId: string;
  year: number;
  month: number;
  inProgressDays: number;
  presentDays: number;
  absentDays: number;
  halfDays: number;
  lateDays: number;
  onLeaveDays: number;
  totalWorkingMinutes: number;
}

export interface AttendanceCorrectionRequest {
  attendanceDate: string;
  checkInTime: string;
  checkOutTime: string | null;
  status: KnownAttendanceStatus;
  reason: string;
}

export interface AttendanceCorrectionView {
  id: string;
  attendanceId: string;
  employeeId: string;
  correctedBy: string;
  reason: string;
  correctedAt: string;
  originalAttendanceDate: string;
  originalCheckInTime: string;
  originalCheckOutTime: string | null;
  originalWorkingMinutes: number | null;
  originalStatus: AttendanceStatus;
  correctedAttendanceDate: string;
  correctedCheckInTime: string;
  correctedCheckOutTime: string | null;
  correctedWorkingMinutes: number | null;
  correctedStatus: AttendanceStatus;
}

export type ApiData<T> = ApiResponse<T>;

export type ReportingScope = "COMPANY" | "DIRECT_REPORTS" | "SELF";

export interface ReportingMetadata {
  generatedAt: string;
  timeZoneId: string;
  scope: ReportingScope;
  attribution: "CURRENT";
  from: string | null;
  to: string | null;
}

export type ReportingPage<T> = PageResponse<T>;

export interface WorkforceDepartmentReport {
  departmentId: string | null;
  departmentName: string | null;
  count: number;
}

export interface WorkforceReport {
  metadata: ReportingMetadata;
  total: number;
  active: number;
  inactive: number;
  departments: ReportingPage<WorkforceDepartmentReport>;
}

export interface JoiningTrendReport {
  month: string;
  count: number;
}

export interface AttendanceReportRow {
  id: string;
  employeeId: string;
  employeeCode: string;
  attendanceDate: string;
  checkInTime: string;
  checkOutTime: string | null;
  totalWorkingMinutes: number | null;
  status: AttendanceStatus;
  employmentStatus: "ACTIVE" | "INACTIVE";
}

export interface AttendanceReportGroup {
  key: string | null;
  departmentName: string | null;
  recordCount: number;
  inProgress: number;
  present: number;
  absent: number;
  halfDay: number;
  late: number;
  onLeave: number;
  completedMinutes: number;
  incompleteCount: number;
  missingCheckoutCount: number;
}

export interface LeaveReportRow {
  id: string;
  employeeId: string;
  employeeCode: string;
  leaveType: LeaveView["leaveType"];
  startDate: string;
  endDate: string;
  numberOfDays: number;
  status: LeaveStatus;
  employmentStatus: "ACTIVE" | "INACTIVE";
}

export interface LeaveReportGroup {
  key: string | null;
  departmentName: string | null;
  requestCount: number;
}

export interface UpcomingLeaveReport {
  metadata: ReportingMetadata;
  requestCount: number;
  employeeCount: number;
  page: ReportingPage<LeaveReportRow>;
}

export interface PendingLeaveReportRow extends Omit<LeaveReportRow, "status"> {
  submittedAt: string | null;
  ageMinutes: number | null;
  activeEmployee: boolean;
}

export interface PendingLeaveReport {
  metadata: ReportingMetadata;
  pendingRequestCount: number;
  activeEmployeeRequestCount: number;
  unknownSubmissionCount: number;
  page: ReportingPage<PendingLeaveReportRow>;
}
