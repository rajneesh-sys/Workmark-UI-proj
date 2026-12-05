import { Navigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { UserRole } from "../../types/auth";
import { EmployeeDashboard } from "./EmployeeDashboard";
import { ManagerDashboard } from "./ManagerDashboard";
import { OperationsDashboard } from "./OperationsDashboard";
import { SuperAdminDashboard } from "./SuperAdminDashboard";

export function RoleDashboardPage() {
  const { user } = useAuth();

  switch (user?.role) {
    case UserRole.SuperAdmin:
      return <SuperAdminDashboard />;
    case UserRole.CompanyAdmin:
    case UserRole.HR:
      return <OperationsDashboard role={user.role} />;
    case UserRole.Manager:
      return <ManagerDashboard />;
    case UserRole.Employee:
      return <EmployeeDashboard />;
    default:
      return <Navigate to="/forbidden" replace />;
  }
}
