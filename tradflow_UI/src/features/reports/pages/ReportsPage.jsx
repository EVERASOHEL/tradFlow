import { useState } from "react";
import Loader from "../../../components/common/Loader/Loader";
import ErrorMessage from "../../../components/common/ErrorMessage/ErrorMessage";
import { useActiveCompany } from "../../../hooks/useActiveCompany";
import { usePermissions } from "../../../hooks/usePermissions";
import FinancePagination from "../../finance/components/FinancePagination";
import {
  useGetReportFiltersQuery,
  useGetReportPreviewQuery,
  downloadReportExport,
} from "../reportsApi";
import "../reports.css";

const FALLBACK_CATALOG = [
  { type: "SALES_REGISTER", title: "Sales Register", icon: "💰", description: "GST, Non-GST & Proforma invoices with tax & dues" },
  { type: "PURCHASE_REGISTER", title: "Purchase Register", icon: "🧾", description: "Vendor bills, ITC GST breakdown & payables" },
  { type: "PARTY_SUMMARY", title: "Party Outstanding", icon: "🤝", description: "Customer receivables & Supplier payables by party" },
  { type: "PRODUCT_PERFORMANCE", title: "Product Sales & Stock", icon: "📦", description: "Top selling SKUs, qty sold, revenue & stock value" },
  { type: "STOCK_SUMMARY", title: "Stock Valuation", icon: "🏭", description: "Live warehouse stock levels, reorder alerts & value" },
  { type: "GST_SUMMARY", title: "GST Tax Summary", icon: "🏛️", description: "Output GST vs Input ITC credit register" },
  { type: "FINANCE_TRANSACTIONS", title: "Finance Vouchers", icon: "🏦", description: "Receipts, Payments, Expenses & Contra entries" },
  { type: "CHINA_IMPORTS", title: "Import Shipments", icon: "🚢", description: "LCL & FCL shipments, RMB costs, freight & landed INR valuation" },
];

const EXPORT_FORMATS = [
  { format: "PDF", label: "PDF (.pdf)", icon: "📄", cls: "reports-export-btn--pdf" },
  { format: "XLSX", label: "Excel (.xlsx)", icon: "📊", cls: "reports-export-btn--xlsx" },
  { format: "CSV", label: "CSV (.csv)", icon: "📑", cls: "reports-export-btn--csv" },
  { format: "JSON", label: "JSON (.json)", icon: "{}", cls: "reports-export-btn--json" },
];

