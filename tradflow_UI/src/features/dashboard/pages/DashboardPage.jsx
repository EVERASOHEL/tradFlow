import { Component, useState } from "react";
import { Link } from "react-router-dom";
import Loader from "../../../components/common/Loader/Loader";
import ErrorMessage from "../../../components/common/ErrorMessage/ErrorMessage";
import { useActiveCompany } from "../../../hooks/useActiveCompany";
import { usePermissions } from "../../../hooks/usePermissions";
import { ROUTES } from "../../../constants/route.constants";
import { useGetDashboardOverviewQuery } from "../dashboardApi";
import SalesPurchaseChart from "../components/SalesPurchaseChart";
import HorizontalBarChart from "../components/HorizontalBarChart";
import DonutMixCard from "../components/DonutMixCard";
import "../dashboard.css";

function formatInr(val, decimals = 0) {
  const num = Number(val || 0);
  return `₹${num.toLocaleString("en-IN", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

function formatNum(val) {
  return Number(val || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 0,
  });
}

function formatQty(val) {
  const num = Number(val || 0);
  return Number.isInteger(num) ? num.toLocaleString("en-IN") : num.toFixed(2);
}

function formatDate(dateVal) {
  if (!dateVal) return "—";
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return String(dateVal);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getDueHeatClass(amount, maxDue) {
  const num = Number(amount || 0);
  if (num <= 0 || maxDue <= 0) return "";
  const ratio = num / maxDue;
  if (ratio >= 0.55) return "pbi-heat-due-high";
  if (ratio >= 0.2) return "pbi-heat-due-mid";
  return "pbi-heat-due-low";
}

function getModuleMeta(module) {
  switch (String(module || "").toUpperCase()) {
    case "SALE":
      return { label: "Sale", cls: "pbi-pill--emerald", icon: "💰" };
    case "PURCHASE":
      return { label: "Purchase", cls: "pbi-pill--blue", icon: "🧾" };
    case "RECEIPT":
      return { label: "Receipt", cls: "pbi-pill--emerald", icon: "⬇️" };
    case "PAYMENT":
      return { label: "Payment", cls: "pbi-pill--rose", icon: "⬆️" };
    case "EXPENSE":
      return { label: "Expense", cls: "pbi-pill--amber", icon: "💸" };
    default:
      return { label: module || "Entry", cls: "pbi-pill--violet", icon: "📄" };
  }
}

class DashboardErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }
  static getDerivedStateFromError(err) {
    return { hasError: true, message: err?.message || "Unexpected rendering error" };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="pbi-page" style={{ padding: "2rem" }}>
          <div className="pbi-card" style={{ maxWidth: 620, margin: "2rem auto" }}>
            <h2 className="pbi-card__title">Dashboard Render Issue</h2>
            <ErrorMessage>{this.state.message}</ErrorMessage>
            <div>
              <button
                type="button"
                className="pbi-btn-primary"
                onClick={() => this.setState({ hasError: false, message: "" })}
              >
                ↻ Reload Dashboard
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function DashboardPage() {
  return (
    <DashboardErrorBoundary>
      <DashboardContent />
    </DashboardErrorBoundary>
  );
}

function DashboardContent() {
  const { activeCompany } = useActiveCompany();
  const { hasAnyPermission } = usePermissions();

  const [months, setMonths] = useState(12);
  const [customerId, setCustomerId] = useState("");
  const [transactionType, setTransactionType] = useState("ALL");
  const [intelTab, setIntelTab] = useState("GST"); // GST | MIX | ACCOUNTS
  const [unpaidTab, setUnpaidTab] = useState("RECEIVABLES"); // RECEIVABLES | PAYABLES

  const canProducts = hasAnyPermission("PRODUCT_VIEW");
  const canStock = hasAnyPermission("STOCK_VIEW");
  const canPurchases = hasAnyPermission("PURCHASE_VIEW");
  const canSales = hasAnyPermission("SALE_VIEW");
  const canImports = hasAnyPermission("IMPORT_VIEW");
  const canParties = hasAnyPermission(["PARTY_VIEW", "PARTY_MANAGE"]);
  const canFinance = hasAnyPermission(["FINANCE_VIEW", "FINANCE_TRANSACT", "FINANCE_REPORT_VIEW"]);

  const {
    data,
    isLoading,
    isFetching,
    error,
    refetch,
  } = useGetDashboardOverviewQuery(
    { companyId: activeCompany?.id, months, customerId, transactionType },
    { skip: !activeCompany?.id, refetchOnMountOrArgChange: true }
  );

  if (!activeCompany?.id) {
    return (
      <div className="pbi-page" style={{ padding: "2rem" }}>
        <div className="pbi-card" style={{ maxWidth: 520, margin: "2rem auto", textAlign: "center" }}>
          <h2 className="pbi-card__title" style={{ justifyContent: "center" }}>
            No Active Company Selected
          </h2>
          <p className="pbi-hover-hint">
            Please select a company workspace to load your Power BI dashboard analytics.
          </p>
          <div style={{ marginTop: 8 }}>
            <Link to={ROUTES.SELECT_COMPANY} className="pbi-btn-primary">
              Select Company →
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading && !data) {
    return (
      <div style={{ padding: "3rem 0" }}>
        <Loader variant="wave" label="Building Power BI Analytics Dashboard..." />
      </div>
    );
  }

  if (error) {
    const errText =
      error?.data?.message ||
      error?.error ||
      error?.message ||
      "Failed to load dashboard overview. Please ensure backend server (port 8889) is running.";
    return (
      <div className="pbi-page" style={{ padding: "2rem" }}>
        <div className="pbi-card" style={{ maxWidth: 620, margin: "2rem auto" }}>
          <h2 className="pbi-card__title">Unable to Load Dashboard Data</h2>
          <ErrorMessage>{errText}</ErrorMessage>
          <div>
            <button type="button" className="pbi-btn-primary" onClick={() => refetch()}>
              ↻ Retry Now
            </button>
          </div>
        </div>
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const peak = data?.peakMonth || {};
  const gst = data?.gstSummary || {};
  const trends = data?.monthlyTrends || [];
  const topBuyers = data?.topBuyers || [];
  const topSuppliers = data?.topSuppliers || [];
  const topProducts = data?.topProducts || [];
  const lowStockAlerts = data?.lowStockAlerts || [];
  const receivablesWatch = data?.receivablesWatch || [];
  const payablesWatch = data?.payablesWatch || [];
  const arAgingSummary = data?.arAgingSummary || [];
  const accounts = data?.accounts || [];
  const recentImports = data?.recentImports || [];
  const recentActivities = data?.recentActivities || [];
  const paymentMix = data?.salesByPaymentMode || [];
  const customerOptions = data?.customerOptions || [];

  const starBuyer = topBuyers[0] || null;
  const starProduct = topProducts[0] || null;
  const hasFilters = Boolean(customerId) || transactionType !== "ALL" || months !== 12;

  // Data transformations for Power BI Horizontal Bar & Donut visuals
  const buyerBarItems = topBuyers.slice(0, 8).map((b) => ({
    id: b.partyId,
    label: b.partyName,
    subLabel: `${b.invoiceCount} inv${b.city ? ` • ${b.city}` : ""}`,
    value: Number(b.totalAmount || 0),
    formattedValue: formatNum(b.totalAmount),
    tooltip: `${b.partyName}: ${formatInr(b.totalAmount, 2)} (${b.invoiceCount} invoices)`,
  }));

  const buyerDonutSlices = topBuyers.slice(0, 6).map((b) => ({
    label: b.partyName,
    amount: Number(b.totalAmount || 0),
    percent: Number(b.sharePercent || 0),
  }));

  const productBarItems = topProducts.slice(0, 8).map((p) => ({
    id: p.productId,
    label: p.productName,
    subLabel: `${formatQty(p.quantitySold)} ${p.unitShortCode} sold • Stock ${formatQty(p.currentStock)}`,
    value: Number(p.salesRevenue || 0),
    formattedValue: formatNum(p.salesRevenue),
    tooltip: `${p.productName} (${p.productCode}): ${formatInr(p.salesRevenue, 2)} | Qty ${formatQty(p.quantitySold)} ${p.unitShortCode}`,
  }));

  const supplierBarItems = topSuppliers.slice(0, 6).map((s) => ({
    id: s.partyId,
    label: s.partyName,
    subLabel: `${s.invoiceCount} bills${Number(s.outstandingAmount || 0) > 0 ? ` • Due ${formatInr(s.outstandingAmount)}` : " • Paid"}`,
    value: Number(s.totalAmount || 0),
    formattedValue: formatNum(s.totalAmount),
    tooltip: `${s.partyName}: ${formatInr(s.totalAmount, 2)} (${s.invoiceCount} bills)`,
  }));

  const maxArDue = Math.max(...arAgingSummary.map((r) => Number(r.totalDue || 0)), 1);
  const activeWatchList = unpaidTab === "RECEIVABLES" ? receivablesWatch : payablesWatch;
  const maxWatchDue = Math.max(
    ...activeWatchList.map((w) => Number(w.outstandingAmount || 0)),
    1
  );

  return (
    <div className="pbi-page">
      {/* 1. Curved Deep Navy Power BI Header */}
      <header className="pbi-header-band">
        <div className="pbi-header-left">
          <div className="pbi-brand-badge">TF</div>
          <div className="pbi-header-titles">
            <h1 className="pbi-header-title">
              Executive BI Dashboard &mdash; {data?.companyName || activeCompany?.companyName}
            </h1>
            <div className="pbi-header-sub">
              <span>TRADEFLOW ACCOUNTING OS</span>
              {activeCompany?.companyCode && <span>&bull; {activeCompany.companyCode}</span>}
              {(data?.gstin || activeCompany?.gstin) && (
                <span>&bull; GSTIN: {data?.gstin || activeCompany?.gstin}</span>
              )}
              <span>&bull; Currency: {data?.currencyCode || "INR"}</span>
            </div>
          </div>
        </div>

        <div className="pbi-header-actions">
          {canSales && (
            <Link to={ROUTES.SALES} className="pbi-btn-ghost">
              💰 + Sales Invoice
            </Link>
          )}
          {canPurchases && (
            <Link to={ROUTES.PURCHASES} className="pbi-btn-ghost">
              🧾 + Purchase Bill
            </Link>
          )}
          {canFinance && (
            <Link to={ROUTES.FINANCE} className="pbi-btn-primary">
              🏦 Cash &amp; Bank Book
            </Link>
          )}
          <button
            type="button"
            className="pbi-btn-refresh"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            {isFetching ? "Syncing..." : "↻ Refresh"}
          </button>
        </div>
      </header>

      <div className="pbi-body">
        {/* 2. Power BI Interactive Slicer Ribbon */}
        <section className="pbi-slicers-bar" aria-label="Dashboard filters">
          <div className="pbi-slicer">
            <span className="pbi-slicer-icon">📅</span>
            <select
              className="pbi-slicer-select"
              value={months}
              onChange={(e) => setMonths(Number(e.target.value))}
              aria-label="Period slicer"
            >
              <option value={6}>Last 6 Months</option>
              <option value={12}>Last 12 Months</option>
              <option value={0}>All Time History</option>
            </select>
          </div>

          <div className="pbi-slicer">
            <span className="pbi-slicer-icon">👤</span>
            <select
              className="pbi-slicer-select"
              value={customerId}
              onChange={(e) => setCustomerId(e.target.value)}
              aria-label="Customer slicer"
            >
              <option value="">Customer: All Buyers</option>
              {customerOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="pbi-slicer">
            <span className="pbi-slicer-icon">🧾</span>
            <select
              className="pbi-slicer-select"
              value={transactionType}
              onChange={(e) => setTransactionType(e.target.value)}
              aria-label="Tax type slicer"
            >
              <option value="ALL">Billing: GST + Non-GST</option>
              <option value="GST">GST Tax Invoices Only</option>
              <option value="NON_GST">Non-GST Bills Only</option>
            </select>
          </div>

          {hasFilters && (
            <button
              type="button"
              className="pbi-slicer-reset"
              onClick={() => {
                setMonths(12);
                setCustomerId("");
                setTransactionType("ALL");
              }}
            >
              ✕ Reset Slicers
            </button>
          )}

          <div className="pbi-slicer-stats">
            <span className="pbi-stat-chip">Customers: {kpis.totalCustomers ?? 0}</span>
            <span className="pbi-stat-chip">Suppliers: {kpis.totalSuppliers ?? 0}</span>
            <span className="pbi-stat-chip">Active SKUs: {kpis.activeProducts ?? 0}</span>
          </div>
        </section>

        {/* 3. Four Solid Gradient Power BI Hero KPI Tiles */}
        <section className="pbi-hero-kpis">
          <div className="pbi-kpi-tile pbi-kpi-tile--blue">
            <span className="pbi-kpi-tile__label">Total Sales Revenue</span>
            <div className="pbi-kpi-tile__val">{formatInr(kpis.totalSales)}</div>
            <span className="pbi-kpi-tile__foot">
              {kpis.salesCount || 0} invoices ({kpis.proformaCount || 0} proforma) &bull; in home currency
            </span>
          </div>

          <div className="pbi-kpi-tile pbi-kpi-tile--cyan">
            <span className="pbi-kpi-tile__label">Total Purchases Spend</span>
            <div className="pbi-kpi-tile__val">{formatInr(kpis.totalPurchases)}</div>
            <span className="pbi-kpi-tile__foot">
              {kpis.purchasesCount || 0} bills &bull; Gross Margin {Number(kpis.grossMarginPercent || 0).toFixed(1)}%
            </span>
          </div>

          <div className="pbi-kpi-tile pbi-kpi-tile--emerald">
            <span className="pbi-kpi-tile__label">Liquid Cash &amp; Bank</span>
            <div className="pbi-kpi-tile__val">{formatInr(kpis.totalLiquidFunds)}</div>
            <span className="pbi-kpi-tile__foot">
              Cash {formatInr(kpis.cashBalance)} &bull; Bank {formatInr(kpis.bankBalance)}
            </span>
          </div>

          <div className="pbi-kpi-tile pbi-kpi-tile--purple">
            <span className="pbi-kpi-tile__label">Unpaid Receivables (AR)</span>
            <div className="pbi-kpi-tile__val">{formatInr(kpis.totalReceivables)}</div>
            <span className="pbi-kpi-tile__foot">
              30+d: {formatInr(kpis.overdue30Plus)} &bull; Payables: {formatInr(kpis.totalPayables)}
            </span>
          </div>
        </section>

        {/* 4. Power BI Spotlight Strip: Best Month, Top Buyer, Best Selling Product, Inventory & GST */}
        <section className="pbi-spot-strip">
          <div className="pbi-spot-card pbi-spot-card--gold">
            <div className="pbi-spot-top">
              <span className="pbi-spot-title">🏆 Best Selling Month</span>
              <span className="pbi-spot-tag pbi-spot-tag--gold">
                {Number(peak.shareOfTotalSalesPercent || 0).toFixed(1)}% Share
              </span>
            </div>
            <div className="pbi-spot-name" title={peak.monthLabel}>
              {peak.monthLabel || "No Sales Yet"}
            </div>
            <div className="pbi-spot-amt">{formatInr(peak.salesAmount, 2)}</div>
            <div className="pbi-spot-meta">
              <span>{peak.salesCount || 0} Invoices</span>
              <span>Avg: {formatInr(peak.avgOrderValue)}</span>
            </div>
          </div>

          <div className="pbi-spot-card pbi-spot-card--emerald">
            <div className="pbi-spot-top">
              <span className="pbi-spot-title">👑 Best Buyer Party</span>
              <span className="pbi-spot-tag pbi-spot-tag--emerald">
                {starBuyer ? `${Number(starBuyer.sharePercent || 0).toFixed(1)}% Sales` : "—"}
              </span>
            </div>
            <div className="pbi-spot-name" title={starBuyer?.partyName || ""}>
              {starBuyer?.partyName || "No Sales Recorded"}
            </div>
            <div className="pbi-spot-amt">{formatInr(starBuyer?.totalAmount, 2)}</div>
            <div className="pbi-spot-meta">
              <span>{starBuyer ? `${starBuyer.invoiceCount} Orders` : "0 Orders"}</span>
              <span>{starBuyer ? `Due: ${formatInr(starBuyer.outstandingAmount)}` : "—"}</span>
            </div>
          </div>

          <div className="pbi-spot-card pbi-spot-card--indigo">
            <div className="pbi-spot-top">
              <span className="pbi-spot-title">🔥 Most Selling Product</span>
              <span className="pbi-spot-tag pbi-spot-tag--indigo">
                {starProduct
                  ? `${formatQty(starProduct.quantitySold)} ${starProduct.unitShortCode}`
                  : "0 Sold"}
              </span>
            </div>
            <div className="pbi-spot-name" title={starProduct?.productName || ""}>
              {starProduct?.productName || "No Item Sales"}
            </div>
            <div className="pbi-spot-amt">{formatInr(starProduct?.salesRevenue, 2)}</div>
            <div className="pbi-spot-meta">
              <span>{starProduct?.productCode || "—"}</span>
              <span>
                Stock:{" "}
                {starProduct
                  ? `${formatQty(starProduct.currentStock)} ${starProduct.unitShortCode}`
                  : "—"}
              </span>
            </div>
          </div>

          <div className="pbi-spot-card pbi-spot-card--cyan">
            <div className="pbi-spot-top">
              <span className="pbi-spot-title">📦 Stock &amp; Net GST</span>
              <span
                className={`pbi-spot-tag ${
                  Number(kpis.lowStockCount || 0) > 0 ? "pbi-spot-tag--rose" : "pbi-spot-tag--emerald"
                }`}
              >
                {kpis.lowStockCount || 0} Low Stock
              </span>
            </div>
            <div className="pbi-spot-name">Inventory Cost Valuation</div>
            <div className="pbi-spot-amt">{formatInr(kpis.stockValueCost, 2)}</div>
            <div className="pbi-spot-meta">
              <span>Retail: {formatInr(kpis.stockValueRetail)}</span>
              <span>Net GST: {formatInr(kpis.netGstPayable)}</span>
            </div>
          </div>
        </section>

        {/* 5. Main Stage: Monthly Purchase vs Sales Graph + GST/Treasury Card */}
        <section className="pbi-grid-main">
          <div className="pbi-card">
            <div className="pbi-card__head">
              <div className="pbi-card__title-group">
                <h2 className="pbi-card__title">Purchase vs Sales Monthly Trend</h2>
                <span className="pbi-card__unit">in home currency ({data?.periodLabel})</span>
              </div>
              {canSales && (
                <Link to={ROUTES.SALES} className="pbi-card__link">
                  Sales Ledger →
                </Link>
              )}
            </div>
            <SalesPurchaseChart data={trends} />
          </div>

          <div className="pbi-card">
            <div className="pbi-card__head">
              <div className="pbi-card__title-group">
                <h2 className="pbi-card__title">Tax, Payment Mix &amp; Treasury</h2>
              </div>
              <div className="pbi-seg">
                {[
                  { key: "GST", label: "GST" },
                  { key: "MIX", label: "Modes" },
                  { key: "ACCOUNTS", label: "Banks" },
                ].map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    className={`pbi-seg-btn ${intelTab === t.key ? "is-active" : ""}`}
                    onClick={() => setIntelTab(t.key)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {intelTab === "GST" && (
              <div className="pbi-gst-grid">
                <div className="pbi-gst-panel">
                  <div className="pbi-gst-line">
                    <strong>Output Tax (Sales)</strong>
                    <strong className="text-emerald">{formatInr(gst.outputTotal, 2)}</strong>
                  </div>
                  <div className="pbi-gst-line">
                    <span>CGST + SGST</span>
                    <span>
                      {formatInr(Number(gst.outputCgst || 0) + Number(gst.outputSgst || 0), 2)}
                    </span>
                  </div>
                  <div className="pbi-gst-line">
                    <span>Integrated Tax (IGST)</span>
                    <span>{formatInr(gst.outputIgst, 2)}</span>
                  </div>
                </div>

                <div className="pbi-gst-panel">
                  <div className="pbi-gst-line">
                    <strong>Input Tax Credit (Purchases)</strong>
                    <strong className="text-blue">{formatInr(gst.inputTotal, 2)}</strong>
                  </div>
                  <div className="pbi-gst-line">
                    <span>CGST + SGST ITC</span>
                    <span>
                      {formatInr(Number(gst.inputCgst || 0) + Number(gst.inputSgst || 0), 2)}
                    </span>
                  </div>
                  <div className="pbi-gst-line">
                    <span>IGST ITC</span>
                    <span>{formatInr(gst.inputIgst, 2)}</span>
                  </div>
                </div>

                <div
                  className={`pbi-gst-net ${
                    Number(gst.netGstPayable || 0) >= 0
                      ? "pbi-gst-net--pay"
                      : "pbi-gst-net--credit"
                  }`}
                >
                  <span>
                    {Number(gst.netGstPayable || 0) >= 0 ? "Net GST Payable" : "Excess ITC Credit"}
                  </span>
                  <span>{formatInr(Math.abs(Number(gst.netGstPayable || 0)), 2)}</span>
                </div>
              </div>
            )}

            {intelTab === "MIX" && (
              <DonutMixCard
                slices={paymentMix}
                palette="multi"
                emptyLabel="No sales payment mode breakdown yet"
              />
            )}

            {intelTab === "ACCOUNTS" && (
              <div className="pbi-mini-list">
                {accounts.length === 0 ? (
                  <div className="pbi-empty-state">No active cash or bank accounts found.</div>
                ) : (
                  accounts.map((acc) => (
                    <div key={acc.id} className="pbi-mini-row">
                      <div className="pbi-mini-info">
                        <strong>
                          {acc.accountType === "CASH" ? "💵" : "🏦"} {acc.accountName}
                        </strong>
                        <small>
                          {acc.accountType}
                          {acc.bankName ? ` • ${acc.bankName}` : ""}
                        </small>
                      </div>
                      <strong className="text-emerald">{formatInr(acc.currentBalance, 2)}</strong>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        </section>

        {/* 6. Power BI Reference Row: Top Buyers Horizontal Bar + Coral Revenue Share Donut */}
        <section className="pbi-grid-split">
          <div className="pbi-card">
            <div className="pbi-card__head">
              <div className="pbi-card__title-group">
                <h2 className="pbi-card__title">Top Buyer Parties (Revenue)</h2>
                <span className="pbi-card__unit">in home currency</span>
              </div>
              {canParties && (
                <Link to={ROUTES.PARTIES} className="pbi-card__link">
                  All Parties →
                </Link>
              )}
            </div>
            <HorizontalBarChart
              items={buyerBarItems}
              barColor="cyan"
              emptyMessage="No customer sales recorded in this period."
            />
          </div>

          <div className="pbi-card">
            <div className="pbi-card__head">
              <div className="pbi-card__title-group">
                <h2 className="pbi-card__title">Buyer Revenue Share</h2>
                <span className="pbi-card__unit">% of total sales</span>
              </div>
            </div>
            <DonutMixCard
              slices={buyerDonutSlices}
              palette="coral"
              emptyLabel="No buyer share breakdown available yet."
            />
          </div>
        </section>

        {/* 7. Most Selling Products Horizontal Bar + Top Suppliers & China Imports */}
        <section className="pbi-grid-split">
          <div className="pbi-card">
            <div className="pbi-card__head">
              <div className="pbi-card__title-group">
                <h2 className="pbi-card__title">Most Selling Products</h2>
                <span className="pbi-card__unit">revenue &amp; qty sold in INR</span>
              </div>
              {canProducts && (
                <Link to={ROUTES.PRODUCTS} className="pbi-card__link">
                  Catalog →
                </Link>
              )}
            </div>
            <HorizontalBarChart
              items={productBarItems}
              barColor="emerald"
              emptyMessage="No sold product items in this period."
            />
          </div>

          <div className="pbi-card">
            <div className="pbi-card__head">
              <div className="pbi-card__title-group">
                <h2 className="pbi-card__title">Top Suppliers &amp; China Imports</h2>
                <span className="pbi-card__unit">
                  {kpis.chinaImportsCount || 0} import shipments (¥
                  {formatNum(kpis.chinaImportsRmbTotal)} RMB)
                </span>
              </div>
              {canImports && (
                <Link to={ROUTES.IMPORTS} className="pbi-card__link">
                  Imports →
                </Link>
              )}
            </div>

            <HorizontalBarChart
              items={supplierBarItems}
              barColor="indigo"
              emptyMessage="No supplier purchases recorded yet."
            />

            {recentImports.length > 0 && (
              <div className="pbi-mini-list" style={{ marginTop: 4 }}>
                {recentImports.slice(0, 3).map((imp) => (
                  <div key={imp.id} className="pbi-mini-row">
                    <div className="pbi-mini-info">
                      <strong>
                        🚢 {imp.importNumber} &bull; {imp.supplierName}
                      </strong>
                      <small>
                        {formatDate(imp.orderDate)} &bull; ¥{formatNum(imp.totalRmb)} RMB
                      </small>
                    </div>
                    <span className="pbi-pill pbi-pill--blue">
                      {imp.shipmentMode ? `${imp.shipmentMode} · ` : ""}{imp.customsStatus || imp.status || "IMPORT"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 8. Power BI Heat-Shaded Matrix Tables: AR Aging Summary & Unpaid Transactions */}
        <section className="pbi-grid-half">
          <div className="pbi-card">
            <div className="pbi-card__head">
              <div className="pbi-card__title-group">
                <h2 className="pbi-card__title">AR Aging Summary</h2>
                <span className="pbi-card__unit">in home currency</span>
              </div>
              {canSales && (
                <Link to={ROUTES.SALES} className="pbi-card__link">
                  Collect Dues →
                </Link>
              )}
            </div>

            {arAgingSummary.length === 0 ? (
              <div className="pbi-empty-state">✅ Zero unpaid customer invoices!</div>
            ) : (
              <div className="pbi-table-wrap">
                <table className="pbi-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th className="num">0-30 d</th>
                      <th className="num">31-60 d</th>
                      <th className="num">61-90 d</th>
                      <th className="num">91+ d</th>
                      <th className="num">Amount due</th>
                    </tr>
                  </thead>
                  <tbody>
                    {arAgingSummary.map((row) => (
                      <tr key={row.partyId}>
                        <td className="pbi-cell-party" title={row.partyName}>
                          {row.partyName}
                        </td>
                        <td
                          className={`num ${
                            Number(row.current0To30 || 0) > 0 ? "pbi-heat-c0" : ""
                          }`}
                        >
                          {formatNum(row.current0To30)}
                        </td>
                        <td
                          className={`num ${
                            Number(row.days31To60 || 0) > 0 ? "pbi-heat-c30" : ""
                          }`}
                        >
                          {formatNum(row.days31To60)}
                        </td>
                        <td
                          className={`num ${
                            Number(row.days61To90 || 0) > 0 ? "pbi-heat-c60" : ""
                          }`}
                        >
                          {formatNum(row.days61To90)}
                        </td>
                        <td
                          className={`num ${
                            Number(row.days91Plus || 0) > 0 ? "pbi-heat-c90" : ""
                          }`}
                        >
                          {formatNum(row.days91Plus)}
                        </td>
                        <td className={`num ${getDueHeatClass(row.totalDue, maxArDue)}`}>
                          {formatNum(row.totalDue)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="pbi-card">
            <div className="pbi-card__head">
              <div className="pbi-card__title-group">
                <h2 className="pbi-card__title">Unpaid transactions</h2>
                <span className="pbi-card__unit">in home currency</span>
              </div>
              <div className="pbi-seg">
                <button
                  type="button"
                  className={`pbi-seg-btn ${unpaidTab === "RECEIVABLES" ? "is-active" : ""}`}
                  onClick={() => setUnpaidTab("RECEIVABLES")}
                >
                  Receivables
                </button>
                <button
                  type="button"
                  className={`pbi-seg-btn ${unpaidTab === "PAYABLES" ? "is-active" : ""}`}
                  onClick={() => setUnpaidTab("PAYABLES")}
                >
                  Payables
                </button>
              </div>
            </div>

            {activeWatchList.length === 0 ? (
              <div className="pbi-empty-state">
                ✅ No unpaid {unpaidTab === "RECEIVABLES" ? "customer invoices" : "vendor bills"}!
              </div>
            ) : (
              <div className="pbi-table-wrap">
                <table className="pbi-table">
                  <thead>
                    <tr>
                      <th>{unpaidTab === "RECEIVABLES" ? "Customer" : "Supplier"}</th>
                      <th>No.</th>
                      <th>Contact / City</th>
                      <th>Date</th>
                      <th className="num">Age</th>
                      <th className="num">Amount due</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeWatchList.map((item) => (
                      <tr key={item.id}>
                        <td className="pbi-cell-party" title={item.partyName}>
                          {item.partyName}
                        </td>
                        <td>{item.documentNumber}</td>
                        <td className="pbi-cell-party">{item.contactName || "—"}</td>
                        <td>{formatDate(item.documentDate)}</td>
                        <td className="num">{item.daysPending}d</td>
                        <td
                          className={`num ${getDueHeatClass(
                            item.outstandingAmount,
                            maxWatchDue
                          )}`}
                        >
                          {formatNum(item.outstandingAmount)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* 9. Inventory Reorder Alerts + Recent ERP Activity */}
        <section className="pbi-grid-half">
          <div className="pbi-card">
            <div className="pbi-card__head">
              <div className="pbi-card__title-group">
                <h2 className="pbi-card__title">⚠️ Inventory &amp; Reorder Alerts</h2>
                <span className="pbi-card__unit">
                  {kpis.outOfStockCount || 0} out &bull; {kpis.lowStockCount || 0} low stock
                </span>
              </div>
              {canStock && (
                <Link to={ROUTES.STOCK} className="pbi-card__link">
                  Stock Ledger →
                </Link>
              )}
            </div>

            {lowStockAlerts.length === 0 ? (
              <div className="pbi-empty-state">✅ All active products are comfortably stocked.</div>
            ) : (
              <div className="pbi-mini-list">
                {lowStockAlerts.map((item) => (
                  <div key={item.productId} className="pbi-mini-row">
                    <div className="pbi-mini-info">
                      <strong title={item.productName}>{item.productName}</strong>
                      <small>
                        {item.productCode} &bull; Reorder Target:{" "}
                        {formatQty(
                          Math.max(
                            Number(item.minimumStock || 0),
                            Number(item.reorderLevel || 0)
                          )
                        )}{" "}
                        {item.unitShortCode}
                      </small>
                    </div>
                    <span
                      className={`pbi-pill ${
                        item.severity === "OUT_OF_STOCK" ? "pbi-pill--rose" : "pbi-pill--amber"
                      }`}
                    >
                      {formatQty(item.currentStock)} {item.unitShortCode}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="pbi-card">
            <div className="pbi-card__head">
              <div className="pbi-card__title-group">
                <h2 className="pbi-card__title">⚡ Recent ERP Activity</h2>
                <span className="pbi-card__unit">latest invoices, bills &amp; vouchers</span>
              </div>
            </div>

            {recentActivities.length === 0 ? (
              <div className="pbi-empty-state">No recent transactions recorded.</div>
            ) : (
              <div className="pbi-mini-list">
                {recentActivities.slice(0, 7).map((act) => {
                  const meta = getModuleMeta(act.module);
                  return (
                    <div key={`${act.module}-${act.id}`} className="pbi-mini-row">
                      <div className="pbi-mini-info">
                        <strong title={act.partyName}>
                          {meta.icon} {act.referenceNumber} &bull; {act.partyName}
                        </strong>
                        <small>{formatDate(act.activityDate)}</small>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <span className={`pbi-pill ${meta.cls}`}>{meta.label}</span>
                        <strong className={act.direction === "IN" ? "text-emerald" : "text-blue"}>
                          {formatInr(act.amount)}
                        </strong>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
