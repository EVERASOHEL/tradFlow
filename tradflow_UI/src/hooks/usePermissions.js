import { useMemo, useCallback } from "react";
import { useAuth } from "./useAuth";
import { ROUTES } from "../constants/route.constants";

function normalizeCode(val) {
  if (!val) return "";
  if (typeof val === "object") {
    return String(val.code ?? val.name ?? val.role ?? "").toUpperCase();
  }
  return String(val).toUpperCase();
}

export function usePermissions() {
  const { user } = useAuth();

  const isAdmin = useMemo(() => {
    if (!Array.isArray(user?.roles)) return false;
    return user.roles.some((r) => normalizeCode(r) === "ADMIN" || normalizeCode(r).includes("ADMIN"));
  }, [user?.roles]);

  const permissionSet = useMemo(() => {
    const list = Array.isArray(user?.permissions) ? user.permissions : [];
    return new Set(list.map(normalizeCode).filter(Boolean));
  }, [user?.permissions]);

  const hasPermission = useCallback(
    (code) => {
      if (isAdmin) return true;
      if (!code) return true;
      return permissionSet.has(String(code).toUpperCase());
    },
    [isAdmin, permissionSet]
  );

  const hasAnyPermission = useCallback(
    (codes) => {
      if (isAdmin) return true;
      if (!codes || codes.length === 0) return true;
      const list = Array.isArray(codes) ? codes : [codes];
      return list.some((c) => permissionSet.has(String(c).toUpperCase()));
    },
    [isAdmin, permissionSet]
  );

  const getFirstPermittedRoute = useCallback(() => {
    if (isAdmin) return ROUTES.DASHBOARD;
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
    for (const item of candidates) {
      if (item.perms.some((p) => permissionSet.has(p))) {
        return item.route;
      }
    }
    return ROUTES.SELECT_COMPANY;
  }, [isAdmin, permissionSet]);

  return {
    user,
    isAdmin,
    permissions: permissionSet,
    hasPermission,
    hasAnyPermission,
    getFirstPermittedRoute,
  };
}
