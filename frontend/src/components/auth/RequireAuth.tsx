import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "@/store/auth";

export function RequireAuth() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-cma-navy">
        Chargement…
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/staff/login" replace />;
  }
  return <Outlet />;
}
