import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "@/auth/AuthContext";

export default function ForcedPasswordGate({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { pathname } = useLocation();
  if (user?.user_metadata?.must_change_password === true && pathname !== "/change-password") return <Navigate to="/change-password" replace/>;
  return children;
}
