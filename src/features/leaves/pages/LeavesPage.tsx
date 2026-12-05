import { Navigate } from "react-router-dom";
import { UserRole } from "../../../types/auth";
import { useAuth } from "../../auth/AuthProvider";
import { EmployeeLeavePage } from "./EmployeeLeavePage";
import { StaffLeavePage } from "./StaffLeavePage";

export function LeavesPage() {
  const { user } = useAuth();

  switch (user?.role) {
    case UserRole.Employee:
      return <EmployeeLeavePage />;
    case UserRole.CompanyAdmin:
    case UserRole.HR:
    case UserRole.Manager:
      return <StaffLeavePage />;
    default:
      return <Navigate to="/forbidden" replace />;
  }
}
