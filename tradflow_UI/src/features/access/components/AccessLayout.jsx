import { useState, useEffect } from "react";
import { NavLink, Outlet, Link, useLocation } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth";
import { usePermissions } from "../../../hooks/usePermissions";
import { useActiveCompany } from "../../../hooks/useActiveCompany";
import { useLogoutMutation } from "../../auth/authApi";
import Button from "../../../components/common/Button/Button";
import { ROUTES } from "../../../constants/route.constants";
import CompanyDropdown from "../../companies/components/CompanyDropdown";
import "../access.css";

const navItems = [
  {
    to: ROUTES.SETTINGS_OVERVIEW,
    label: "Overview",
    end: true,
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
      </svg>
    ),
  },
  {
    to: ROUTES.SETTINGS_COMPANIES,
    label: "Companies",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    ),
  },
  {
    to: ROUTES.SETTINGS_GLOBAL,
    label: "Global Config",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    ),
  },
  {
    to: ROUTES.SETTINGS_USERS,
    label: "Users",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    to: ROUTES.SETTINGS_ROLES,
    label: "Roles & Permissions",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    ),
  },
  {
    to: ROUTES.SETTINGS_PERMISSIONS,
    label: "Permission Catalog",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
      </svg>
    ),
  },
];

const workspaceMenuItems = [
  {
    to: ROUTES.DASHBOARD,
    label: "Dashboard",
    permissions: ["DASHBOARD_VIEW"],
    isNavLink: true,
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      </svg>
    ),
  },
  {
    to: ROUTES.PRODUCTS,
    label: "Products",
    permissions: ["PRODUCT_VIEW"],
    isNavLink: true,
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
        <polyline points="3.27 6.96 12 12.01 20.73 6.96" />
        <line x1="12" y1="22.08" x2="12" y2="12" />
      </svg>
    ),
  },
  {
    to: ROUTES.STOCK,
    label: "Stock & Inventory",
    permissions: ["STOCK_VIEW"],
    isNavLink: true,
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
      </svg>
    ),
  },
  {
    to: ROUTES.PURCHASES,
    label: "Purchases",
    permissions: ["PURCHASE_VIEW"],
    isNavLink: true,
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <polyline points="10 9 9 9 8 9" />
      </svg>
    ),
  },
  {
    to: ROUTES.SALES,
    label: "Sales & Invoices",
    permissions: ["SALE_VIEW"],
    isNavLink: true,
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
      </svg>
    ),
  },
  {
    to: ROUTES.IMPORTS,
    label: "Import Shipments",
    permissions: ["IMPORT_VIEW"],
    isNavLink: true,
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 2.5 0 2.5 2 5 2 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1" />
        <path d="M19.38 20A11.6 11.6 0 0 0 21 14l-9-4-9 4c0 2.9.94 5.34 2.81 7.76" />
        <path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6" />
        <line x1="12" y1="1" x2="12" y2="5" />
      </svg>
    ),
  },
  {
    to: ROUTES.PARTIES,
    label: "Parties & Ledgers",
    permissions: ["PARTY_VIEW", "PARTY_MANAGE"],
    isNavLink: true,
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
  {
    to: ROUTES.FINANCE,
    label: "Finance & Accounts",
    permissions: ["FINANCE_VIEW", "FINANCE_TRANSACT", "FINANCE_REPORT_VIEW"],
    isNavLink: true,
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <line x1="2" y1="10" x2="22" y2="10" />
        <circle cx="7" cy="15" r="1" />
        <circle cx="12" cy="15" r="1" />
      </svg>
    ),
  },
  {
    to: ROUTES.REPORTS,
    label: "Reports Center",
    permissions: ["REPORT_VIEW", "FINANCE_REPORT_VIEW", "DASHBOARD_VIEW"],
    isNavLink: true,
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" />
        <line x1="16" y1="13" x2="8" y2="13" />
        <line x1="16" y1="17" x2="8" y2="17" />
        <polyline points="10 9 9 9 8 9" />
      </svg>
    ),
  },
];

