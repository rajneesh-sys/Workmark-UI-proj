import { lazy } from "react";
import { createBrowserRouter, Outlet } from "react-router-dom";
import { AppShell } from "../components/layout/AppShell";
import { AuthLayout } from "../components/layout/AuthLayout";
import { ProtectedRoute } from "../features/auth/ProtectedRoute";
import { PublicRoute } from "../features/auth/PublicRoute";
import { PermissionGuard } from "../features/auth/PermissionGuard";
import { UserRole } from "../types/auth";
import { ForbiddenPage, NotFoundPage, UnauthorizedPage } from "./status-pages";
import { LazyPage } from "./RouteLoadingFallback";
import { AppErrorBoundary, RootRedirect } from "./RouteViews";

const RoleDashboardPage = lazy(() =>
  import("../features/dashboard/RoleDashboardPage").then((module) => ({
    default: module.RoleDashboardPage,
  })),
);
const LeavesPage = lazy(() =>
  import("../features/leaves/pages/LeavesPage").then((module) => ({
    default: module.LeavesPage,
  })),
);
const HolidayCalendarPage = lazy(() =>
  import("../features/holidays/HolidayCalendarPage").then((module) => ({
    default: module.HolidayCalendarPage,
  })),
);
const EmployeeDirectoryPage = lazy(() =>
  import("../features/employees/EmployeeDirectoryPage").then((module) => ({
    default: module.EmployeeDirectoryPage,
  })),
);
const EmployeeDetailPage = lazy(() =>
  import("../features/employees/EmployeeDetailPage").then((module) => ({
    default: module.EmployeeDetailPage,
  })),
);
const EmployeeFormPage = lazy(() =>
  import("../features/employees/EmployeeFormPage").then((module) => ({
    default: module.EmployeeFormPage,
  })),
);
const EmployeeImportPage = lazy(() =>
  import("../features/employees/EmployeeImportPage").then((module) => ({
    default: module.EmployeeImportPage,
  })),
);
const DepartmentDirectoryPage = lazy(() =>
  import("../features/departments/DepartmentDirectoryPage").then((module) => ({
    default: module.DepartmentDirectoryPage,
  })),
);
const CompanyOnboardingPage = lazy(() =>
  import("../features/companies/CompanyOnboardingPage").then((module) => ({
    default: module.CompanyOnboardingPage,
  })),
);
const CompaniesPage = lazy(() =>
  import("../features/companies/CompaniesPage").then((module) => ({
    default: module.CompaniesPage,
  })),
);
const CompanyProfilePage = lazy(() =>
  import("../features/companies/CompanyProfilePage").then((module) => ({
    default: module.CompanyProfilePage,
  })),
);
const AttendancePage = lazy(() =>
  import("../features/attendance/pages/AttendancePage").then((module) => ({
    default: module.AttendancePage,
  })),
);
const ReportingPage = lazy(() =>
  import("../features/reporting/ReportingPage").then((module) => ({
    default: module.ReportingPage,
  })),
);
const SignInPage = lazy(() =>
  import("../features/auth/SignInPage").then((module) => ({
    default: module.SignInPage,
  })),
);
const ForgotPasswordPage = lazy(() =>
  import("../features/auth/ForgotPasswordPage").then((module) => ({
    default: module.ForgotPasswordPage,
  })),
);
const ActivateAccountPage = lazy(() =>
  import("../features/auth/AccountTokenPages").then((module) => ({
    default: module.ActivateAccountPage,
  })),
);
const ResetPasswordPage = lazy(() =>
  import("../features/auth/AccountTokenPages").then((module) => ({
    default: module.ResetPasswordPage,
  })),
);
const AccountPage = lazy(() =>
  import("../features/accounts/AccountPage").then((module) => ({
    default: module.AccountPage,
  })),
);
const CompanyAccountPage = lazy(() =>
  import("../features/accounts/CompanyAccountPage").then((module) => ({
    default: module.CompanyAccountPage,
  })),
);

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
        element: <AuthLayout />,
        children: [
          {
            path: "login",
            element: (
              <PublicRoute>
                <LazyPage>
                  <SignInPage />
                </LazyPage>
              </PublicRoute>
            ),
          },
          {
            path: "forgot-password",
            element: (
              <LazyPage>
                <ForgotPasswordPage />
              </LazyPage>
            ),
          },
          {
            path: "reset-password",
            element: (
              <LazyPage>
                <ResetPasswordPage />
              </LazyPage>
            ),
          },
          {
            path: "activate",
            element: (
              <LazyPage>
                <ActivateAccountPage />
              </LazyPage>
            ),
          },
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
            element: (
              <LazyPage>
                <RoleDashboardPage />
              </LazyPage>
            ),
          },
          {
            element: (
              <PermissionGuard roles={[UserRole.SuperAdmin]}>
                <Outlet />
              </PermissionGuard>
            ),
            children: [
              {
                path: "platform/companies",
                element: (
                  <LazyPage>
                    <CompaniesPage />
                  </LazyPage>
                ),
              },
              {
                path: "platform/companies/onboarding",
                element: (
                  <LazyPage>
                    <CompanyOnboardingPage />
                  </LazyPage>
                ),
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
                element: (
                  <LazyPage>
                    <EmployeeDirectoryPage />
                  </LazyPage>
                ),
              },
              {
                path: "team/new",
                element: (
                  <PermissionGuard roles={employeeManagerRoles}>
                    <LazyPage>
                      <EmployeeFormPage />
                    </LazyPage>
                  </PermissionGuard>
                ),
              },
              {
                path: "team/import",
                element: (
                  <PermissionGuard roles={employeeManagerRoles}>
                    <LazyPage>
                      <EmployeeImportPage />
                    </LazyPage>
                  </PermissionGuard>
                ),
              },
              {
                path: "team/:employeeId/edit",
                element: (
                  <PermissionGuard roles={employeeManagerRoles}>
                    <LazyPage>
                      <EmployeeFormPage />
                    </LazyPage>
                  </PermissionGuard>
                ),
              },
              {
                path: "team/:employeeId",
                element: (
                  <LazyPage>
                    <EmployeeDetailPage />
                  </LazyPage>
                ),
              },
              {
                path: "departments",
                element: (
                  <LazyPage>
                    <DepartmentDirectoryPage />
                  </LazyPage>
                ),
              },
              {
                path: "company/accounts",
                element: (
                  <PermissionGuard roles={[UserRole.CompanyAdmin]}>
                    <LazyPage>
                      <CompanyAccountPage />
                    </LazyPage>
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
                element: (
                  <LazyPage>
                    <CompanyProfilePage />
                  </LazyPage>
                ),
              },
              {
                path: "leave",
                element: (
                  <LazyPage>
                    <LeavesPage />
                  </LazyPage>
                ),
              },
              {
                path: "holidays",
                element: (
                  <LazyPage>
                    <HolidayCalendarPage />
                  </LazyPage>
                ),
              },
              {
                path: "attendance",
                element: (
                  <LazyPage>
                    <AttendancePage />
                  </LazyPage>
                ),
              },
              {
                path: "reporting",
                element: (
                  <LazyPage>
                    <ReportingPage />
                  </LazyPage>
                ),
              },
            ],
          },
          {
            path: "account",
            element: (
              <LazyPage>
                <AccountPage />
              </LazyPage>
            ),
          },
          { path: "forbidden", element: <ForbiddenPage /> },
          { path: "*", element: <NotFoundPage /> },
        ],
      },
    ],
  },
]);
