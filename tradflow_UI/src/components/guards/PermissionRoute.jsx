import { Navigate, Outlet, useLocation, Link } from "react-router-dom";
import { useAuth } from "../../hooks/useAuth";
import { usePermissions } from "../../hooks/usePermissions";
import { ROUTES } from "../../constants/route.constants";
import Loader from "../common/Loader/Loader";

export default function PermissionRoute({ permission }) {
  const { user, isAuthenticated } = useAuth();
  const { isAdmin, hasAnyPermission, getFirstPermittedRoute } = usePermissions();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} replace state={{ from: location }} />;
  }

  // Wait for /auth/me hydration if token exists but user profile hasn't loaded yet
  if (!user) {
    return <Loader variant="wave" label="Verifying screen access..." />;
  }

  if (isAdmin || hasAnyPermission(permission)) {
    return <Outlet />;
  }

  const fallback = getFirstPermittedRoute();
  return (
    <div
      style={{
        minHeight: "65vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "2rem",
      }}
    >
      <div
        style={{
          maxWidth: 440,
          width: "100%",
          background: "#ffffff",
          border: "1px solid #fecaca",
          borderRadius: 12,
          padding: "1.75rem",
          textAlign: "center",
          boxShadow: "0 10px 25px rgba(15, 23, 42, 0.06)",
        }}
      >
        <div style={{ fontSize: "2rem", marginBottom: "0.5rem" }}>🔒</div>
        <h2 style={{ margin: "0 0 0.4rem", fontSize: "1.15rem", color: "#0f172a" }}>
          Screen Access Restricted
        </h2>
        <p style={{ margin: "0 0 1.25rem", fontSize: "0.85rem", color: "#64748b", lineHeight: 1.5 }}>
          Your account does not have permission to view this module. Please contact your Administrator to enable access.
        </p>
        <Link
          to={fallback}
          className="btn btn--primary btn--sm"
          style={{ textDecoration: "none", display: "inline-block" }}
        >
          Go to Permitted Workspace
        </Link>
      </div>
    </div>
  );
}
