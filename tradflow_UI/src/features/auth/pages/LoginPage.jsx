import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import AuthLayout from "../../../components/layout/AuthLayout";
import LoginForm from "../components/LoginForm";
import { useLoginMutation } from "../authApi";
import { normalizeApiError } from "../../../services/api/apiErrorHandler";
import { selectSessionExpiredNotice } from "../authSelectors";
import { ROUTES } from "../../../constants/route.constants";
import { useActiveCompany } from "../../../hooks/useActiveCompany";

function normalizeCode(val) {
  if (!val) return "";
  if (typeof val === "object") {
    return String(val.code ?? val.name ?? val.role ?? "").toUpperCase();
  }
  return String(val).toUpperCase();
}

function isAdminUserFromRoles(roles) {
  return Array.isArray(roles)
    ? roles.some((role) => normalizeCode(role).includes("ADMIN"))
    : false;
}

function resolveUserFirstRoute(permissions) {
  const permSet = new Set((Array.isArray(permissions) ? permissions : []).map(normalizeCode));
  const candidates = [
    { route: ROUTES.DASHBOARD, perms: ["DASHBOARD_VIEW"] },
    { route: ROUTES.PRODUCTS, perms: ["PRODUCT_VIEW"] },
    { route: ROUTES.STOCK, perms: ["STOCK_VIEW"] },
    { route: ROUTES.PURCHASES, perms: ["PURCHASE_VIEW"] },
    { route: ROUTES.SALES, perms: ["SALE_VIEW"] },
    { route: ROUTES.IMPORTS, perms: ["IMPORT_VIEW"] },
    { route: ROUTES.PARTIES, perms: ["PARTY_VIEW", "PARTY_MANAGE"] },
    { route: ROUTES.FINANCE, perms: ["FINANCE_VIEW", "FINANCE_TRANSACT", "FINANCE_REPORT_VIEW"] },
  ];
  for (const c of candidates) {
    if (c.perms.some((p) => permSet.has(p))) return c.route;
  }
  return ROUTES.SELECT_COMPANY;
}

export default function LoginPage() {
  const navigate = useNavigate();
  const [login, { isLoading }] = useLoginMutation();
  const { selectCompany, clearCompany } = useActiveCompany();
  const [submitError, setSubmitError] = useState("");
  const sessionExpiredNotice = useSelector(selectSessionExpiredNotice);

  async function handleSubmit(values) {
    setSubmitError("");
    try {
      const response = await login({ username: values.username, password: values.password }).unwrap();
      const payload = response?.responseObj ?? response?.data ?? response;
      const companies = Array.isArray(payload?.companies) ? payload.companies : [];
      const isAdmin = isAdminUserFromRoles(payload?.roles);

      if (companies.length === 0) {
        clearCompany();
      } else {
        const defaultComp = companies.find((c) => c.isDefault) || companies[0];
        selectCompany(defaultComp);
      }

      if (isAdmin) {
        const nextRoute = companies.length === 0 ? ROUTES.SETTINGS_COMPANIES : ROUTES.DASHBOARD;
        navigate(nextRoute, { replace: true });
      } else if (companies.length === 1) {
        navigate(resolveUserFirstRoute(payload?.permissions), { replace: true });
      } else {
        navigate(ROUTES.SELECT_COMPANY, { replace: true });
      }
    } catch (err) {
      setSubmitError(normalizeApiError(err).message);
    }
  }

  return (
    <AuthLayout
      variant="login"
      eyebrow="Welcome back"
      title="Sign in to your workspace"
      subtitle="Use the username and password issued by your company admin."
    >
      {sessionExpiredNotice && !submitError ? (
        <p className="auth-form__footnote" style={{ marginBottom: "var(--space-4)" }}>
          You were signed out because your session expired. Please sign in again.
        </p>
      ) : null}
      <LoginForm onSubmit={handleSubmit} isSubmitting={isLoading} submitError={submitError} />
    </AuthLayout>
  );
}