function toYmd(d) {
  const yr = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${yr}-${mo}-${day}`;
}

function getBadgeTone(val) {
  const v = String(val || "").toUpperCase();
  if (["CONFIRMED", "COMPLETED", "IN_STOCK", "ACTIVE", "CLEARED", "OUTPUT SALES", "GST INVOICE", "GST"].includes(v)) {
    return "reports-badge--green";
  }
  if (["CANCELLED", "OUT_OF_STOCK", "INACTIVE"].includes(v)) {
    return "reports-badge--red";
  }
  if (["LOW_STOCK", "PROFORMA", "EXPENSE", "NON-GST", "NON_GST"].includes(v)) {
    return "reports-badge--amber";
  }
  if (["INPUT PURCHASE", "PAYMENT", "CONTRA"].includes(v)) {
    return "reports-badge--violet";
  }
  return "reports-badge--blue";
}

function formatCellValue(val, col) {
  if (val === null || val === undefined || val === "") return "—";
  if (col.type === "currency") {
    return `₹${Number(val).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  if (col.type === "number") {
    return Number(val).toLocaleString("en-IN", {
      maximumFractionDigits: 2,
    });
  }
  return String(val);
}

export default function ReportsPage() {
  const { activeCompany } = useActiveCompany();
  const { isAdmin, hasAnyPermission } = usePermissions();
  const companyId = activeCompany?.id;
  const canExport = isAdmin || hasAnyPermission(["REPORT_EXPORT", "REPORT_VIEW", "FINANCE_REPORT_VIEW"]);

  const [reportType, setReportType] = useState("SALES_REGISTER");
  const [datePreset, setDatePreset] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [partyId, setPartyId] = useState("");
  const [productId, setProductId] = useState("");
  const [partyType, setPartyType] = useState("ALL");
  const [transactionType, setTransactionType] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [onlyWithDue, setOnlyWithDue] = useState(false);
  const [search, setSearch] = useState("");

  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [exportingFormat, setExportingFormat] = useState("");
  const [toast, setToast] = useState(null);

  const { data: filterOptions } = useGetReportFiltersQuery(companyId, { skip: !companyId });

  const activeFilters = {
    companyId,
    reportType,
    startDate,
    endDate,
    partyId,
    productId,
    partyType,
    transactionType,
    status,
    onlyWithDue,
    search,
  };

  const { data: report, isLoading, isFetching, error, refetch } = useGetReportPreviewQuery(
    activeFilters,
    { skip: !companyId, refetchOnMountOrArgChange: true }
  );

  const catalog = filterOptions?.catalog || FALLBACK_CATALOG;
  const allParties = filterOptions?.parties || [];
  const allProducts = filterOptions?.products || [];

  const filteredPartiesForSelect = allParties.filter((p) => {
    const t = String(p.subType || "").toUpperCase();
    if (reportType === "SALES_REGISTER") return t === "CUSTOMER" || t === "BOTH";
    if (reportType === "PURCHASE_REGISTER" || reportType === "CHINA_IMPORTS") {
      return t === "SUPPLIER" || t === "BOTH";
    }
    return true;
  });

  const handleSelectReportType = (nextType) => {
    setReportType(nextType);
    setPartyId("");
    setProductId("");
    setPartyType("ALL");
    setTransactionType("ALL");
    setStatus("ALL");
    setOnlyWithDue(false);
    setSearch("");
    setPage(1);
    setToast(null);
  };

  const applyDatePreset = (preset) => {
    const now = new Date();
    setDatePreset(preset);
    setPage(1);
    if (preset === "THIS_MONTH") {
      setStartDate(toYmd(new Date(now.getFullYear(), now.getMonth(), 1)));
      setEndDate(toYmd(new Date(now.getFullYear(), now.getMonth() + 1, 0)));
    } else if (preset === "LAST_MONTH") {
      setStartDate(toYmd(new Date(now.getFullYear(), now.getMonth() - 1, 1)));
      setEndDate(toYmd(new Date(now.getFullYear(), now.getMonth(), 0)));
    } else if (preset === "LAST_90D") {
      const s = new Date(now);
      s.setDate(s.getDate() - 89);
      setStartDate(toYmd(s));
      setEndDate(toYmd(now));
    } else if (preset === "THIS_FY") {
      const fyYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1;
      setStartDate(`${fyYear}-04-01`);
      setEndDate(`${fyYear + 1}-03-31`);
    } else {
      setStartDate("");
      setEndDate("");
    }
  };

  const handleResetFilters = () => {
    setDatePreset("ALL");
    setStartDate("");
    setEndDate("");
    setPartyId("");
    setProductId("");
    setPartyType("ALL");
    setTransactionType("ALL");
    setStatus("ALL");
    setOnlyWithDue(false);
    setSearch("");
    setPage(1);
  };

  const handleExport = async (format) => {
    if (!companyId) return;
    setExportingFormat(format);
    setToast(null);
    try {
      const filename = await downloadReportExport({ format, ...activeFilters });
      setToast({ type: "ok", message: `Downloaded ${filename} (${format})` });
    } catch (err) {
      setToast({ type: "err", message: err?.message || `Failed to export ${format}` });
    } finally {
      setExportingFormat("");
    }
  };

  const rows = report?.rows || [];
  const columns = report?.columns || [];
  const kpis = report?.kpis || [];
  const totalsRow = report?.totalsRow || {};

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedRows = rows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const showDateRange = reportType !== "STOCK_SUMMARY";
  const showPartyFilter = !["STOCK_SUMMARY"].includes(reportType);
  const showProductFilter = ["PRODUCT_PERFORMANCE", "STOCK_SUMMARY"].includes(reportType);
  const showDueOnlyToggle = ["SALES_REGISTER", "PURCHASE_REGISTER", "PARTY_SUMMARY"].includes(reportType);

  return (
    <div className="reports-page">
      {/* 1. Header + Multi-Format Export Toolbar */}
      <header className="reports-header">
        <div className="reports-header__left">
          <h1 className="reports-header__title">
            <span>📑</span>
            <span>{report?.reportTitle || "Reports & Analytics Center"}</span>
          </h1>
          <div className="reports-header__sub">
            <span>{activeCompany?.companyName}</span>
            {activeCompany?.gstin && <span>&bull; GSTIN: {activeCompany.gstin}</span>}
            <span>&bull; {report?.filterSummary || "All Time"}</span>
          </div>
        </div>

        {canExport && (
          <div className="reports-export-group">
            {EXPORT_FORMATS.map((exp) => (
              <button
                key={exp.format}
                type="button"
                className={`reports-export-btn ${exp.cls}`}
                disabled={Boolean(exportingFormat) || isLoading}
                onClick={() => handleExport(exp.format)}
                title={`Download report as ${exp.label}`}
              >
                <span>{exp.icon}</span>
                <span>{exportingFormat === exp.format ? "Exporting..." : exp.label}</span>
              </button>
            ))}
          </div>
        )}
      </header>

      {/* 2. All-Module Report Selector Cards */}
      <section className="reports-catalog-grid" aria-label="Select Report">
        {catalog.map((item) => (
          <button
            key={item.type}
            type="button"
            className={`reports-cat-card ${reportType === item.type ? "is-active" : ""}`}
            onClick={() => handleSelectReportType(item.type)}
          >
            <span className="reports-cat-icon">{item.icon}</span>
            <span className="reports-cat-info">
              <strong>{item.title}</strong>
              <small>{item.description}</small>
            </span>
          </button>
        ))}
      </section>

      {/* 3. Dynamic Filter Bar */}
      <section className="reports-filters-card">
        <div className="reports-presets-row">
          {showDateRange ? (
            <div className="reports-presets-btns">
              {[
                { key: "THIS_MONTH", label: "This Month" },
                { key: "LAST_MONTH", label: "Last Month" },
                { key: "LAST_90D", label: "Last 90 Days" },
                { key: "THIS_FY", label: "Financial Year" },
                { key: "ALL", label: "All Time" },
              ].map((p) => (
                <button
                  key={p.key}
                  type="button"
                  className={`reports-preset-btn ${datePreset === p.key ? "is-active" : ""}`}
                  onClick={() => applyDatePreset(p.key)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          ) : (
            <span style={{ fontSize: "0.74rem", fontWeight: 600, color: "#64748b" }}>
              Live Warehouse Stock Valuation Snapshot
            </span>
          )}

          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <button
              type="button"
              className="reports-reset-btn"
              onClick={() => refetch()}
              disabled={isFetching}
            >
              {isFetching ? "Refreshing..." : "↻ Refresh"}
            </button>
            <button type="button" className="reports-reset-btn" onClick={handleResetFilters}>
              ✕ Reset Filters
            </button>
          </div>
        </div>

        <div className="reports-filters-grid">
          {showDateRange && (
            <>
              <div className="reports-field">
                <label htmlFor="rpt-start-date">From Date</label>
                <input
                  id="rpt-start-date"
                  type="date"
                  className="reports-input"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setDatePreset("CUSTOM");
                    setPage(1);
                  }}
                />
              </div>

              <div className="reports-field">
                <label htmlFor="rpt-end-date">To Date</label>
                <input
                  id="rpt-end-date"
                  type="date"
                  className="reports-input"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setDatePreset("CUSTOM");
                    setPage(1);
                  }}
                />
              </div>
            </>
          )}

          {showPartyFilter && (
            <div className="reports-field">
              <label htmlFor="rpt-party">
                {reportType === "SALES_REGISTER"
                  ? "Customer"
                  : reportType === "PURCHASE_REGISTER" || reportType === "CHINA_IMPORTS"
                  ? "Supplier"
                  : "Party"}
              </label>
              <select
                id="rpt-party"
                className="reports-select"
                value={partyId}
                onChange={(e) => {
                  setPartyId(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Parties</option>
                {filteredPartiesForSelect.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {showProductFilter && (
            <div className="reports-field">
              <label htmlFor="rpt-product">Product SKU</label>
              <select
                id="rpt-product"
                className="reports-select"
                value={productId}
                onChange={(e) => {
                  setProductId(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Products</option>
                {allProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          {reportType === "PARTY_SUMMARY" && (
            <div className="reports-field">
              <label htmlFor="rpt-party-type">Party Role</label>
              <select
                id="rpt-party-type"
                className="reports-select"
                value={partyType}
                onChange={(e) => {
                  setPartyType(e.target.value);
                  setPage(1);
                }}
              >
                <option value="ALL">All Roles</option>
                <option value="CUSTOMER">Customers</option>
                <option value="SUPPLIER">Suppliers</option>
                <option value="BOTH">Both</option>
              </select>
            </div>
          )}

          {(reportType === "SALES_REGISTER" ||
            reportType === "PURCHASE_REGISTER" ||
            reportType === "GST_SUMMARY" ||
            reportType === "FINANCE_TRANSACTIONS") && (
            <div className="reports-field">
              <label htmlFor="rpt-tx-type">Type / Channel</label>
              <select
                id="rpt-tx-type"
                className="reports-select"
                value={transactionType}
                onChange={(e) => {
                  setTransactionType(e.target.value);
                  setPage(1);
                }}
              >
                <option value="ALL">All Types</option>
                {reportType === "SALES_REGISTER" && (
                  <>
                    <option value="GST">GST Invoices</option>
                    <option value="NON_GST">Non-GST Sales</option>
                    <option value="PROFORMA">Proforma / Temp</option>
                  </>
                )}
                {reportType === "PURCHASE_REGISTER" && (
                  <>
                    <option value="GST">GST Purchases</option>
                    <option value="NON_GST">Non-GST Purchases</option>
                  </>
                )}
                {reportType === "GST_SUMMARY" && (
                  <>
                    <option value="OUTPUT_SALES">Output GST (Sales)</option>
                    <option value="INPUT_PURCHASES">Input ITC (Purchases)</option>
                  </>
                )}
                {reportType === "FINANCE_TRANSACTIONS" && (
                  <>
                    <option value="RECEIPT">Receipts</option>
                    <option value="PAYMENT">Supplier Payments</option>
                    <option value="EXPENSE">Direct Expenses</option>
                    <option value="CONTRA">Contra Transfers</option>
                  </>
                )}
              </select>
            </div>
          )}

          {reportType !== "GST_SUMMARY" && (
            <div className="reports-field">
              <label htmlFor="rpt-status">Status</label>
              <select
                id="rpt-status"
                className="reports-select"
                value={status}
                onChange={(e) => {
                  setStatus(e.target.value);
                  setPage(1);
                }}
              >
                <option value="ALL">All Statuses</option>
                {(reportType === "SALES_REGISTER" || reportType === "PURCHASE_REGISTER") && (
                  <>
                    <option value="CONFIRMED">Confirmed</option>
                    <option value="CANCELLED">Cancelled</option>
                  </>
                )}
                {reportType === "PARTY_SUMMARY" && (
                  <>
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                  </>
                )}
                {(reportType === "PRODUCT_PERFORMANCE" || reportType === "STOCK_SUMMARY") && (
                  <>
                    <option value="IN_STOCK">In Stock</option>
                    <option value="LOW_STOCK">Low Stock</option>
                    <option value="OUT_OF_STOCK">Out of Stock</option>
                  </>
                )}
                {reportType === "FINANCE_TRANSACTIONS" && (
                  <>
                    <option value="COMPLETED">Completed</option>
                    <option value="CANCELLED">Cancelled</option>
                  </>
                )}
                {reportType === "CHINA_IMPORTS" && (
                  <>
                    <option value="IN_TRANSIT">In Transit</option>
                    <option value="ARRIVED">Arrived</option>
                    <option value="CLEARED">Cleared</option>
                    <option value="HOLD">On Hold</option>
                  </>
                )}
              </select>
            </div>
          )}

          <div className="reports-field reports-field--search">
            <label htmlFor="rpt-search">Search Keyword</label>
            <input
              id="rpt-search"
              type="text"
              className="reports-input"
              placeholder="Search doc #, party, GSTIN, SKU, HSN..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          {showDueOnlyToggle && (
            <label className="reports-check-field">
              <input
                type="checkbox"
                checked={onlyWithDue}
                onChange={(e) => {
                  setOnlyWithDue(e.target.checked);
                  setPage(1);
                }}
              />
              <span>Only Pending Dues</span>
            </label>
          )}
        </div>
      </section>

      {toast && (
        <div className={`reports-toast reports-toast--${toast.type}`}>
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            style={{ background: "none", border: "none", cursor: "pointer", fontWeight: 700 }}
          >
            ✕
          </button>
        </div>
      )}

      {error && (
        <ErrorMessage>
          {error?.data?.message || error?.error || "Failed to generate report."}
        </ErrorMessage>
      )}

      {/* 4. Report KPI Summary */}
      {kpis.length > 0 && (
        <section className="reports-kpi-grid">
          {kpis.map((k) => (
            <div key={k.label} className={`reports-kpi-card reports-kpi-card--${k.tone || "blue"}`}>
              <span>{k.label}</span>
              <strong>{k.value}</strong>
            </div>
          ))}
        </section>
      )}

      {/* 5. Preview Table + Totals + Stock-style Pagination */}
      <section className="reports-table-card">
        {isLoading ? (
          <div style={{ padding: "2.5rem" }}>
            <Loader variant="wave" label="Compiling report data..." />
          </div>
        ) : (
          <>
            <div className="reports-table-scroll">
              <table className="reports-table">
                <thead>
                  <tr>
                    <th className="ctr" style={{ width: 42 }}>
                      #
                    </th>
                    {columns.map((col) => (
                      <th
                        key={col.key}
                        className={
                          col.align === "right" ? "num" : col.align === "center" ? "ctr" : ""
                        }
                      >
                        {col.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {paginatedRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={columns.length + 1}
                        style={{ textAlign: "center", padding: "2rem", color: "#64748b" }}
                      >
                        No matching records found for the selected report filters.
                      </td>
                    </tr>
                  ) : (
                    paginatedRows.map((row, idx) => (
                      <tr key={idx}>
                        <td className="ctr" style={{ color: "#64748b" }}>
                          {(safePage - 1) * pageSize + idx + 1}
                        </td>
                        {columns.map((col) => {
                          const raw = row[col.key];
                          const cls =
                            col.align === "right" ? "num" : col.align === "center" ? "ctr" : "";
                          return (
                            <td key={col.key} className={cls}>
                              {col.type === "badge" ? (
                                <span className={`reports-badge ${getBadgeTone(raw)}`}>
                                  {raw || "—"}
                                </span>
                              ) : (
                                formatCellValue(raw, col)
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
                {Object.keys(totalsRow).length > 0 && rows.length > 0 && (
                  <tfoot>
                    <tr>
                      <td />
                      {columns.map((col) => {
                        const raw = totalsRow[col.key];
                        const cls =
                          col.align === "right" ? "num" : col.align === "center" ? "ctr" : "";
                        return (
                          <td key={col.key} className={cls}>
                            {raw !== undefined && raw !== null ? formatCellValue(raw, col) : ""}
                          </td>
                        );
                      })}
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            <FinancePagination
              currentPage={safePage}
              totalCount={rows.length}
              pageSize={pageSize}
              onPageChange={setPage}
              onPageSizeChange={setPageSize}
              itemLabel="records"
            />
          </>
        )}
      </section>
    </div>
  );
}

