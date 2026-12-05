import { Navigate } from "react-router-dom";
import type { ReactNode } from "react";
import type { UserRole } from "../../types/auth";
import { useAuth } from "./AuthProvider";
import { hasAnyRole } from "./permissions";

interface PermissionGuardProps {
  roles: readonly UserRole[];
  children: ReactNode;
}

export function PermissionGuard({ roles, children }: PermissionGuardProps) {
  const { user } = useAuth();
  return hasAnyRole(user?.role, roles) ? (
    children
  ) : (
    <Navigate to="/forbidden" replace />
  );
}
