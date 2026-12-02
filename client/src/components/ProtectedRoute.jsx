import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../auth.jsx";

// Keeps signed-out visitors away from private pages.
// Pass role="admin" to also require that role.
// This only controls what the page shows. The server still checks
// permissions on every request.
export default function ProtectedRoute({ role }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <p className="status-line">Loading…</p>;

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (role && user.role !== role) return <Navigate to="/" replace />;

  return <Outlet />;
}
