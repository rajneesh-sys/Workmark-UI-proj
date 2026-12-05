import { createBrowserRouter, Outlet } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell";
import { AuthLayout } from "../components/layout/AuthLayout";
import { ProtectedRoute } from "../features/auth/ProtectedRoute";
import { PublicRoute } from "../features/auth/PublicRoute";
import { PermissionGuard } from "../features/auth/PermissionGuard";
import { UserRole } from "../types/auth";
import { ForbiddenPage, NotFoundPage, UnauthorizedPage } from "./status-pages";
import { RoleDashboardPage } from "../features/dashboard/RoleDashboardPage";
import { LeavesPage } from "../features/leaves/pages/LeavesPage";
import { EmployeeDirectoryPage } from "../features/employees/EmployeeDirectoryPage";
import { EmployeeDetailPage } from "../features/employees/EmployeeDetailPage";
import { EmployeeFormPage } from "../features/employees/EmployeeFormPage";
import { DepartmentDirectoryPage } from "../features/departments/DepartmentDirectoryPage";
import { CompanyOnboardingPage } from "../features/companies/CompanyOnboardingPage";
import { CompanyProfilePage } from "../features/companies/CompanyProfilePage";
import { AttendancePage } from "../features/attendance/pages/AttendancePage";
import { SignInPage } from "../features/auth/SignInPage";
import { ForgotPasswordPage } from "../features/auth/ForgotPasswordPage";
import {
  ActivateAccountPage,
  ResetPasswordPage,
} from "../features/auth/AccountTokenPages";
import { AppErrorBoundary, RootRedirect } from "./RouteViews";
import { AccountPage } from "../features/accounts/AccountPage";
import { CompanyAccountPage } from "../features/accounts/CompanyAccountPage";

const companyRoles = [
  UserRole.CompanyAdmin,
  UserRole.HR,
  UserRole.Manager,
] as const;
const tenantRoles = [
  UserRole.CompanyAdmin,
  UserRole.HR,
  UserRole.Manager,
  UserRole.Employee,
] as const;
const employeeManagerRoles = [UserRole.CompanyAdmin, UserRole.HR] as const;

export const router = createBrowserRouter([
  {
    path: "/",
    errorElement: <AppErrorBoundary />,
    children: [
      { index: true, element: <RootRedirect /> },
      {
        element: (
          <PublicRoute>
            <AuthLayout />
          </PublicRoute>
        ),
        children: [
          { path: "login", element: <SignInPage /> },
          { path: "forgot-password", element: <ForgotPasswordPage /> },
          { path: "activate", element: <ActivateAccountPage /> },
          { path: "reset-password", element: <ResetPasswordPage /> },
        ],
      },
      { path: "unauthorized", element: <UnauthorizedPage /> },
      {
        element: (
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        ),
        children: [
          {
            path: "workspace",
            element: <RoleDashboardPage />,
          },
          {
            element: (
              <PermissionGuard roles={[UserRole.SuperAdmin]}>
                <Outlet />
              </PermissionGuard>
            ),
            children: [
              {
                path: "platform/companies/onboarding",
                element: <CompanyOnboardingPage />,
              },
            ],
          },
          {
            element: (
              <PermissionGuard roles={companyRoles}>
                <Outlet />
              </PermissionGuard>
            ),
            children: [
              {
                path: "team",
                element: <EmployeeDirectoryPage />,
              },
              {
                path: "team/new",
                element: (
                  <PermissionGuard roles={employeeManagerRoles}>
                    <EmployeeFormPage />
                  </PermissionGuard>
                ),
              },
              {
                path: "team/:employeeId/edit",
                element: (
                  <PermissionGuard roles={employeeManagerRoles}>
                    <EmployeeFormPage />
                  </PermissionGuard>
                ),
              },
              {
                path: "team/:employeeId",
                element: <EmployeeDetailPage />,
              },
              {
                path: "departments",
                element: <DepartmentDirectoryPage />,
              },
              {
                path: "company/accounts",
                element: (
                  <PermissionGuard roles={[UserRole.CompanyAdmin]}>
                    <CompanyAccountPage />
                  </PermissionGuard>
                ),
              },
            ],
          },
          {
            element: (
              <PermissionGuard roles={tenantRoles}>
                <Outlet />
              </PermissionGuard>
            ),
            children: [
              {
                path: "company/profile",
                element: <CompanyProfilePage />,
              },
              {
                path: "leave",
                element: <LeavesPage />,
              },
              {
                path: "attendance",
                element: <AttendancePage />,
              },
            ],
          },
          {
            path: "account",
            element: <AccountPage />,
          },
          { path: "forbidden", element: <ForbiddenPage /> },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
