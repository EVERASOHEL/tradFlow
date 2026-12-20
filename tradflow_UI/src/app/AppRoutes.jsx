import { lazy, Suspense } from "react";
import { Routes, Route, Navigate } from "react-router-dom";
import ProtectedRoute from "../components/guards/ProtectedRoute";
import AdminRoute from "../components/guards/AdminRoute";
import PermissionRoute from "../components/guards/PermissionRoute";
import { ROUTES } from "../constants/route.constants";
import AccessLayout from "../features/access/components/AccessLayout";
import Loader from "../components/common/Loader/Loader";
import { usePermissions } from "../hooks/usePermissions";

// Lazy-loaded route components for optimized code splitting
const LoginPage = lazy(() => import("../features/auth/pages/LoginPage"));
const ForgotPasswordPage = lazy(() => import("../features/auth/pages/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("../features/auth/pages/ResetPasswordPage"));
const DashboardPage = lazy(() => import("../features/dashboard/pages/DashboardPage"));
const CompanySelectionPage = lazy(() => import("../features/companies/pages/CompanySelectionPage"));
const ProductsPage = lazy(() => import("../features/products/pages/ProductsPage"));
const PurchasesPage = lazy(() => import("../features/purchases/pages/PurchasesPage"));
const ImportsPage = lazy(() => import("../features/purchases/pages/ImportsPage"));
const SalesPage = lazy(() => import("../features/sales/pages/SalesPage"));
const StockPage = lazy(() => import("../features/stock/pages/StockPage"));
const PartiesPage = lazy(() => import("../features/parties/pages/PartiesPage"));
const FinancePage = lazy(() => import("../features/finance/pages/FinancePage"));
const ReportsPage = lazy(() => import("../features/reports/pages/ReportsPage"));

// Settings / Admin Pages
const AccessOverviewPage = lazy(() => import("../features/access/pages/AccessOverviewPage"));
const UsersPage = lazy(() => import("../features/users/pages/UsersPage"));
const RolesPage = lazy(() => import("../features/access/pages/RolesPage"));
const PermissionsPage = lazy(() => import("../features/access/pages/PermissionsPage"));
const CompaniesPage = lazy(() => import("../features/companies/pages/CompaniesPage"));
const GlobalSettingsPage = lazy(() => import("../features/settings/pages/GlobalSettingsPage"));

const RouteSuspense = ({ children }) => (
  <Suspense fallback={<Loader variant="wave" label="Loading TradeFlow module..." />}>
    {children}
  </Suspense>
);

function HomeRedirect() {
  const { getFirstPermittedRoute } = usePermissions();
  return <Navigate to={getFirstPermittedRoute()} replace />;
}

export default function AppRoutes() {
  return (
    <RouteSuspense>
      <Routes>
        <Route path={ROUTES.LOGIN} element={<LoginPage />} />
        <Route path={ROUTES.FORGOT_PASSWORD} element={<ForgotPasswordPage />} />
        <Route path={ROUTES.RESET_PASSWORD} element={<ResetPasswordPage />} />

        <Route element={<ProtectedRoute />}>
          <Route path={ROUTES.SELECT_COMPANY} element={<CompanySelectionPage />} />

          {/* Workspace & Settings Shell Layout */}
          <Route element={<AccessLayout />}>
            <Route element={<PermissionRoute permission="DASHBOARD_VIEW" />}>
              <Route path={ROUTES.DASHBOARD} element={<DashboardPage />} />
            </Route>
            <Route element={<PermissionRoute permission="PRODUCT_VIEW" />}>
              <Route path={ROUTES.PRODUCTS} element={<ProductsPage />} />
            </Route>
            <Route element={<PermissionRoute permission="PURCHASE_VIEW" />}>
              <Route path={ROUTES.PURCHASES} element={<PurchasesPage />} />
            </Route>
            <Route element={<PermissionRoute permission="IMPORT_VIEW" />}>
              <Route path={ROUTES.IMPORTS} element={<ImportsPage />} />
            </Route>
            <Route element={<PermissionRoute permission="SALE_VIEW" />}>
              <Route path={ROUTES.SALES} element={<SalesPage />} />
            </Route>
            <Route element={<PermissionRoute permission="STOCK_VIEW" />}>
              <Route path={ROUTES.STOCK} element={<StockPage />} />
            </Route>
            <Route element={<PermissionRoute permission={["PARTY_VIEW", "PARTY_MANAGE"]} />}>
              <Route path={ROUTES.PARTIES} element={<PartiesPage />} />
            </Route>
            <Route element={<PermissionRoute permission={["FINANCE_VIEW", "FINANCE_TRANSACT", "FINANCE_REPORT_VIEW"]} />}>
              <Route path={ROUTES.FINANCE} element={<FinancePage />} />
            </Route>
            <Route element={<PermissionRoute permission={["REPORT_VIEW", "FINANCE_REPORT_VIEW", "DASHBOARD_VIEW"]} />}>
              <Route path={ROUTES.REPORTS} element={<ReportsPage />} />
            </Route>

            {/* Admin only Settings routes */}
            <Route element={<AdminRoute />}>
              <Route path={ROUTES.SETTINGS_OVERVIEW} element={<AccessOverviewPage />} />
              <Route path={ROUTES.SETTINGS_USERS} element={<UsersPage />} />
              <Route path={ROUTES.SETTINGS_ROLES} element={<RolesPage />} />
              <Route path={ROUTES.SETTINGS_PERMISSIONS} element={<PermissionsPage />} />
              <Route path={ROUTES.SETTINGS_COMPANIES} element={<CompaniesPage />} />
              <Route path={ROUTES.SETTINGS_GLOBAL} element={<GlobalSettingsPage />} />
              <Route path={ROUTES.USERS} element={<Navigate to={ROUTES.SETTINGS_USERS} replace />} />
            </Route>
          </Route>
        </Route>

        <Route path={ROUTES.ROOT} element={<HomeRedirect />} />
        <Route path="*" element={<HomeRedirect />} />
      </Routes>
    </RouteSuspense>
  );
}
