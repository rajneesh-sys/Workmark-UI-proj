import { Navigate } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "./AuthProvider";
import { getRoleLandingPath } from "./permissions";

export function PublicRoute({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return user ? (
    <Navigate to={getRoleLandingPath(user.role)} replace />
  ) : (
    children
  );
}
