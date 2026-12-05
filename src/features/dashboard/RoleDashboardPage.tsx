import { lazy, Suspense } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { UserRole } from "../../types/auth";
import { RouteLoadingFallback } from "../../app/RouteLoadingFallback";

const EmployeeDashboard = lazy(() =>
  import("./EmployeeDashboard").then((module) => ({
    default: module.EmployeeDashboard,
  })),
);
const ManagerDashboard = lazy(() =>
  import("./ManagerDashboard").then((module) => ({
    default: module.ManagerDashboard,
  })),
);
const OperationsDashboard = lazy(() =>
  import("./OperationsDashboard").then((module) => ({
    default: module.OperationsDashboard,
  })),
);
const SuperAdminDashboard = lazy(() =>
  import("./SuperAdminDashboard").then((module) => ({
    default: module.SuperAdminDashboard,
  })),
);

export function RoleDashboardPage() {
  const { user } = useAuth();

  switch (user?.role) {
    case UserRole.SuperAdmin:
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <SuperAdminDashboard />
        </Suspense>
      );
    case UserRole.CompanyAdmin:
    case UserRole.HR:
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <OperationsDashboard role={user.role} />
        </Suspense>
      );
    case UserRole.Manager:
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <ManagerDashboard />
        </Suspense>
      );
    case UserRole.Employee:
      return (
        <Suspense fallback={<RouteLoadingFallback />}>
          <EmployeeDashboard />
        </Suspense>
      );
    default:
      return <Navigate to="/forbidden" replace />;
  }
}
