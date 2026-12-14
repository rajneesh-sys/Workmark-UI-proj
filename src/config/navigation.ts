import {
  Building2,
  CalendarDays,
  Clock3,
  BarChart3,
  LayoutDashboard,
  Settings2,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import { UserRole, type UserRole as Role } from "../types/auth";

export interface NavigationItem {
  label: string;
  href: string;
  icon: LucideIcon;
  roles: readonly Role[];
}

const allRoles = [
  UserRole.SuperAdmin,
  UserRole.CompanyAdmin,
  UserRole.HR,
  UserRole.Manager,
  UserRole.Employee,
] as const;
const companyRoles = [
  UserRole.CompanyAdmin,
  UserRole.HR,
  UserRole.Manager,
  UserRole.Employee,
] as const;
const operationalRoles = [
  UserRole.CompanyAdmin,
  UserRole.HR,
  UserRole.Manager,
] as const;
export const navigationItems: readonly NavigationItem[] = [
  {
    label: "Workspace",
    href: "/workspace",
    icon: LayoutDashboard,
    roles: allRoles,
  },
  {
    label: "Companies",
    href: "/platform/companies",
    icon: Building2,
    roles: [UserRole.SuperAdmin],
  },
  {
    label: "Company onboarding",
    href: "/platform/companies/onboarding",
    icon: Building2,
    roles: [UserRole.SuperAdmin],
  },
  {
    label: "People",
    href: "/team",
    icon: UsersRound,
    roles: operationalRoles,
  },
  {
    label: "Departments",
    href: "/departments",
    icon: Building2,
    roles: operationalRoles,
  },
  {
    label: "User accounts",
    href: "/company/accounts",
    icon: UsersRound,
    roles: [UserRole.CompanyAdmin],
  },
  {
    label: "Leave",
    href: "/leave",
    icon: CalendarDays,
    roles: companyRoles,
  },
  {
    label: "Holidays",
    href: "/holidays",
    icon: CalendarDays,
    roles: companyRoles,
  },
  {
    label: "Attendance",
    href: "/attendance",
    icon: Clock3,
    roles: companyRoles,
  },
  {
    label: "Reports",
    href: "/reporting",
    icon: BarChart3,
    roles: companyRoles,
  },
  {
    label: "Company profile",
    href: "/company/profile",
    icon: Building2,
    roles: companyRoles,
  },
  {
    label: "Account settings",
    href: "/account",
    icon: Settings2,
    roles: allRoles,
  },
];

export const roleLabels: Record<Role, string> = {
  [UserRole.SuperAdmin]: "Super Admin",
  [UserRole.CompanyAdmin]: "Company Admin",
  [UserRole.HR]: "HR",
  [UserRole.Manager]: "Manager",
  [UserRole.Employee]: "Employee",
};

export function getNavigationForRole(role: Role | null | undefined) {
  if (!role) return [];
  return navigationItems.filter((item) => item.roles.includes(role));
}
