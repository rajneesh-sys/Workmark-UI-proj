import { UserRole, type UserRole as Role } from "../../types/auth";

export type AppArea =
  | "workspace"
  | "platformOnboarding"
  | "companyProfile"
  | "employees"
  | "departments"
  | "leave"
  | "attendance"
  | "reporting"
  | "account";

const areaRoles: Record<AppArea, readonly Role[]> = {
  workspace: [
    UserRole.SuperAdmin,
    UserRole.CompanyAdmin,
    UserRole.HR,
    UserRole.Manager,
    UserRole.Employee,
  ],
  platformOnboarding: [UserRole.SuperAdmin],
  companyProfile: [
    UserRole.CompanyAdmin,
    UserRole.HR,
    UserRole.Manager,
    UserRole.Employee,
  ],
  employees: [UserRole.CompanyAdmin, UserRole.HR, UserRole.Manager],
  departments: [UserRole.CompanyAdmin, UserRole.HR, UserRole.Manager],
  leave: [
    UserRole.CompanyAdmin,
    UserRole.HR,
    UserRole.Manager,
    UserRole.Employee,
  ],
  attendance: [
    UserRole.CompanyAdmin,
    UserRole.HR,
    UserRole.Manager,
    UserRole.Employee,
  ],
  reporting: [
    UserRole.CompanyAdmin,
    UserRole.HR,
    UserRole.Manager,
    UserRole.Employee,
  ],
  account: [
    UserRole.SuperAdmin,
    UserRole.CompanyAdmin,
    UserRole.HR,
    UserRole.Manager,
    UserRole.Employee,
  ],
};

export function hasAnyRole(
  userRole: Role | null | undefined,
  allowedRoles: readonly Role[],
): boolean {
  return userRole !== null && userRole !== undefined
    ? allowedRoles.includes(userRole)
    : false;
}

export function canAccessArea(
  userRole: Role | null | undefined,
  area: AppArea,
): boolean {
  return hasAnyRole(userRole, areaRoles[area]);
}

export function canEditCompanyProfile(
  userRole: Role | null | undefined,
): boolean {
  return userRole === UserRole.CompanyAdmin;
}

export function getRoleLandingPath(_role: Role): string {
  const landingPaths: Record<Role, string> = {
    [UserRole.SuperAdmin]: "/workspace",
    [UserRole.CompanyAdmin]: "/workspace",
    [UserRole.HR]: "/workspace",
    [UserRole.Manager]: "/workspace",
    [UserRole.Employee]: "/workspace",
  };
  return landingPaths[_role];
}
