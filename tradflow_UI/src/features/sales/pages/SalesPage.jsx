import { useState, useEffect } from "react";
import Button from "../../../components/common/Button/Button";
import ErrorMessage from "../../../components/common/ErrorMessage/ErrorMessage";
import Loader from "../../../components/common/Loader/Loader";
import { useActiveCompany } from "../../../hooks/useActiveCompany";
import {
  useGetSalesQuery,
  useGetCustomersQuery,
  useCreateSaleMutation,
  useUpdateSaleMutation,
  useCancelSaleMutation,
} from "../salesApi";
import { useGetProductsQuery } from "../../products/productsApi";
import SaleDialog from "../components/SaleDialog";
import SaleInvoiceViewDialog from "../components/SaleInvoiceViewDialog";
import SaleInvoicePdfDialog from "../components/SaleInvoicePdfDialog";
import SaleEmailDialog from "../components/SaleEmailDialog";
import TransactionDialog from "../../finance/components/TransactionDialog";
import "../sales.css";

export default function SalesPage() {
  const { activeCompany } = useActiveCompany();
  const [activeTab, setActiveTab] = useState("ALL"); // ALL, GST, NON_GST
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createDefaults, setCreateDefaults] = useState({ transactionType: null, isTemporary: false });
  const [editingSale, setEditingSale] = useState(null);
  const [selectedSale, setSelectedSale] = useState(null);
  const [pdfSale, setPdfSale] = useState(null);
  const [emailSale, setEmailSale] = useState(null);
  const [paymentModalSale, setPaymentModalSale] = useState(null);
  const [actionMenu, setActionMenu] = useState(null); // { sale, top, left }

  // Auto-close floating action menu on window click or scroll
  useEffect(() => {
    const handleClose = () => setActionMenu(null);
    window.addEventListener("click", handleClose);
    window.addEventListener("scroll", handleClose, true);
    return () => {
      window.removeEventListener("click", handleClose);
      window.removeEventListener("scroll", handleClose, true);
    };
  }, []);

  const handleToggleMenu = (e, sale) => {
    e.stopPropagation();
    if (actionMenu?.sale?.id === sale.id) {
      setActionMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 165;
    const menuHeight = 190;
    let left = rect.right - menuWidth;
    if (left < 10) left = 10;
    let top = rect.bottom + 4;
    if (top + menuHeight > window.innerHeight) {
      top = rect.top - menuHeight - 4;
    }
    setActionMenu({ sale, top, left });
  };

  // Queries
  const { data: customers = [], refetch: refetchCustomers } = useGetCustomersQuery(activeCompany?.id, {
    skip: !activeCompany?.id,
  });

  const { data: productsData, refetch: refetchProducts } = useGetProductsQuery(
    { companyId: activeCompany?.id, page: 0, size: 300 },
    { skip: !activeCompany?.id }
  );
  const products = productsData?.records || [];

  const handleOpenCreateModal = (overrides = {}) => {
    resetCreateSale();
    refetchCustomers();
    refetchProducts();
    const defaultType =
      overrides.transactionType !== undefined
        ? overrides.transactionType
        : activeTab === "NON_GST"
        ? "NON_GST"
        : activeTab === "GST"
        ? "GST"
        : null;
    const defaultTemp =
      overrides.isTemporary !== undefined ? overrides.isTemporary : activeTab === "TEMPORARY";
    setCreateDefaults({ transactionType: defaultType, isTemporary: defaultTemp });
    setCreateModalOpen(true);
  };

  const queryIsTemporary =
    activeTab === "TEMPORARY" ? true : activeTab === "ALL_WITH_TEMP" ? null : false;
  const queryTransactionType =
    activeTab === "GST" || activeTab === "NON_GST" ? activeTab : "";

  const { data, isLoading, isFetching, error, refetch } = useGetSalesQuery(
    {
      companyId: activeCompany?.id,
      transactionType: queryTransactionType,
      isTemporary: queryIsTemporary,
      status: statusFilter,
      search: search.trim(),
      page: Math.max(page - 1, 0),
      size: pageSize,
    },
    { skip: !activeCompany?.id, refetchOnMountOrArgChange: true }
  );

  const [createSale, { isLoading: isCreating, error: createError, reset: resetCreateSale }] = useCreateSaleMutation();
  const [updateSale, { isLoading: isUpdating, error: updateError, reset: resetUpdateSale }] = useUpdateSaleMutation();
  const [cancelSale, { isLoading: isCancelling }] = useCancelSaleMutation();

  const sales = data?.records || [];
  const totalCount = data?.totalCount || 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const startIndex = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(page * pageSize, totalCount);

  const renderPaginationButtons = () => {
    const pages = [];
    let startPage = Math.max(1, page - 2);
    let endPage = Math.min(totalPages, page + 2);

    if (startPage > 1) {
      pages.push(1);
      if (startPage > 2) pages.push("...");
    }

    for (let pNum = startPage; pNum <= endPage; pNum++) {
      pages.push(pNum);
    }

    if (endPage < totalPages) {
      if (endPage < totalPages - 1) pages.push("...");
      pages.push(totalPages);
    }

    return pages.map((pNum, idx) =>
      pNum === "..." ? (
        <span key={`dots-${idx}`} style={{ padding: "0 4px", color: "#94a3b8", fontSize: "11px" }}>
          ...
        </span>
      ) : (
        <button
          key={pNum}
          type="button"
          className={`btn-pagination-page ${page === pNum ? "btn-pagination-page--active" : ""}`}
          onClick={() => setPage(pNum)}
        >
          {pNum}
        </button>
      )
    );
  };

  // Real vs Temporary sales separation
  const realSales = sales.filter((s) => !s.isTemporary);
  const tempSales = sales.filter((s) => Boolean(s.isTemporary));

  // Totals calculations - REAL DATA ONLY (Excludes Temporary / Proforma Invoices)
  const totalVolume = realSales.reduce((sum, s) => sum + Number(s.grandTotal || 0), 0);
  const gstSalesList = realSales.filter((s) => s.transactionType === "GST");
  const nonGstSalesList = realSales.filter((s) => s.transactionType === "NON_GST");
  const gstSalesVolume = gstSalesList.reduce((sum, s) => sum + Number(s.grandTotal || 0), 0);
  const nonGstSalesVolume = nonGstSalesList.reduce((sum, s) => sum + Number(s.grandTotal || 0), 0);
  const totalGstCollected = realSales.reduce(
    (sum, s) =>
      sum +
      (s.totalTaxAmount !== undefined
        ? Number(s.totalTaxAmount)
        : Number(s.cgstAmount || 0) + Number(s.sgstAmount || 0) + Number(s.igstAmount || 0)),
    0
  );
  const totalOutstanding = realSales.reduce(
    (sum, s) =>
      sum +
      Number(s.outstandingAmount !== undefined ? s.outstandingAmount : s.balanceAmount || 0),
    0
  );

  // Off-record Temporary / Proforma metrics
  const tempSalesVolume = tempSales.reduce((sum, s) => sum + Number(s.grandTotal || 0), 0);

  const formatINR = (val) =>
    `₹${Number(val || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const handleSaveSale = async (payload, saleId) => {
    try {
      if (saleId) {
        await updateSale({
          id: saleId,
          ...payload,
          companyId: activeCompany?.id,
        }).unwrap();
        setEditingSale(null);
      } else {
        await createSale({
          ...payload,
          companyId: activeCompany?.id,
        }).unwrap();
        setCreateModalOpen(false);
        setPage(1);
        setSearch("");
        setStatusFilter("");
        if (payload.isTemporary) {
          setActiveTab("TEMPORARY");
        } else if (activeTab === "TEMPORARY") {
          setActiveTab("ALL");
        } else if (activeTab === "GST" && payload.transactionType === "NON_GST") {
          setActiveTab("NON_GST");
        } else if (activeTab === "NON_GST" && payload.transactionType === "GST") {
          setActiveTab("GST");
        }
      }
      refetch();
    } catch {
      // Error handled by mutation state
    }
  };

  const handleCancelSale = async (sale) => {
    const invoiceNum = sale.invoiceNumber || sale.saleNumber;
    const totalUnits = sale.items?.reduce((s, it) => s + Number(it.quantity || 0), 0) || "all";
    const promptMsg = sale.isTemporary
      ? `Cancel Proforma/Temporary invoice "${invoiceNum}"?\n\n(Note: As this is a temporary mock invoice, no stock restoration will occur.)\n\nEnter cancellation reason:`
      : `Cancel sales invoice "${invoiceNum}"?\n\nThis will automatically restore ${totalUnits} PCS of stock back into inventory.\n\nEnter cancellation reason:`;
    const reason = window.prompt(promptMsg);
    if (reason === null) return;

    try {
      await cancelSale({ id: sale.id, reason: reason || "Cancelled by user" }).unwrap();
      setSelectedSale(null);
      refetch();
    } catch (err) {
      alert(err?.data?.message || "Failed to cancel sale");
    }
  };

  return (
    <div className="sales-page">
      {/* Executive Header Banner (Ultra-Compact) */}
      <div className="sales-header-banner">
        <div className="sales-header-banner__left">
          <div className="sales-header-title-row">
            <span className="sales-header-chip">
              <span className="live-dot" />
              <span>OUTWARD BILLING</span>
            </span>
            <h1 className="sales-header-banner__title">Sales &amp; Outward Invoicing</h1>
          </div>
          <p className="sales-header-banner__desc">
            Dual-channel GST tax invoicing &amp; Non-GST commercial billing with automatic real-time stock reduction
          </p>
        </div>
        <div className="sales-header-banner__actions" style={{ display: "flex", alignItems: "center", gap: "8px" }}>
          <button
            type="button"
            className="btn-create-nongst"
            onClick={() => handleOpenCreateModal({ transactionType: "NON_GST", isTemporary: false })}
            title="Create a Non-GST Commercial Bill of Supply (0% Tax, deducts stock)"
          >
            <span className="btn-icon">📄</span>
            <span>+ Non-GST Invoice</span>
          </button>
          <button
            type="button"
            className="btn-create-sale-glow"
            onClick={() => handleOpenCreateModal()}
          >
            <span className="btn-icon">🧾</span>
            <span>+ Create New Invoice</span>
          </button>
        </div>
      </div>

      {/* Modern KPI Cards Grid (Compact Small View) */}
      {activeTab === "TEMPORARY" ? (
        <div className="sales-kpi-grid">
          <div className="sales-kpi-card sales-kpi-card--slate">
            <div className="kpi-top">
              <span className="kpi-title">Proforma / Temp Sales</span>
              <span className="kpi-badge kpi-badge--temp">Off-the-Record</span>
            </div>
            <div className="kpi-bottom-row">
              <span className="kpi-value text-temp">{formatINR(tempSalesVolume)}</span>
              <span className="kpi-meta-inline">{totalCount} Mock Invoices</span>
            </div>
          </div>

          <div className="sales-kpi-card sales-kpi-card--emerald">
            <div className="kpi-top">
              <span className="kpi-title">Stock Deducted</span>
              <span className="kpi-badge kpi-badge--emerald">Zero Impact</span>
            </div>
            <div className="kpi-bottom-row">
              <span className="kpi-value text-emerald">0 PCS</span>
              <span className="kpi-meta-inline">Safe / Untouched</span>
            </div>
          </div>

          <div className="sales-kpi-card sales-kpi-card--indigo">
            <div className="kpi-top">
              <span className="kpi-title">Real Turnover Impact</span>
              <span className="kpi-badge kpi-badge--indigo">Isolated</span>
            </div>
            <div className="kpi-bottom-row">
              <span className="kpi-value text-indigo">₹0.00</span>
              <span className="kpi-meta-inline">Not in P&amp;L</span>
            </div>
          </div>

          <div className="sales-kpi-card sales-kpi-card--teal">
            <div className="kpi-top">
              <span className="kpi-title">Billing Type</span>
              <span className="kpi-badge kpi-badge--teal">Proforma / Quote</span>
            </div>
            <div className="kpi-bottom-row">
              <span className="kpi-value text-teal" style={{ fontSize: "14px", fontWeight: "600" }}>Temporary Billing</span>
              <span className="kpi-meta-inline">Client Estimates</span>
            </div>
          </div>

          <div className="sales-kpi-card sales-kpi-card--amber">
            <div className="kpi-top">
              <span className="kpi-title">Inventory Ledger</span>
              <span className="kpi-badge kpi-badge--emerald">Protected</span>
            </div>
            <div className="kpi-bottom-row">
              <span className="kpi-value text-emerald" style={{ fontSize: "14px", fontWeight: "600" }}>Real Ledger Clean</span>
              <span className="kpi-meta-inline">Zero Stock Pollution</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="sales-kpi-grid">
          <div className="sales-kpi-card sales-kpi-card--primary">
            <div className="kpi-top">
              <span className="kpi-title">Total Sales</span>
              <span className="kpi-badge kpi-badge--blue">All Real Channels</span>
            </div>
            <div className="kpi-bottom-row">
              <span className="kpi-value">{formatINR(totalVolume)}</span>
              <span className="kpi-meta-inline">{realSales.length} Invoices</span>
            </div>
          </div>

          <div className="sales-kpi-card sales-kpi-card--emerald">
            <div className="kpi-top">
              <span className="kpi-title">GST Tax Invoices</span>
              <span className="kpi-badge kpi-badge--emerald">Tax Invoices</span>
            </div>
            <div className="kpi-bottom-row">
              <span className="kpi-value text-emerald">{formatINR(gstSalesVolume)}</span>
              <span className="kpi-meta-inline">{gstSalesList.length} Active</span>
            </div>
          </div>

          <div className="sales-kpi-card sales-kpi-card--teal">
            <div className="kpi-top">
              <span className="kpi-title">Non-GST Commercial</span>
              <span className="kpi-badge kpi-badge--teal">Commercial</span>
            </div>
            <div className="kpi-bottom-row">
              <span className="kpi-value text-teal">{formatINR(nonGstSalesVolume)}</span>
              <span className="kpi-meta-inline">{nonGstSalesList.length} Orders</span>
            </div>
          </div>

          <div className="sales-kpi-card sales-kpi-card--indigo">
            <div className="kpi-top">
              <span className="kpi-title">GST Collected</span>
              <span className="kpi-badge kpi-badge--indigo">Tax Liability</span>
            </div>
            <div className="kpi-bottom-row">
              <span className="kpi-value text-indigo">{formatINR(totalGstCollected)}</span>
              <span className="kpi-meta-inline">Input/Output</span>
            </div>
          </div>

          <div className="sales-kpi-card sales-kpi-card--amber">
            <div className="kpi-top">
              <span className="kpi-title">Outstanding Receivables</span>
              <span className={`kpi-badge ${totalOutstanding > 0 ? "kpi-badge--rose" : "kpi-badge--emerald"}`}>
                {totalOutstanding > 0 ? "Pending Due" : "Settled"}
              </span>
            </div>
            <div className="kpi-bottom-row">
              <span className={`kpi-value ${totalOutstanding > 0 ? "text-rose" : "text-emerald"}`}>
                {formatINR(totalOutstanding)}
              </span>
              <span className="kpi-meta-inline">{totalOutstanding > 0 ? "Uncollected" : "Clean"}</span>
            </div>
          </div>
        </div>
      )}

      {/* Filter Tabs & Search Toolbar */}
      <div className="sales-toolbar-box">
        <div className="sales-tabs-segmented">
          <button
            type="button"
            className={`sales-tab-segment ${activeTab === "ALL" ? "active" : ""}`}
            onClick={() => {
              setActiveTab("ALL");
              setPage(1);
            }}
          >
            <span className="tab-icon">📊</span>
            <span>All Sales</span>
            <span className="tab-count">{activeTab === "ALL" ? totalCount : realSales.length}</span>
          </button>
          <button
            type="button"
            className={`sales-tab-segment ${activeTab === "GST" ? "active" : ""}`}
            onClick={() => {
              setActiveTab("GST");
              setPage(1);
            }}
          >
            <span className="tab-icon">🇮🇳</span>
            <span>GST Invoices</span>
            <span className="tab-count">{activeTab === "GST" ? totalCount : gstSalesList.length}</span>
          </button>
          <button
            type="button"
            className={`sales-tab-segment ${activeTab === "NON_GST" ? "active" : ""}`}
            onClick={() => {
              setActiveTab("NON_GST");
              setPage(1);
            }}
          >
            <span className="tab-icon">📄</span>
            <span>Non-GST</span>
            <span className="tab-count">{activeTab === "NON_GST" ? totalCount : nonGstSalesList.length}</span>
          </button>
          <button
            type="button"
            className={`sales-tab-segment sales-tab-segment--temp ${activeTab === "TEMPORARY" ? "active" : ""}`}
            onClick={() => {
              setActiveTab("TEMPORARY");
              setPage(1);
            }}
          >
            <span className="tab-icon">⏳</span>
            <span>Proforma / Temp</span>
            <span className="tab-count tab-count--temp">{activeTab === "TEMPORARY" ? totalCount : "Mock"}</span>
          </button>
        </div>

        <div className="sales-filters-row">
          <div className="sales-search-field">
            <span className="search-icon">🔍</span>
            <input
              type="text"
              placeholder="Search invoice, customer, GSTIN..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
            {search && (
              <button
                type="button"
                className="sales-search-clear"
                onClick={() => {
                  setSearch("");
                  setPage(1);
                }}
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
          </div>

          <select
            className="sales-filter-dropdown"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Statuses</option>
            <option value="COMPLETED">Completed</option>
            <option value="CONFIRMED">Confirmed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Main Content Area */}
      {error && <ErrorMessage message={error?.data?.message || "Failed to load sales data"} />}

      {/* Proforma / Temporary Invoices Notice Banner */}
      {activeTab === "TEMPORARY" && (
        <div className="sale-temp-alert-banner" style={{ margin: "0 0 12px 0", padding: "8px 14px" }}>
          <span className="temp-alert-icon">⚡</span>
          <div className="temp-alert-content">
            <strong>Viewing Proforma / Temporary Invoices (Off-The-Record)</strong>
            <p>
              These mock invoices are created for estimates, quotations, or temporary customer viewing. They do <u>NOT</u> deduct inventory stock from your warehouse and are <u>NOT</u> counted toward your actual revenue or GST liability.
            </p>
          </div>
        </div>
      )}

      {isLoading || (isFetching && sales.length === 0) ? (
        <Loader variant="table" columns={11} rows={8} label="Synchronizing sales invoices..." />
      ) : sales.length === 0 ? (
        <div className="sales-empty-card">
          <div className="empty-badge">{activeTab === "TEMPORARY" ? "⏳" : "🧾"}</div>
          <h3 className="empty-title">
            {activeTab === "TEMPORARY" ? "No Proforma / Temporary Invoices Found" : "No Sales Invoices Found"}
          </h3>
          <p className="empty-desc">
            {activeTab === "TEMPORARY"
              ? "You haven't created any temporary or proforma estimate invoices yet. When creating an invoice, choose the 'Proforma / Temporary' mode to create an off-the-record mock invoice with zero stock impact."
              : "Issue your first GST Tax Invoice or Non-GST commercial sale. When you create an invoice, stock is automatically reduced from your inventory and recorded in the movement audit ledger."}
          </p>

          <div className="empty-features-grid">
            <div className="feature-item">
              <span className="f-icon">{activeTab === "TEMPORARY" ? "🛡️" : "⚡"}</span>
              <div>
                <strong>{activeTab === "TEMPORARY" ? "Zero Inventory Deduction" : "Automatic Stock Reduction"}</strong>
                <small>{activeTab === "TEMPORARY" ? "Product warehouse stocks remain 100% untouched" : "Every sale deducts PCS from product current stock"}</small>
              </div>
            </div>
            <div className="feature-item">
              <span className="f-icon">{activeTab === "TEMPORARY" ? "📊" : "🇮🇳"}</span>
              <div>
                <strong>{activeTab === "TEMPORARY" ? "Clean Financial Accounts" : "Smart GST Calculation"}</strong>
                <small>{activeTab === "TEMPORARY" ? "Temporary invoices do not affect real sales revenue or tax filings" : "Auto intra-state (CGST+SGST) vs inter-state (IGST)"}</small>
              </div>
            </div>
            <div className="feature-item">
              <span className="f-icon">📋</span>
              <div>
                <strong>Full Audit Ledger</strong>
                <small>{activeTab === "TEMPORARY" ? "Audit ledger remains pristine and unpolluted" : "Cancellation restores stock and logs reverse movement"}</small>
              </div>
            </div>
          </div>

          <div className="empty-action-buttons" style={{ display: "flex", gap: "10px", justifyContent: "center", flexWrap: "wrap" }}>
            <button
              type="button"
              className="btn-empty-primary"
              onClick={() => handleOpenCreateModal()}
            >
              {activeTab === "TEMPORARY"
                ? "+ Create Proforma / Temp Invoice"
                : activeTab === "NON_GST"
                ? "+ Create Non-GST Invoice"
                : "+ Create First Sales Invoice"}
            </button>
            {activeTab !== "NON_GST" && activeTab !== "TEMPORARY" && (
              <button
                type="button"
                className="btn-create-nongst"
                style={{ padding: "0.55rem 1rem", fontSize: "0.84rem" }}
                onClick={() => handleOpenCreateModal({ transactionType: "NON_GST", isTemporary: false })}
              >
                + Create Non-GST Invoice
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="sales-table-card">
          <div className="table-responsive">
            <table className="sales-grid-table">
              <thead>
                <tr>
                  <th style={{ width: "96px" }}>Invoice #</th>
                  <th style={{ width: "84px" }}>Date</th>
                  <th style={{ width: "70px" }}>Type</th>
                  <th>Customer</th>
                  <th className="cell-num">Taxable</th>
                  <th className="cell-num">GST</th>
                  <th className="cell-num">Total</th>
                  <th className="cell-num">Paid</th>
                  <th className="cell-num">Due</th>
                  <th style={{ textAlign: "center", width: "92px" }}>Status</th>
                  <th className="col-actions" title="Actions">Action</th>
                </tr>
              </thead>
              <tbody>
                {sales.map((sale) => {
                  const isGst = sale.transactionType === "GST";
                  const invoiceNum = sale.invoiceNumber || sale.saleNumber;
                  const invoiceDt = sale.invoiceDate || sale.saleDate;
                  const taxAmt =
                    sale.totalTaxAmount !== undefined
                      ? sale.totalTaxAmount
                      : Number(sale.cgstAmount || 0) +
                        Number(sale.sgstAmount || 0) +
                        Number(sale.igstAmount || 0);
                  const dueAmt =
                    sale.outstandingAmount !== undefined
                      ? sale.outstandingAmount
                      : sale.balanceAmount;

                  const custName = sale.customerName || "Customer";
                  const custInit = custName[0]?.toUpperCase() || "C";

                  return (
                    <tr
                      key={sale.id}
                      className={`sales-grid-row ${sale.status === "CANCELLED" ? "row-cancelled" : ""}`}
                      onClick={() => setSelectedSale(sale)}
                      title="Click row to view full invoice"
                    >
                      <td style={{ whiteSpace: "nowrap" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                          <strong
                            className="invoice-num"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedSale(sale);
                            }}
                            title="View Invoice Details"
                          >
                            📄 {invoiceNum}
                          </strong>
                          {sale.isTemporary && (
                            <span className="badge-pill badge-pill--temp" title="Temporary / Proforma Invoice (No Stock Deduction)">
                              ⏳ Mock
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>{invoiceDt}</td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <div style={{ display: "flex", flexDirection: "column", gap: "3px" }}>
                          <span
                            className={`badge-pill ${
                              isGst ? "badge-pill--blue" : "badge-pill--teal"
                            }`}
                          >
                            {isGst ? "🇮🇳 GST" : "📄 Non-GST"}
                          </span>
                          {sale.isTemporary && (
                            <span className="badge-pill badge-pill--temp" style={{ fontSize: "10px", padding: "1px 6px" }}>
                              ⏳ Proforma
                            </span>
                          )}
                        </div>
                      </td>
                      <td style={{ whiteSpace: "nowrap" }}>
                        <div className="customer-avatar-cell" title={`${custName} (${sale.customerGstin || "Unregistered"})`}>
                          <span className="avatar-chip">{custInit}</span>
                          <div className="customer-info">
                            <strong>{custName}</strong>
                            {sale.customerGstin && (
                              <small>({sale.customerGstin})</small>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="cell-num" style={{ whiteSpace: "nowrap" }}>{formatINR(sale.taxableAmount)}</td>
                      <td className="cell-num" style={{ whiteSpace: "nowrap" }}>{formatINR(taxAmt)}</td>
                      <td className="cell-num font-bold text-primary" style={{ whiteSpace: "nowrap" }}>{formatINR(sale.grandTotal)}</td>
                      <td className="cell-num text-emerald" style={{ whiteSpace: "nowrap" }}>{formatINR(sale.paidAmount)}</td>
                      <td className="cell-num" style={{ whiteSpace: "nowrap" }}>
                        <span
                          className={
                            Number(dueAmt) > 0 ? "text-rose font-bold" : "text-muted"
                          }
                        >
                          {formatINR(dueAmt)}
                        </span>
                      </td>
                      <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                        <span
                          className={`status-badge status-badge--${
                            sale.status === "COMPLETED" || sale.status === "CONFIRMED"
                              ? "success"
                              : sale.status === "CANCELLED"
                              ? "danger"
                              : "warning"
                          }`}
                        >
                          <span className="status-dot" />
                          {sale.status}
                        </span>
                      </td>
                      <td className="col-actions" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className={`sales-action-btn ${actionMenu?.sale?.id === sale.id ? "sales-action-btn--active" : ""}`}
                          title="Invoice Actions"
                          onClick={(e) => handleToggleMenu(e, sale)}
                        >
                          ⋮
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Integrated Sales Pagination Footer */}
          <div className="sales-pagination">
            <div className="pagination-left">
              <span className="pagination-entries-info">
                Showing <strong style={{ color: "#0f172a" }}>{startIndex}</strong> to{" "}
                <strong style={{ color: "#0f172a" }}>{endIndex}</strong> of{" "}
                <strong style={{ color: "#0f172a" }}>{totalCount}</strong> invoices
              </span>
              <div className="pagination-pagesize-wrap">
                <span className="pagesize-label">Rows per page:</span>
                <select
                  className="pagination-pagesize-select"
                  value={pageSize}
                  onChange={(e) => {
                    setPageSize(Number(e.target.value));
                    setPage(1);
                  }}
                >
                  <option value={10}>10</option>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
              </div>
            </div>

            <div className="pagination-controls">
              <button
                type="button"
                className="btn-pagination-nav"
                disabled={page <= 1}
                onClick={() => setPage(1)}
                title="First Page"
              >
                «
              </button>
              <button
                type="button"
                className="btn-pagination-nav"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(p - 1, 1))}
                title="Previous Page"
              >
                ‹
              </button>

              {renderPaginationButtons()}

              <button
                type="button"
                className="btn-pagination-nav"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                title="Next Page"
              >
                ›
              </button>
              <button
                type="button"
                className="btn-pagination-nav"
                disabled={page >= totalPages}
                onClick={() => setPage(totalPages)}
                title="Last Page"
              >
                »
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Dialog */}
      {(createModalOpen || editingSale) && (
        <SaleDialog
          editSale={editingSale}
          defaultTransactionType={createDefaults.transactionType}
          defaultIsTemporary={createDefaults.isTemporary}
          onClose={() => {
            setCreateModalOpen(false);
            setEditingSale(null);
          }}
          onSave={handleSaveSale}
          isLoading={isCreating || isUpdating}
          error={createError || updateError}
          customers={customers}
          products={products}
          company={activeCompany}
          onRefreshData={() => {
            refetchCustomers();
            refetchProducts();
          }}
        />
      )}

      {/* View Dialog */}
      {selectedSale && (
        <SaleInvoiceViewDialog
          sale={selectedSale}
          onClose={() => setSelectedSale(null)}
          onEditSale={(sale) => {
            setSelectedSale(null);
            setEditingSale(sale);
          }}
          onCancelSale={handleCancelSale}
          isCancelling={isCancelling}
          onOpenPdf={(sale) => {
            setSelectedSale(null);
            setPdfSale(sale);
          }}
        />
      )}

      {/* Printable / Downloadable Tax Invoice PDF Dialog */}
      {pdfSale && (
        <SaleInvoicePdfDialog
          sale={pdfSale}
          onClose={() => setPdfSale(null)}
        />
      )}

      {/* Email Invoice Dialog */}
      {emailSale && (
        <SaleEmailDialog
          sale={emailSale}
          customers={customers}
          activeCompany={activeCompany}
          onClose={() => setEmailSale(null)}
        />
      )}

      {/* Direct Finance Receive Payment Dialog */}
      {paymentModalSale && (
        <TransactionDialog
          isOpen={Boolean(paymentModalSale)}
          onClose={() => {
            setPaymentModalSale(null);
            refetch();
          }}
          companyId={activeCompany?.id}
          initialType="RECEIPT"
          initialInvoice={paymentModalSale}
        />
      )}

      {/* Floating 3-Dots Action Menu */}
      {actionMenu && (
        <div
          className="sales-action-menu"
          style={{ top: `${actionMenu.top}px`, left: `${actionMenu.left}px` }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            className="sales-action-item"
            onClick={() => {
              const s = actionMenu.sale;
              setActionMenu(null);
              setSelectedSale(s);
            }}
          >
            <span>👁</span>
            <span>View Invoice</span>
          </button>

          <button
            type="button"
            className="sales-action-item sales-action-item--print"
            onClick={() => {
              const s = actionMenu.sale;
              setActionMenu(null);
              setPdfSale(s);
            }}
          >
            <span>🖨️</span>
            <span>Print / PDF Format</span>
          </button>

          <button
            type="button"
            className="sales-action-item sales-action-item--email"
            onClick={() => {
              const s = actionMenu.sale;
              setActionMenu(null);
              setEmailSale(s);
            }}
          >
            <span>✉️</span>
            <span>Email Invoice</span>
          </button>

          {actionMenu.sale.status !== "CANCELLED" &&
            Number(actionMenu.sale.outstandingAmount ?? actionMenu.sale.balanceAmount ?? 0) > 0 && (
              <button
                type="button"
                className="sales-action-item sales-action-item--receive"
                onClick={() => {
                  const s = actionMenu.sale;
                  setActionMenu(null);
                  setPaymentModalSale(s);
                }}
              >
                <span>💳</span>
                <span>Receive Payment</span>
              </button>
            )}

          {actionMenu.sale.status !== "CANCELLED" && (
            <button
              type="button"
              className="sales-action-item sales-action-item--edit"
              onClick={() => {
                const s = actionMenu.sale;
                setActionMenu(null);
                resetUpdateSale();
                refetchCustomers();
                refetchProducts();
                setEditingSale(s);
              }}
            >
              <span>✏️</span>
              <span>Edit Invoice</span>
            </button>
          )}

          {actionMenu.sale.status !== "CANCELLED" && (
            <button
              type="button"
              className="sales-action-item sales-action-item--cancel"
              onClick={() => {
                const s = actionMenu.sale;
                setActionMenu(null);
                handleCancelSale(s);
              }}
            >
              <span>✕</span>
              <span>Cancel Invoice</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
