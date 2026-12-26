import { Navigate, useLocation } from "react-router-dom";
import { homeFor, useAuth } from "../lib/auth";

// Hides a page from the wrong people. This is only for comfort:
// the real security check always happens on the backend.
function RequireRole({ roles, children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (!user) return <Navigate to="/login" state={{ from: location }} replace />;
  if (!roles.includes(user.role)) return <Navigate to={homeFor(user)} replace />;
  return children;
}

export default RequireRole;
