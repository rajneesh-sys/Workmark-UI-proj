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
  status: "ACTIVE" | "INACTIVE";
  createdAt: string;
  updatedAt: string;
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
  status: "PENDING" | "APPROVED" | "REJECTED" | "CANCELLED";
  approvedBy: string | null;
  createdAt: string;
}

export interface LeaveBalanceView {
  employeeId: string;
  leaveType: "CASUAL" | "SICK" | "EARNED" | "UNPAID";
  balanceDays: number;
  annualAllocationDays: number;
  carryForwardLimitDays: number;
  carryForwardExpiryMonths: number;
  allowNegativeBalance: boolean;
}

export interface AttendanceView {
  id: string;
  companyId: string;
  employeeId: string;
  attendanceDate: string;
  checkInTime: string | null;
  checkOutTime: string | null;
  totalWorkingMinutes: number | null;
  status: "PRESENT" | "ABSENT" | "HALF_DAY" | "LATE" | "ON_LEAVE";
}

export interface AttendanceSummary {
  employeeId: string;
  year: number;
  month: number;
  presentDays: number;
  absentDays: number;
  halfDays: number;
  lateDays: number;
  onLeaveDays: number;
  totalWorkingMinutes: number;
}

export type ApiData<T> = ApiResponse<T>;