export default function AccessLayout() {
  const { user } = useAuth();
  const { isAdmin, hasAnyPermission, getFirstPermittedRoute } = usePermissions();
  const { activeCompany } = useActiveCompany();
  const location = useLocation();
  const [logout, { isLoading }] = useLogoutMutation();

  const userInitial = (user?.fullName || user?.username || "U")[0].toUpperCase();
  const userRole = Array.isArray(user?.roles)
    ? (user.roles[0]?.name || user.roles[0]?.code || user.roles[0] || "User")
    : "User";

  const visibleWorkspaceItems = workspaceMenuItems.filter((item) =>
    hasAnyPermission(item.permissions)
  );

  const isDashboard = location.pathname === ROUTES.DASHBOARD || location.pathname === "/";
  const isProducts = location.pathname.startsWith(ROUTES.PRODUCTS);
  const isPurchases = location.pathname.startsWith(ROUTES.PURCHASES);
  const isImports = location.pathname.startsWith(ROUTES.IMPORTS);
  const isSales = location.pathname.startsWith(ROUTES.SALES);
  const isStock = location.pathname.startsWith(ROUTES.STOCK);
  const isParties = location.pathname.startsWith(ROUTES.PARTIES);
  const isFinance = location.pathname.startsWith(ROUTES.FINANCE);
  const isReports = location.pathname.startsWith(ROUTES.REPORTS);
  const isSettingsRoute = location.pathname.startsWith("/settings");

  let crumbSegment = "Settings";
  let crumbActive = "User & Access Management";

  if (isDashboard) {
    crumbSegment = "Workspace";
    crumbActive = "Executive Business Dashboard";
  } else if (isProducts) {
    crumbSegment = "Workspace";
    crumbActive = "Inventory & Products Catalog";
  } else if (isParties) {
    crumbSegment = "Workspace";
    crumbActive = "Parties & Ledgers (Customers & Suppliers)";
  } else if (isFinance) {
    crumbSegment = "Workspace";
    crumbActive = "Finance & Treasury (Accounts, Ledger, P&L)";
  } else if (isReports) {
    crumbSegment = "Workspace";
    crumbActive = "Reports & Document Exports Center";
  } else if (isPurchases) {
    crumbSegment = "Workspace";
    crumbActive = "Purchases & Vendor Invoices";
  } else if (isImports) {
    crumbSegment = "Workspace";
    crumbActive = "Import Shipments & Logistics (LCL / FCL)";
  } else if (isSales) {
    crumbSegment = "Workspace";
    crumbActive = "Sales & Invoicing (GST / Non-GST)";
  } else if (isStock) {
    crumbSegment = "Workspace";
    crumbActive = "Stock & Inventory Management";
  } else if (location.pathname === ROUTES.SETTINGS_USERS) {
    crumbActive = "Users Directory";
  } else if (location.pathname === ROUTES.SETTINGS_ROLES) {
    crumbActive = "Roles & Permissions";
  } else if (location.pathname === ROUTES.SETTINGS_PERMISSIONS) {
    crumbActive = "Permission Catalog";
  } else if (location.pathname === ROUTES.SETTINGS_COMPANIES) {
    crumbActive = "Companies Management";
  } else if (location.pathname === ROUTES.SETTINGS_GLOBAL) {
    crumbActive = "Global Configuration";
  }

  const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
    const saved = localStorage.getItem("tradeflow_sidebar_open");
    return saved !== null ? saved === "true" : true;
  });

  const toggleSidebar = () => {
    setIsSidebarOpen((prev) => {
      const next = !prev;
      localStorage.setItem("tradeflow_sidebar_open", String(next));
      return next;
    });
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        toggleSidebar();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const homePath = getFirstPermittedRoute();

  return (
    <div className="access-shell">
      <div
        className={`access-sidebar-backdrop ${isSidebarOpen ? "access-sidebar-backdrop--visible" : ""}`}
        onClick={() => {
          setIsSidebarOpen(false);
          localStorage.setItem("tradeflow_sidebar_open", "false");
        }}
        aria-hidden="true"
      />

      <aside className={`access-sidebar ${isSidebarOpen ? "access-sidebar--open" : "access-sidebar--collapsed"}`}>
        <div className="access-sidebar__inner">
          <div className="access-brand-row">
            <Link className="access-brand" to={homePath}>
              <span className="access-brand__mark">TF</span>
              <div className="access-brand__text">
                <span className="brand-name">TradeFlow</span>
                <small className="brand-tag">ACCOUNTING &amp; ERP</small>
              </div>
            </Link>
            <button
              type="button"
              className="sidebar-brand-collapse-btn"
              onClick={toggleSidebar}
              title="Collapse sidebar (Ctrl+B)"
              aria-label="Collapse sidebar"
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
                <line x1="9" y1="3" x2="9" y2="21"/>
                <path d="M15 15l-3-3 3-3"/>
              </svg>
            </button>
          </div>

          <div className="access-sidebar__nav">
            {visibleWorkspaceItems.length > 0 && (
              <div className="access-sidebar__section">
                <span className="access-sidebar__label">Workspace</span>
                {visibleWorkspaceItems.map((item) =>
                  item.isNavLink ? (
                    <NavLink
                      key={item.to}
                      className={({ isActive }) =>
                        `access-side-link${isActive ? " access-side-link--active" : ""}`
                      }
                      to={item.to}
                    >
                      <span className="side-icon">{item.icon}</span>
                      <span>{item.label}</span>
                    </NavLink>
                  ) : (
                    <Link key={item.to} className="access-side-link" to={item.to}>
                      <span className="side-icon">{item.icon}</span>
                      <span>{item.label}</span>
                    </Link>
                  )
                )}
              </div>
            )}

            {isAdmin && (
              <div className="access-sidebar__section">
                <span className="access-sidebar__label">Settings &amp; Access</span>
                {navItems.map((item) => (
                  <NavLink
                    key={item.to}
                    end={item.end}
                    className={({ isActive }) =>
                      `access-side-link${isActive ? " access-side-link--active" : ""}`
                    }
                    to={item.to}
                  >
                    <span className="side-icon">{item.icon}</span>
                    <span>{item.label}</span>
                  </NavLink>
                ))}
              </div>
            )}
          </div>

          <div className="access-sidebar__footer">
            <span className="access-help-icon">?</span>
            <div className="footer-meta">
              <strong>Need assistance?</strong>
              <small>Contact administrator</small>
            </div>
          </div>
        </div>
      </aside>

      <div className="access-workspace">
        <header className="access-topbar">
          <div className="access-topbar__left">
            <button
              type="button"
              className={`sidebar-drawer-toggle ${isSidebarOpen ? "is-open" : "is-closed"}`}
              onClick={toggleSidebar}
              title={isSidebarOpen ? "Collapse sidebar drawer (Ctrl+B)" : "Expand sidebar drawer (Ctrl+B)"}
              aria-label="Toggle sidebar drawer"
            >
              <div className="drawer-icon-animated">
                <span className="drawer-bar drawer-bar--top" />
                <span className="drawer-bar drawer-bar--mid" />
                <span className="drawer-bar drawer-bar--bot" />
              </div>
            </button>

            <div className="access-breadcrumb">
              <span className="crumb-segment">{crumbSegment}</span>
              <span className="crumb-separator">/</span>
              <strong className="crumb-active">{crumbActive}</strong>
            </div>
          </div>

          <div className="access-topbar__actions">
            <CompanyDropdown />

            <div className="access-user">
              <span className="access-user__avatar">{userInitial}</span>
              <div className="access-user__info">
                <strong>{user?.fullName || user?.username || "User"}</strong>
                <small>{userRole}</small>
              </div>
            </div>

            <Button variant="ghost" className="btn-signout" isLoading={isLoading} onClick={() => logout()}>
              Sign out
            </Button>
          </div>
        </header>

        <main className="access-main">
          {!activeCompany && !isSettingsRoute ? (
            <div
              style={{
                maxWidth: 520,
                margin: "3rem auto",
                background: "#ffffff",
                border: "1px solid #e2e8f0",
                borderRadius: 12,
                padding: "2rem",
                textAlign: "center",
                boxShadow: "0 4px 18px rgba(15, 23, 42, 0.05)",
              }}
            >
              <div style={{ fontSize: "2.2rem", marginBottom: "0.5rem" }}>🏢</div>
              <h2 style={{ margin: "0 0 0.5rem", fontSize: "1.2rem", color: "#0f172a" }}>
                {isAdmin ? "Create Your First Company" : "No Working Company Selected"}
              </h2>
              <p style={{ margin: "0 0 1.25rem", fontSize: "0.86rem", color: "#64748b", lineHeight: 1.55 }}>
                {isAdmin
                  ? "This TradeFlow workspace uses isolated multi-company books. Create a company in Settings → Companies first to start managing products, parties, purchases, sales, and finance."
                  : "Your account does not have an active company selected or assigned yet. Please select a company or contact your Administrator."}
              </p>
              {isAdmin ? (
                <Link
                  to={ROUTES.SETTINGS_COMPANIES}
                  className="btn btn--primary btn--sm"
                  style={{ textDecoration: "none", display: "inline-block" }}
                >
                  + Create Company Now →
                </Link>
              ) : (
                <Link
                  to={ROUTES.SELECT_COMPANY}
                  className="btn btn--primary btn--sm"
                  style={{ textDecoration: "none", display: "inline-block" }}
                >
                  Select Company →
                </Link>
              )}
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
}
