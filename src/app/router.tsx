import { createBrowserRouter, Outlet } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell";
import { AuthLayout } from "../components/layout/AuthLayout";
import { ProtectedRoute } from "../features/auth/ProtectedRoute";
import { PublicRoute } from "../features/auth/PublicRoute";
import { PermissionGuard } from "../features/auth/PermissionGuard";
import { UserRole } from "../types/auth";
import { ForbiddenPage, NotFoundPage, UnauthorizedPage } from "./status-pages";
import { PlaceholderPage } from "./PlaceholderPage";
import { RoleDashboardPage } from "../features/dashboard/RoleDashboardPage";
import { EmployeeDirectoryPage } from "../features/employees/EmployeeDirectoryPage";
import { EmployeeDetailPage } from "../features/employees/EmployeeDetailPage";
import { EmployeeFormPage } from "../features/employees/EmployeeFormPage";
import { DepartmentDirectoryPage } from "../features/departments/DepartmentDirectoryPage";
import { CompanyOnboardingPage } from "../features/companies/CompanyOnboardingPage";
import { CompanyProfilePage } from "../features/companies/CompanyProfilePage";
import { SignInPage } from "../features/auth/SignInPage";
import { ForgotPasswordPage } from "../features/auth/ForgotPasswordPage";
import {
  ActivateAccountPage,
  ResetPasswordPage,
} from "../features/auth/AccountTokenPages";
import { AppErrorBoundary, RootRedirect } from "./RouteViews";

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
                element: (
                  <PlaceholderPage
                    eyebrow="Time away"
                    title="Leave"
                    description="Leave actions and records will use the audited backend contract."
                  />
                ),
              },
              {
                path: "attendance",
                element: (
                  <PlaceholderPage
                    eyebrow="Time and attendance"
                    title="Attendance"
                    description="Attendance records use backend timestamps and company timezone rules."
                  />
                ),
              },
            ],
          },
          {
            path: "account",
            element: (
              <PlaceholderPage
                eyebrow="Account"
                title="Account settings"
                description="Account settings are a placeholder in this foundation phase."
              />
            ),
          },
          { path: "forbidden", element: <ForbiddenPage /> },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
