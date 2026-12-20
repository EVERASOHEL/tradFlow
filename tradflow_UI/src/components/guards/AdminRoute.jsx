import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { usePermissions } from "../../hooks/usePermissions";
import Loader from "../common/Loader/Loader";

export default function AdminRoute() {
  const { user } = useAuth();
  const { isAdmin, getFirstPermittedRoute } = usePermissions();

  if (!user) {
    return <Loader variant="wave" label="Verifying administrator access..." />;
  }

  if (!isAdmin) {
    return <Navigate to={getFirstPermittedRoute()} replace />;
  }

  return <Outlet />;
}
