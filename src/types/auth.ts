export const UserRole = {
  SuperAdmin: "SUPER_ADMIN",
  CompanyAdmin: "COMPANY_ADMIN",
  HR: "HR",
  Manager: "MANAGER",
  Employee: "EMPLOYEE",
} as const;

export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export interface AuthUser {
  id: string;
  companyId: string | null;
  employeeId: string | null;
  email: string;
  role: UserRole;
}

export interface AuthSession {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  user: AuthUser;
}
