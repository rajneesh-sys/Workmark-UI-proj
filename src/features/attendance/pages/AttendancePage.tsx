import { Navigate } from "react-router-dom";
import { UserRole } from "../../../types/auth";
import { useAuth } from "../../auth/AuthProvider";
import { EmployeeAttendancePage } from "./EmployeeAttendancePage";
import { StaffAttendancePage } from "./StaffAttendancePage";

export function AttendancePage() {
  const { user } = useAuth();

  switch (user?.role) {
    case UserRole.Employee:
      return <EmployeeAttendancePage />;
    case UserRole.CompanyAdmin:
    case UserRole.HR:
    case UserRole.Manager:
      return <StaffAttendancePage />;
    default:
      return <Navigate to="/forbidden" replace />;
  }
}
