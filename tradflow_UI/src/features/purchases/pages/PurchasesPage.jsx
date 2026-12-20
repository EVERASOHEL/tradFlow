import { useState, useEffect } from "react";
import { useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import Button from "../../../components/common/Button/Button";
import ErrorMessage from "../../../components/common/ErrorMessage/ErrorMessage";
import Loader from "../../../components/common/Loader/Loader";
import { useActiveCompany } from "../../../hooks/useActiveCompany";
import { useAuth } from "../../../hooks/useAuth";
import { ROUTES } from "../../../constants/route.constants";
import {
  useGetPurchasesQuery,
  useGetSupplierSummariesQuery,
  useCreatePurchaseMutation,
  useUpdatePurchaseMutation,
  useDeletePurchaseMutation,
  useGetSuppliersQuery,
  useGetImportsQuery,
} from "../purchasesApi";
import { productsApi, useGetProductsQuery } from "../../products/productsApi";
import PurchaseDialog from "../components/PurchaseDialog";
import PartyDialog from "../../parties/components/PartyDialog";
import TransactionDialog from "../../finance/components/TransactionDialog";
import "../purchases.css";

export default function PurchasesPage() {
  const dispatch = useDispatch();
  const { activeCompany } = useActiveCompany();
  const { user } = useAuth();
  const isAdmin = Array.isArray(user?.roles)
    ? user.roles.some((r) => String(r?.code || r?.name || r).toUpperCase().includes("ADMIN"))
    : false;

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [search, setSearch] = useState("");
  const [supplierFilter, setSupplierFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [activeTab, setActiveTab] = useState("INVOICES"); // "INVOICES" | "SUPPLIERS"
  const [supplierSearch, setSupplierSearch] = useState("");
  const [supplierCountryFilter, setSupplierCountryFilter] = useState("");
  const [initialSupplierId, setInitialSupplierId] = useState(null);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editingPurchase, setEditingPurchase] = useState(null);
  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState(null); // for viewing line items
  const [paymentModalPurchase, setPaymentModalPurchase] = useState(null);
  const [actionMenu, setActionMenu] = useState(null); // { purchase, top, left }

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

  const handleToggleMenu = (e, purchase) => {
    e.stopPropagation();
    if (actionMenu?.purchase?.id === purchase.id) {
      setActionMenu(null);
      return;
    }
    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 165;
    const menuHeight = 150;
    let left = rect.right - menuWidth;
    if (left < 10) left = 10;
    let top = rect.bottom + 4;
    if (top + menuHeight > window.innerHeight) {
      top = rect.top - menuHeight - 4;
    }
    setActionMenu({ purchase, top, left });
  };

  // Data queries
  const { data: suppliers = [] } = useGetSuppliersQuery(activeCompany?.id, {
    skip: !activeCompany?.id,
  });

  const {
    data: supplierSummaries = [],
    isLoading: isSummariesLoading,
    refetch: refetchSummaries,
  } = useGetSupplierSummariesQuery(activeCompany?.id, {
    skip: !activeCompany?.id,
  });

  const { data: importsData } = useGetImportsQuery(
    { companyId: activeCompany?.id, page: 0, size: 200 },
    { skip: !activeCompany?.id }
  );
  const importList = importsData?.records || [];

  const { data: productsData } = useGetProductsQuery(
    { companyId: activeCompany?.id, page: 0, size: 200 },
    { skip: !activeCompany?.id }
  );
  const productList = productsData?.records || [];

  const { data, isLoading, isFetching, error, refetch } = useGetPurchasesQuery(
    {
      companyId: activeCompany?.id,
      page: Math.max(page - 1, 0),
      size: pageSize,
      search: search.trim(),
      supplierId: supplierFilter,
      transactionType: typeFilter,
      status: statusFilter,
    },
    { skip: !activeCompany?.id }
  );

  const [createPurchase, createState] = useCreatePurchaseMutation();
  const [updatePurchase, updateState] = useUpdatePurchaseMutation();
  const [deletePurchase] = useDeletePurchaseMutation();

  const purchases = data?.records || [];
  const totalCount = data?.totalCount || 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const startIndex = totalCount > 0 ? (page - 1) * pageSize + 1 : 0;
  const endIndex = Math.min(page * pageSize, totalCount);

  const renderPageButtons = () => {
    const pageButtons = [];
    const maxButtons = 5;
    let startPage = Math.max(1, page - 2);
    let endPage = Math.min(totalPages, startPage + maxButtons - 1);

    if (endPage - startPage < maxButtons - 1) {
      startPage = Math.max(1, endPage - maxButtons + 1);
    }

    for (let pNum = startPage; pNum <= endPage; pNum++) {
      pageButtons.push(
        <button
          key={pNum}
          type="button"
          className={`btn-pagination-page ${page === pNum ? "btn-pagination-page--active" : ""}`}
          onClick={() => setPage(pNum)}
        >
          {pNum}
        </button>
      );
    }
    return pageButtons;
  };

  // Totals calculations
  const totalTaxable = purchases.reduce((sum, p) => sum + Number(p.taxableAmount || 0), 0);
  const totalTax = purchases.reduce(
    (sum, p) => sum + Number(p.cgstAmount || 0) + Number(p.sgstAmount || 0) + Number(p.igstAmount || 0),
    0
  );
  const totalGrand = purchases.reduce((sum, p) => sum + Number(p.grandTotal || 0), 0);
  const totalPaid = purchases.reduce((sum, p) => sum + Number(p.paidAmount || 0), 0);
  const totalBalance = Math.max(totalGrand - totalPaid, 0);

  const formatCurrency = (val) =>
    `₹${Number(val || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const handleSavePurchase = async (payload, purchaseId) => {
    try {
      if (purchaseId) {
        await updatePurchase({ id: purchaseId, ...payload }).unwrap();
        setEditingPurchase(null);
      } else {
        await createPurchase(payload).unwrap();
        setCreateModalOpen(false);
        setInitialSupplierId(null);
      }
      refetch();
      refetchSummaries();
      // Invalidate products cache so sales and inventory reflect updated stock immediately
      dispatch(productsApi.util.invalidateTags([{ type: "Product", id: "LIST" }]));
    } catch {
      // Handled by mutation / dialog
    }
  };

  const handleDelete = async (p) => {
    if (window.confirm(`Delete purchase invoice "${p.purchaseNumber}"? This will also automatically reverse and deduct stock from warehouse inventory.`)) {
      try {
        await deletePurchase(p.id).unwrap();
        refetch();
        refetchSummaries();
        dispatch(productsApi.util.invalidateTags([{ type: "Product", id: "LIST" }]));
      } catch (err) {
        alert(err?.data?.message || "Failed to delete purchase invoice");
      }
    }
  };

  const handleViewSupplierInvoices = (sId) => {
    setSupplierFilter(sId);
    setPage(1);
    setActiveTab("INVOICES");
  };

  const handleNewPurchaseForSupplier = (sId) => {
    setInitialSupplierId(sId);
    setCreateModalOpen(true);
  };

  const activeSupplierObj = suppliers.find((s) => s.id === supplierFilter);

  const filteredSuppliers = supplierSummaries.filter((s) => {
    const matchSearch =
      !supplierSearch.trim() ||
      (s.supplierName && s.supplierName.toLowerCase().includes(supplierSearch.toLowerCase())) ||
      (s.contactPerson && s.contactPerson.toLowerCase().includes(supplierSearch.toLowerCase())) ||
      (s.phone && s.phone.includes(supplierSearch)) ||
      (s.gstin && s.gstin.toLowerCase().includes(supplierSearch.toLowerCase()));
    const matchCountry =
      !supplierCountryFilter ||
      (s.country && s.country.toLowerCase() === supplierCountryFilter.toLowerCase());
    return matchSearch && matchCountry;
  });

  return (
    <div className="purchase-page">
      {/* Executive Header Banner */}
      <div className="purchase-header-banner">
        <div className="purchase-header-banner__left">
          <div className="purchase-header-chip">
            <span className="live-dot-amber" /> PURCHASES, SUPPLIERS &amp; INVENTORY INFLOW
          </div>
          <h1 className="purchase-header-banner__title">Purchase Invoices &amp; Supplier Accounts</h1>
          <p className="purchase-header-banner__desc">
            Supplier-wise purchase history, international import shipments (LCL &amp; FCL), GST input claims, and automated warehouse inventory inflow
          </p>
        </div>
        <div className="purchase-header-banner__actions">
          <Link to={ROUTES.PARTIES} className="btn-suppliers-link" title="Open Global Suppliers Directory">
            <span>👥</span>
            <span>Suppliers</span>
          </Link>
          {isAdmin && (
            <button
              type="button"
              className="btn-suppliers-link"
              onClick={() => setSupplierModalOpen(true)}
            >
              <span>+ Add Supplier</span>
            </button>
          )}
          <Link to={ROUTES.IMPORTS} className="btn-imports-link">
            <span>🚢</span>
            <span>Import Shipments</span>
          </Link>
          <button
            type="button"
            className="btn-record-purchase-glow"
            onClick={() => {
              setInitialSupplierId(null);
              setCreateModalOpen(true);
            }}
            disabled={!activeCompany}
          >
            <span>+</span>
            <span>Record Purchase</span>
          </button>
        </div>
      </div>

      {!activeCompany && (
        <div className="product-global-notice">
          <span>ℹ Please select an active company workspace from the top bar to record and view purchases.</span>
        </div>
      )}

      {/* Compact KPI Cards Strip */}
      <div className="purchase-kpi-grid">
        <div className="purchase-kpi-card" style={{ borderLeft: "3px solid #2563eb" }}>
          <span className="kpi-label">Invoices</span>
          <div className="kpi-bottom-row">
            <span className="kpi-val">{totalCount}</span>
            <span className="kpi-sub">Vouchers</span>
          </div>
        </div>

        <div className="purchase-kpi-card" style={{ borderLeft: "3px solid #0f766e" }}>
          <span className="kpi-label">Taxable Value</span>
          <div className="kpi-bottom-row">
            <span className="kpi-val" style={{ color: "#0f766e" }}>{formatCurrency(totalTaxable)}</span>
            <span className="kpi-sub">Excl. GST</span>
          </div>
        </div>

        <div className="purchase-kpi-card" style={{ borderLeft: "3px solid #7c3aed" }}>
          <span className="kpi-label">GST Input</span>
          <div className="kpi-bottom-row">
            <span className="kpi-val" style={{ color: "#7c3aed" }}>{formatCurrency(totalTax)}</span>
            <span className="kpi-sub">C+S+I Tax</span>
          </div>
        </div>

        <div className="purchase-kpi-card" style={{ borderLeft: "3px solid #059669" }}>
          <span className="kpi-label">Grand Billed</span>
          <div className="kpi-bottom-row">
            <span className="kpi-val" style={{ color: "#059669" }}>{formatCurrency(totalGrand)}</span>
            <span className="kpi-sub">Total Value</span>
          </div>
        </div>

        <div className="purchase-kpi-card" style={{ borderLeft: "3px solid #dc2626" }}>
          <span className="kpi-label">Payable Due</span>
          <div className="kpi-bottom-row">
            <span className="kpi-val" style={{ color: totalBalance > 0 ? "#dc2626" : "#059669" }}>
              {formatCurrency(totalBalance)}
            </span>
            <span className="kpi-sub">Pending</span>
          </div>
        </div>
      </div>

      {/* Unified Single-Row Tabs + Filter Toolbar */}
      <div className="purchase-toolbar">
        <div className="purchase-tabs-segmented">
          <button
            type="button"
            className={`purchase-tab-segment ${activeTab === "INVOICES" ? "active" : ""}`}
            onClick={() => setActiveTab("INVOICES")}
          >
            <span className="tab-icon">📑</span>
            <span>Invoices</span>
            <span className="tab-count">{totalCount}</span>
          </button>
          <button
            type="button"
            className={`purchase-tab-segment ${activeTab === "SUPPLIERS" ? "active" : ""}`}
            onClick={() => setActiveTab("SUPPLIERS")}
          >
            <span className="tab-icon">👥</span>
            <span>Supplier Ledgers</span>
            <span className="tab-count">{supplierSummaries.length}</span>
          </button>
        </div>

        {activeTab === "SUPPLIERS" ? (
          <div className="purchase-toolbar__right">
            <div className="product-search-box">
              <span className="search-icon" aria-hidden="true">🔍</span>
              <input
                className="product-search-input"
                placeholder="Search supplier, contact, GST..."
                value={supplierSearch}
                onChange={(e) => setSupplierSearch(e.target.value)}
              />
              {supplierSearch && (
                <button type="button" className="search-clear-btn" onClick={() => setSupplierSearch("")}>×</button>
              )}
            </div>

            <select
              className="product-select-filter"
              value={supplierCountryFilter}
              onChange={(e) => setSupplierCountryFilter(e.target.value)}
            >
              <option value="">All Regions</option>
              <option value="China">🇨🇳 China Factories</option>
              <option value="India">🇮🇳 Domestic</option>
            </select>
            <span className="product-count-badge">{filteredSuppliers.length}</span>
          </div>
        ) : (
          <div className="purchase-toolbar__right">
            <div className="product-search-box">
              <span className="search-icon" aria-hidden="true">🔍</span>
              <input
                className="product-search-input"
                placeholder="Search invoice, bill, remarks..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
              />
              {search && (
                <button
                  type="button"
                  className="search-clear-btn"
                  onClick={() => {
                    setSearch("");
                    setPage(1);
                  }}
                >
                  ×
                </button>
              )}
            </div>

            <select
              className="product-select-filter"
              value={supplierFilter}
              onChange={(e) => {
                setSupplierFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Suppliers</option>
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.tradeName || s.partyName}
                </option>
              ))}
            </select>

            <select
              className="product-select-filter"
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Types</option>
              <option value="GST">GST</option>
              <option value="NON_GST">NON-GST</option>
            </select>

            <select
              className="product-select-filter"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Status</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="DRAFT">Draft</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
            <span className="product-count-badge">{totalCount}</span>
          </div>
        )}
      </div>

      {activeTab === "SUPPLIERS" ? (
        /* ========================================================
           TAB 2: SUPPLIER-WISE PURCHASE HISTORY & STATEMENTS
           ======================================================== */
        <div className="purchase-suppliers-panel">

          {isSummariesLoading ? (
            <div style={{ textAlign: "center", padding: "40px 0" }}>
              <Loader size="md" />
              <p style={{ marginTop: 8, color: "#64748b", fontSize: 13 }}>Loading supplier history summaries...</p>
            </div>
          ) : filteredSuppliers.length === 0 ? (
            <div style={{ textAlign: "center", padding: "40px 20px", background: "#ffffff", border: "1px dashed #cbd5e1", borderRadius: 8 }}>
              <span style={{ fontSize: "2rem" }}>👥</span>
              <h3 style={{ margin: "8px 0 4px", fontSize: "1rem", color: "#0f172a" }}>No Suppliers Found</h3>
              <p style={{ margin: 0, color: "#64748b", fontSize: "0.8rem" }}>Suppliers will appear here once registered or when purchase invoices are recorded.</p>
            </div>
          ) : (
            <div className="supplier-history-grid">
              {filteredSuppliers.map((s) => {
                const isChina = s.country?.toLowerCase() === "china";
                const outstanding = Number(s.outstandingDueInr || 0);
                const hasDue = outstanding > 0;

                return (
                  <div key={s.supplierId} className="supplier-history-card">
                    <div className="supplier-card-header">
                      <div className="supplier-brand-row">
                        <div className="supplier-avatar-chip">
                          {(s.supplierName || "S").charAt(0).toUpperCase()}
                        </div>
                        <div className="supplier-info-main">
                          <strong>{s.supplierName}</strong>
                          <small>
                            {s.contactPerson ? `👤 ${s.contactPerson}` : ""}
                            {s.phone ? ` • 📞 ${s.phone}` : ""}
                          </small>
                          {s.gstin && <small style={{ fontFamily: "monospace", color: "#0284c7" }}>GSTIN: {s.gstin}</small>}
                        </div>
                      </div>
                      <span className={`supplier-country-badge ${isChina ? "supplier-country-badge--china" : "supplier-country-badge--india"}`}>
                        {isChina ? "🇨🇳 China" : "🇮🇳 Domestic"}
                      </span>
                    </div>

                    {/* KPI Strip */}
                    <div className="supplier-kpi-strip">
                      <div className="supplier-kpi-item">
                        <span className="label">Invoices</span>
                        <span className="val">{s.totalInvoices} Bills</span>
                      </div>
                      <div className="supplier-kpi-item">
                        <span className="label">Total Billed</span>
                        <span className="val text-primary">{formatCurrency(s.totalPurchasedInr)}</span>
                        {isChina && Number(s.totalPurchasedRmb || 0) > 0 && (
                          <small style={{ color: "#d97706", fontSize: "0.65rem", fontWeight: 700 }}>
                            ¥{Number(s.totalPurchasedRmb).toLocaleString("zh-CN", { minimumFractionDigits: 2 })}
                          </small>
                        )}
                      </div>
                      <div className="supplier-kpi-item">
                        <span className="label">Volume</span>
                        <span className="val">{s.totalBoxes || 0} Boxes</span>
                        {Number(s.totalCbm || 0) > 0 && (
                          <small style={{ color: "#64748b", fontSize: "0.65rem" }}>
                            {Number(s.totalCbm).toFixed(3)} CBM
                          </small>
                        )}
                      </div>
                    </div>

                    {/* Payable Row */}
                    <div className="supplier-payable-row">
                      <span>
                        Paid: <strong style={{ color: "#16a34a" }}>{formatCurrency(s.totalPaidInr)}</strong>
                      </span>
                      <span>
                        Due:{" "}
                        <strong className="outstanding-val" style={{ color: hasDue ? "#dc2626" : "#16a34a" }}>
                          {hasDue ? formatCurrency(outstanding) : "✓ Settled"}
                        </strong>
                      </span>
                    </div>

                    {s.lastPurchaseDate && (
                      <div style={{ fontSize: "0.7rem", color: "#64748b" }}>
                        🕒 Last purchase: <strong>{s.lastPurchaseDate}</strong>
                      </div>
                    )}

                    {/* Actions */}
                    <div className="supplier-actions-row">
                      <button
                        type="button"
                        className="btn-view-supplier-invoices"
                        onClick={() => handleViewSupplierInvoices(s.supplierId)}
                      >
                        <span>📜</span>
                        <span>View Invoices ({s.totalInvoices})</span>
                      </button>
                      <button
                        type="button"
                        className="btn-new-purchase-for-supplier"
                        onClick={() => handleNewPurchaseForSupplier(s.supplierId)}
                      >
                        <span>+</span>
                        <span>New Purchase</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        /* ========================================================
           TAB 1: ALL PURCHASE INVOICES
           ======================================================== */
        <div className="purchase-invoices-panel">
          {/* Active Supplier Filter Banner */}
          {activeSupplierObj && (
            <div className="active-supplier-filter-chip">
              <span>
                🔍 Filtered by Supplier: <strong>{activeSupplierObj.tradeName || activeSupplierObj.partyName}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setSupplierFilter("");
                  setPage(1);
                }}
                title="Show all suppliers"
              >
                ✕ (Clear)
              </button>
            </div>
          )}

      {error && (
        <ErrorMessage style={{ marginBottom: "12px" }}>
          {error?.data?.message || error?.error || "Error loading purchases."}
        </ErrorMessage>
      )}

      {/* Main Purchases Table */}
      <div className="product-table-wrapper">
        <table className="product-table">
          <thead>
            <tr>
              <th style={{ width: "96px" }}>Invoice #</th>
              <th style={{ width: "84px" }}>Date</th>
              <th>Supplier</th>
              <th>Items</th>
              <th>Type</th>
              <th style={{ textAlign: "right" }}>Taxable</th>
              <th style={{ textAlign: "right" }}>GST Tax</th>
              <th style={{ textAlign: "right" }}>Grand Total</th>
              <th style={{ textAlign: "right" }}>Balance</th>
              <th>Import Ref</th>
              <th>Status</th>
              <th style={{ width: "48px", textAlign: "center" }} title="Actions">Action</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <Loader variant="rows" columns={12} rows={7} />
            ) : purchases.length === 0 ? (
              <tr>
                <td colSpan={12} className="product-empty-row">
                  No purchase invoices found matching your criteria.
                </td>
              </tr>
            ) : (
              purchases.map((p) => {
                const due = Math.max(Number(p.grandTotal || 0) - Number(p.paidAmount || 0), 0);
                const taxSum = Number(p.cgstAmount || 0) + Number(p.sgstAmount || 0) + Number(p.igstAmount || 0);
                const isPaid = due <= 0;
                const isPartial = !isPaid && Number(p.paidAmount || 0) > 0;

                return (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedInvoice(p)}
                    style={{ cursor: "pointer" }}
                    title="Click row to view purchase invoice items"
                  >
                    <td style={{ whiteSpace: "nowrap" }}>
                      <strong style={{ color: "#0f172a", fontFamily: "monospace", fontSize: "11.5px" }}>
                        {p.purchaseNumber}
                      </strong>
                      {p.supplierInvoiceNumber && (
                        <span style={{ fontSize: "10px", color: "#64748b", marginLeft: "4px" }} title="Supplier Bill Number">
                          ({p.supplierInvoiceNumber})
                        </span>
                      )}
                    </td>
                    <td style={{ whiteSpace: "nowrap", fontSize: "11px", color: "#475569" }}>
                      {p.purchaseDate}
                    </td>
                    <td style={{ maxWidth: "120px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }} title={p.supplierName || ""}>
                      <span style={{ fontWeight: 600, color: "#1e293b", fontSize: "11.5px" }}>
                        {p.supplierName || "—"}
                      </span>
                      {p.supplierCountry && p.supplierCountry !== "India" && (
                        <span
                          style={{
                            fontSize: "9px",
                            fontWeight: 700,
                            color: "#b45309",
                            background: "#fffbeb",
                            border: "1px solid #fde68a",
                            padding: "0 4px",
                            borderRadius: "3px",
                            marginLeft: "4px",
                            display: "inline-block",
                          }}
                        >
                          🌐 {p.supplierCountry}
                        </span>
                      )}
                    </td>
                    {/* Purchased Products / Items Cell - Compact single row with popover/tooltip */}
                    <td style={{ maxWidth: "148px" }}>
                      {p.items && p.items.length > 0 ? (
                        <div
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            maxWidth: "100%",
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                          title={p.items
                            .map((it) => `${it.quantity || 0} PCS • ${it.productName || it.productCode || "Product"}`)
                            .join("\n")}
                        >
                          <span
                            style={{
                              fontSize: "9.5px",
                              fontWeight: 700,
                              background: "#eff6ff",
                              color: "#1d4ed8",
                              border: "1px solid #bfdbfe",
                              padding: "1px 5px",
                              borderRadius: "3px",
                              flexShrink: 0,
                            }}
                          >
                            {p.items[0].quantity} PCS
                          </span>
                          <span
                            style={{
                              fontWeight: 600,
                              color: "#1e293b",
                              fontSize: "11.5px",
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {p.items[0].productName || p.items[0].productCode || "Product"}
                          </span>
                          {p.items.length > 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedInvoice(p);
                              }}
                              style={{
                                fontSize: "9.5px",
                                fontWeight: 700,
                                background: "#f1f5f9",
                                color: "#475569",
                                border: "1px solid #cbd5e1",
                                padding: "1px 5px",
                                borderRadius: "3px",
                                cursor: "pointer",
                                flexShrink: 0,
                              }}
                              title={`Click to view all ${p.items.length} items`}
                            >
                              +{p.items.length - 1} more
                            </button>
                          )}
                        </div>
                      ) : (
                        <span style={{ color: "#94a3b8", fontSize: "11px" }}>—</span>
                      )}
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <span
                        style={{
                          fontSize: "9.5px",
                          fontWeight: 700,
                          padding: "1px 5px",
                          borderRadius: "3px",
                          background: p.transactionType === "GST" ? "#eff6ff" : "#f1f5f9",
                          color: p.transactionType === "GST" ? "#1d4ed8" : "#475569",
                          border: `1px solid ${p.transactionType === "GST" ? "#bfdbfe" : "#cbd5e1"}`,
                        }}
                      >
                        {p.transactionType || "GST"}
                      </span>
                    </td>
                    <td style={{ textAlign: "right", fontFamily: "monospace", fontSize: "11.5px", whiteSpace: "nowrap" }}>
                      {formatCurrency(p.taxableAmount)}
                    </td>
                    <td style={{ textAlign: "right", fontFamily: "monospace", fontSize: "11px", color: "#64748b", whiteSpace: "nowrap" }}>
                      <span>{formatCurrency(taxSum)}</span>
                      {Number(p.igstAmount || 0) > 0 ? (
                        <span style={{ fontSize: "9px", color: "#7c3aed", marginLeft: "4px" }}>(IGST)</span>
                      ) : (
                        <span style={{ fontSize: "9px", color: "#475569", marginLeft: "4px" }}>(C+S)</span>
                      )}
                    </td>
                    <td style={{ textAlign: "right", fontFamily: "monospace", fontWeight: 700, color: "#0f172a", fontSize: "11.5px", whiteSpace: "nowrap" }}>
                      {formatCurrency(p.grandTotal)}
                    </td>
                    <td style={{ textAlign: "right", fontFamily: "monospace", fontSize: "11px", whiteSpace: "nowrap" }}>
                      <span style={{ color: due > 0 ? "#dc2626" : "#16a34a", fontWeight: due > 0 ? 600 : 400 }}>
                        {formatCurrency(due)}
                      </span>
                      <span
                        style={{
                          fontSize: "9px",
                          fontWeight: 700,
                          textTransform: "uppercase",
                          color: isPaid ? "#16a34a" : isPartial ? "#d97706" : "#dc2626",
                          marginLeft: "4px",
                        }}
                      >
                        ({isPaid ? "Paid" : isPartial ? "Part" : "Due"})
                      </span>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      {p.importNumber ? (
                        <Link
                          to={ROUTES.IMPORTS}
                          style={{
                            fontSize: "9.5px",
                            fontWeight: 600,
                            color: "#d97706",
                            background: "#fffbeb",
                            border: "1px solid #fde68a",
                            padding: "1px 5px",
                            borderRadius: "3px",
                            textDecoration: "none",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 2,
                          }}
                        >
                          🚢 {p.importNumber}
                        </Link>
                      ) : (
                        <span style={{ color: "#94a3b8", fontSize: "11px" }}>—</span>
                      )}
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <span
                        style={{
                          fontSize: "9.5px",
                          fontWeight: 700,
                          padding: "1px 5px",
                          borderRadius: "3px",
                          background: p.status === "CONFIRMED" ? "#f0fdf4" : "#fef2f2",
                          color: p.status === "CONFIRMED" ? "#16a34a" : "#dc2626",
                          border: `1px solid ${p.status === "CONFIRMED" ? "#bbf7d0" : "#fecaca"}`,
                        }}
                      >
                        {p.status || "CONFIRMED"}
                      </span>
                    </td>
                    <td style={{ textAlign: "center", width: "44px", padding: "2px 4px" }} onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        className={`sales-action-btn ${actionMenu?.purchase?.id === p.id ? "sales-action-btn--active" : ""}`}
                        title="Purchase Actions"
                        onClick={(e) => handleToggleMenu(e, p)}
                      >
                        ⋮
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="product-pagination">
        <div className="pagination-left">
          <span className="pagination-entries-info">
            Showing <strong style={{ color: "#0f172a" }}>{startIndex}</strong> to{" "}
            <strong style={{ color: "#0f172a" }}>{endIndex}</strong> of{" "}
            <strong style={{ color: "#0f172a" }}>{totalCount}</strong> purchases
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

          {renderPageButtons()}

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

      {/* Create / Edit Purchase Modal Dialog */}
      {(createModalOpen || editingPurchase) && (
        <PurchaseDialog
          companyId={activeCompany?.id}
          suppliers={suppliers}
          imports={importList}
          products={productList}
          initialSupplierId={initialSupplierId}
          editPurchase={editingPurchase}
          isLoading={createState.isLoading || updateState.isLoading}
          error={createState.error || updateState.error}
          onClose={() => {
            setCreateModalOpen(false);
            setEditingPurchase(null);
            setInitialSupplierId(null);
          }}
          onSave={handleSavePurchase}
        />
      )}

      {/* Admin Add Supplier Party Dialog */}
      <PartyDialog
        open={supplierModalOpen}
        defaultType="SUPPLIER"
        onClose={() => setSupplierModalOpen(false)}
        onSuccess={() => {
          refetchSummaries();
        }}
      />

      {/* View Invoice Detail Modal */}
      {selectedInvoice && (
        <div className="access-modal-backdrop">
          <div className="product-modal-dialog" style={{ width: "min(96vw, 850px)" }}>
            <div className="product-modal-head">
              <div>
                <p className="access-kicker">Purchase Invoice Summary</p>
                <h2>{selectedInvoice.purchaseNumber}</h2>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setSelectedInvoice(null)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            <div className="product-modal-body" style={{ maxHeight: "70vh", overflowY: "auto" }}>
              {/* Header Info Grid */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: 12,
                  background: "#f8fafc",
                  padding: "12px 16px",
                  borderRadius: "8px",
                  border: "1px solid #e2e8f0",
                  marginBottom: 16,
                  fontSize: 12,
                }}
              >
                <div>
                  <span style={{ color: "#64748b", display: "block", fontSize: 10, textTransform: "uppercase" }}>
                    Supplier / Vendor
                  </span>
                  <strong style={{ color: "#0f172a" }}>{selectedInvoice.supplierName || "—"}</strong>
                </div>
                <div>
                  <span style={{ color: "#64748b", display: "block", fontSize: 10, textTransform: "uppercase" }}>
                    Purchase Date
                  </span>
                  <strong style={{ color: "#0f172a" }}>{selectedInvoice.purchaseDate || "—"}</strong>
                </div>
                <div>
                  <span style={{ color: "#64748b", display: "block", fontSize: 10, textTransform: "uppercase" }}>
                    Supplier Bill Ref
                  </span>
                  <strong style={{ color: "#0f172a" }}>{selectedInvoice.supplierInvoiceNumber || "—"}</strong>
                </div>
                <div>
                  <span style={{ color: "#64748b", display: "block", fontSize: 10, textTransform: "uppercase" }}>
                    Transaction Type
                  </span>
                  <strong style={{ color: "#0f172a" }}>{selectedInvoice.transactionType || "GST"}</strong>
                </div>
                {selectedInvoice.importNumber && (
                  <div>
                    <span style={{ color: "#64748b", display: "block", fontSize: 10, textTransform: "uppercase" }}>
                      Import Shipment Ref
                    </span>
                    <strong style={{ color: "#d97706" }}>🚢 {selectedInvoice.importNumber}</strong>
                  </div>
                )}
              </div>

              {/* Items Table */}
              <h4 style={{ fontSize: 13, fontWeight: 700, margin: "0 0 8px", color: "#1e293b" }}>
                Itemized Product Lines ({selectedInvoice.items?.length || 0})
              </h4>
              <table className="purchase-items-table" style={{ marginBottom: 16 }}>
                <thead>
                  <tr>
                    <th>Product Code &amp; Name</th>
                    <th style={{ textAlign: "right" }}>Qty (PCS)</th>
                    <th style={{ textAlign: "center" }}>Boxes (Auto)</th>
                    <th style={{ textAlign: "right" }}>Rate ({selectedInvoice.currencyCode === "CNY" ? "¥" : "₹"})</th>
                    <th style={{ textAlign: "right" }}>Disc (%)</th>
                    <th style={{ textAlign: "right" }}>Taxable ({selectedInvoice.currencyCode === "CNY" ? "¥" : "₹"})</th>
                    {Number(selectedInvoice.otherCharges || 0) > 0 && (
                      <th style={{ textAlign: "right" }}>Landed Cost ₹/PC</th>
                    )}
                    <th style={{ textAlign: "right" }}>Total ({selectedInvoice.currencyCode === "CNY" ? "¥" : "₹"})</th>
                  </tr>
                </thead>
                <tbody>
                  {(selectedInvoice.items || []).map((item, idx) => {
                    const ppb = Number(item.piecesPerBox || 1);
                    const qty = Number(item.quantity || 0);
                    const calculatedBoxes = item.boxCount != null ? Number(item.boxCount) : (ppb > 0 ? (qty % ppb === 0 ? qty / ppb : Number((qty / ppb).toFixed(2))) : 0);
                    const landed = item.unitLandedCost != null && Number(item.unitLandedCost) > 0 ? Number(item.unitLandedCost) : null;
                    return (
                      <tr key={item.id || idx}>
                        <td>
                          <strong>{item.productName || item.productCode || "Custom Item"}</strong>
                          {item.productCode && (
                            <div style={{ fontSize: 10, color: "#64748b", fontFamily: "monospace" }}>
                              {item.productCode} (1 Box = {ppb} PCS)
                            </div>
                          )}
                        </td>
                        <td style={{ textAlign: "right", fontFamily: "monospace", fontWeight: 700 }}>
                          {item.quantity} PCS
                        </td>
                        <td style={{ textAlign: "center", fontSize: 11, color: "#1e3a8a" }}>
                          📦 {calculatedBoxes} Boxes
                          <div style={{ fontSize: 10, color: "#64748b" }}>({qty} ÷ {ppb}/box)</div>
                        </td>
                        <td style={{ textAlign: "right", fontFamily: "monospace" }}>{formatCurrency(item.rate)}</td>
                        <td style={{ textAlign: "right", fontFamily: "monospace" }}>{item.discountPercent || 0}%</td>
                        <td style={{ textAlign: "right", fontFamily: "monospace" }}>{formatCurrency(item.taxableAmount)}</td>
                        {Number(selectedInvoice.otherCharges || 0) > 0 && (
                          <td style={{ textAlign: "right", fontFamily: "monospace", color: "#065f46", fontWeight: 700 }}>
                            {landed ? `₹${Number(landed).toFixed(2)}/pc` : "—"}
                          </td>
                        )}
                        <td style={{ textAlign: "right", fontFamily: "monospace", fontWeight: 700 }}>
                          {formatCurrency(item.totalAmount)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>

              {/* Invoice Summary Box */}
              <div className="invoice-summary-box">
                <div className="invoice-summary-row">
                  <span>Taxable Amount:</span>
                  <strong style={{ fontFamily: "monospace" }}>{formatCurrency(selectedInvoice.taxableAmount)}</strong>
                </div>
                {Number(selectedInvoice.cgstAmount || 0) > 0 && (
                  <div className="invoice-summary-row">
                    <span>CGST:</span>
                    <span style={{ fontFamily: "monospace" }}>{formatCurrency(selectedInvoice.cgstAmount)}</span>
                  </div>
                )}
                {Number(selectedInvoice.sgstAmount || 0) > 0 && (
                  <div className="invoice-summary-row">
                    <span>SGST:</span>
                    <span style={{ fontFamily: "monospace" }}>{formatCurrency(selectedInvoice.sgstAmount)}</span>
                  </div>
                )}
                {Number(selectedInvoice.igstAmount || 0) > 0 && (
                  <div className="invoice-summary-row">
                    <span>IGST:</span>
                    <span style={{ fontFamily: "monospace" }}>{formatCurrency(selectedInvoice.igstAmount)}</span>
                  </div>
                )}
                {Number(selectedInvoice.otherCharges || 0) !== 0 && (
                  <div className="invoice-summary-row">
                    <span>Other Charges / Freight:</span>
                    <span style={{ fontFamily: "monospace" }}>{formatCurrency(selectedInvoice.otherCharges)}</span>
                  </div>
                )}
                {Number(selectedInvoice.roundOff || 0) !== 0 && (
                  <div className="invoice-summary-row">
                    <span>Round Off:</span>
                    <span style={{ fontFamily: "monospace" }}>{formatCurrency(selectedInvoice.roundOff)}</span>
                  </div>
                )}
                <div className="invoice-summary-row total-row">
                  <span>Grand Total:</span>
                  <strong style={{ fontFamily: "monospace", color: "#059669" }}>
                    {formatCurrency(selectedInvoice.grandTotal)}
                  </strong>
                </div>
                <div className="invoice-summary-row" style={{ marginTop: 4, color: "#16a34a" }}>
                  <span>Paid Amount:</span>
                  <span style={{ fontFamily: "monospace" }}>{formatCurrency(selectedInvoice.paidAmount)}</span>
                </div>
                <div className="invoice-summary-row" style={{ color: "#dc2626", fontWeight: 600 }}>
                  <span>Outstanding Balance:</span>
                  <span style={{ fontFamily: "monospace" }}>
                    {formatCurrency(
                      Math.max(Number(selectedInvoice.grandTotal || 0) - Number(selectedInvoice.paidAmount || 0), 0)
                    )}
                  </span>
                </div>
              </div>

              {selectedInvoice.remarks && (
                <div style={{ marginTop: 14, fontSize: 12, color: "#64748b" }}>
                  <strong>Remarks:</strong> {selectedInvoice.remarks}
                </div>
              )}
            </div>

            <div className="product-modal-actions" style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
              {Number(selectedInvoice.outstandingAmount || 0) > 0 && (
                <Button
                  variant="primary"
                  onClick={() => {
                    const inv = selectedInvoice;
                    setSelectedInvoice(null);
                    setPaymentModalPurchase(inv);
                  }}
                >
                  💳 Pay Supplier
                </Button>
              )}
              <Button
                variant="outline"
                onClick={() => {
                  const toEdit = selectedInvoice;
                  setSelectedInvoice(null);
                  setEditingPurchase(toEdit);
                }}
              >
                ✏️ Edit Invoice
              </Button>
              <Button variant="secondary" onClick={() => setSelectedInvoice(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Direct Finance Pay Supplier Dialog */}
      {paymentModalPurchase && (
        <TransactionDialog
          isOpen={Boolean(paymentModalPurchase)}
          onClose={() => {
            setPaymentModalPurchase(null);
            refetch();
          }}
          companyId={activeCompany?.id}
          initialType="PAYMENT"
          initialInvoice={paymentModalPurchase}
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
              const p = actionMenu.purchase;
              setActionMenu(null);
              setSelectedInvoice(p);
            }}
          >
            <span>👁</span>
            <span>View Items</span>
          </button>

          {Number(actionMenu.purchase.outstandingAmount || 0) > 0 && (
            <button
              type="button"
              className="sales-action-item sales-action-item--receive"
              onClick={() => {
                const p = actionMenu.purchase;
                setActionMenu(null);
                setPaymentModalPurchase(p);
              }}
            >
              <span>💳</span>
              <span>Pay Supplier</span>
            </button>
          )}

          <button
            type="button"
            className="sales-action-item sales-action-item--edit"
            onClick={() => {
              const p = actionMenu.purchase;
              setActionMenu(null);
              setEditingPurchase(p);
            }}
          >
            <span>✏️</span>
            <span>Edit Invoice</span>
          </button>

          <button
            type="button"
            className="sales-action-item sales-action-item--cancel"
            onClick={() => {
              const p = actionMenu.purchase;
              setActionMenu(null);
              handleDelete(p);
            }}
          >
            <span>🗑</span>
            <span>Delete Invoice</span>
          </button>
        </div>
      )}
    </div>
  );
}

