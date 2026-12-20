import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { useLazyGetCurrentUserQuery } from "../../features/auth/authApi";
import { ROUTES } from "../../constants/route.constants";
import Loader from "../common/Loader/Loader";

export default function ProtectedRoute() {
  const { user, isAuthenticated } = useAuth();
  const location = useLocation();
  const [fetchMe, { isFetching }] = useLazyGetCurrentUserQuery();

  useEffect(() => {
    if (isAuthenticated && !user) {
      fetchMe();
    }
  }, [isAuthenticated, user, fetchMe]);

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} replace state={{ from: location }} />;
  }

  if (!user && isFetching) {
    return <Loader variant="wave" label="Restoring session..." />;
  }

  return <Outlet />;
}
