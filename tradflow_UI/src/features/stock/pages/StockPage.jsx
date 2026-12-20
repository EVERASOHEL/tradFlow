import { useState, useMemo } from "react";
import Button from "../../../components/common/Button/Button";
import ErrorMessage from "../../../components/common/ErrorMessage/ErrorMessage";
import Loader from "../../../components/common/Loader/Loader";
import { useActiveCompany } from "../../../hooks/useActiveCompany";
import {
  useGetStockSummaryQuery,
  useGetStockMovementsQuery,
  useAdjustStockMutation,
} from "../stockApi";
import StockAdjustmentDialog from "../components/StockAdjustmentDialog";
import "../stock.css";

export default function StockPage() {
  const { activeCompany } = useActiveCompany();
  const [activeTab, setActiveTab] = useState("INVENTORY"); // INVENTORY, LEDGER
  const [search, setSearch] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState("");
  const [stockPage, setStockPage] = useState(1);
  const [stockPageSize, setStockPageSize] = useState(25);
  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerPageSize, setLedgerPageSize] = useState(25);
  const [adjustModalOpen, setAdjustModalOpen] = useState(false);

  // Queries
  const {
    data: stockItems = [],
    isLoading: isStockLoading,
    error: stockError,
    refetch: refetchStock,
  } = useGetStockSummaryQuery(
    {
      companyId: activeCompany?.id,
      search: search.trim(),
      lowStockOnly,
    },
    { skip: !activeCompany?.id }
  );

  const {
    data: movements = [],
    isLoading: isLedgerLoading,
    error: ledgerError,
    refetch: refetchLedger,
  } = useGetStockMovementsQuery(
    {
      companyId: activeCompany?.id,
      movementType: ledgerTypeFilter,
    },
    { skip: !activeCompany?.id }
  );

  const [adjustStock, { isLoading: isAdjusting, error: adjustError }] = useAdjustStockMutation();

  // Pagination - Live Stock Inventory (Default 25)
  const stockTotalCount = stockItems.length;
  const stockTotalPages = Math.max(1, Math.ceil(stockTotalCount / stockPageSize));
  const paginatedStockItems = useMemo(() => {
    const start = (stockPage - 1) * stockPageSize;
    return stockItems.slice(start, start + stockPageSize);
  }, [stockItems, stockPage, stockPageSize]);
  const stockStartIndex = stockTotalCount === 0 ? 0 : (stockPage - 1) * stockPageSize + 1;
  const stockEndIndex = Math.min(stockPage * stockPageSize, stockTotalCount);

  // Pagination - Movement Audit Ledger (Default 25)
  const ledgerTotalCount = movements.length;
  const ledgerTotalPages = Math.max(1, Math.ceil(ledgerTotalCount / ledgerPageSize));
  const paginatedMovements = useMemo(() => {
    const start = (ledgerPage - 1) * ledgerPageSize;
    return movements.slice(start, start + ledgerPageSize);
  }, [movements, ledgerPage, ledgerPageSize]);
  const ledgerStartIndex = ledgerTotalCount === 0 ? 0 : (ledgerPage - 1) * ledgerPageSize + 1;
  const ledgerEndIndex = Math.min(ledgerPage * ledgerPageSize, ledgerTotalCount);

  const renderPaginationButtons = (currentPage, totalPages, setPageFn) => {
    const pages = [];
    let startPage = Math.max(1, currentPage - 2);
    let endPage = Math.min(totalPages, currentPage + 2);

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
          className={`btn-pagination-page ${currentPage === pNum ? "btn-pagination-page--active" : ""}`}
          onClick={() => setPageFn(pNum)}
        >
          {pNum}
        </button>
      )
    );
  };

  // Metrics
  const totalProducts = stockItems.length;
  const totalUnits = stockItems.reduce((s, it) => s + Number(it.currentStock || 0), 0);
  const totalValuation = stockItems.reduce((s, it) => s + Number(it.stockValuation || 0), 0);
  const lowStockCount = stockItems.filter((it) => it.isLowStock).length;
  const outOfStockCount = stockItems.filter((it) => Number(it.currentStock || 0) <= 0).length;

  const formatINR = (val) =>
    `₹${Number(val || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const handleSaveAdjustment = async (payload) => {
    try {
      await adjustStock(payload).unwrap();
      setAdjustModalOpen(false);
      refetchStock();
      refetchLedger();
    } catch {
      // Handled by mutation error
    }
  };

  return (
    <div className="stock-page">
      {/* Compact Executive Header Banner */}
      <div className="stock-header-banner">
        <div className="stock-header-banner__left">
          <div className="stock-header-chip">
            <span className="live-dot-emerald" /> LIVE INVENTORY &amp; WAREHOUSE SYNC
          </div>
          <h1 className="stock-header-banner__title">Stock &amp; Inventory Management</h1>
          <p className="stock-header-banner__desc">
            Live stock tracking, automated deduction across GST &amp; Non-GST sales, purchase receipts, and audit trail
          </p>
        </div>
        <div className="stock-header-banner__right">
          <button
            type="button"
            className="btn-adjust-glow"
            onClick={() => setAdjustModalOpen(true)}
          >
            <span>⚖️</span>
            <span>Adjust Stock</span>
          </button>
        </div>
      </div>

      {/* High-Density KPI Cards */}
      <div className="stock-kpi-grid">
        <div className="stock-kpi-card stock-kpi-card--primary">
          <div className="stock-kpi-top">
            <span className="stock-kpi-title">Active SKUs</span>
            <span className="stock-kpi-badge stock-kpi-badge--blue">Tracked</span>
          </div>
          <div className="stock-kpi-bottom">
            <strong className="stock-kpi-val">{totalProducts}</strong>
            <span className="stock-kpi-meta">Catalog Products</span>
          </div>
        </div>

        <div className="stock-kpi-card stock-kpi-card--emerald">
          <div className="stock-kpi-top">
            <span className="stock-kpi-title">Stock on Hand</span>
            <span className="stock-kpi-badge stock-kpi-badge--emerald">Physical</span>
          </div>
          <div className="stock-kpi-bottom">
            <strong className="stock-kpi-val text-emerald">{totalUnits.toLocaleString()} PCS</strong>
            <span className="stock-kpi-meta">Available for sale</span>
          </div>
        </div>

        <div className="stock-kpi-card stock-kpi-card--teal">
          <div className="stock-kpi-top">
            <span className="stock-kpi-title">Inventory Valuation</span>
            <span className="stock-kpi-badge stock-kpi-badge--teal">Cost</span>
          </div>
          <div className="stock-kpi-bottom">
            <strong className="stock-kpi-val text-teal">{formatINR(totalValuation)}</strong>
            <span className="stock-kpi-meta">Landed unit cost</span>
          </div>
        </div>

        <div className="stock-kpi-card stock-kpi-card--amber">
          <div className="stock-kpi-top">
            <span className="stock-kpi-title">Low Stock</span>
            <span className="stock-kpi-badge stock-kpi-badge--amber">Reorder</span>
          </div>
          <div className="stock-kpi-bottom">
            <strong className="stock-kpi-val" style={{ color: lowStockCount > 0 ? "#ea580c" : "#15803d" }}>
              {lowStockCount} Products
            </strong>
            <span className="stock-kpi-meta">Below threshold</span>
          </div>
        </div>

        <div className="stock-kpi-card stock-kpi-card--rose">
          <div className="stock-kpi-top">
            <span className="stock-kpi-title">Out of Stock</span>
            <span className="stock-kpi-badge stock-kpi-badge--rose">0 Units</span>
          </div>
          <div className="stock-kpi-bottom">
            <strong className="stock-kpi-val" style={{ color: outOfStockCount > 0 ? "#e11d48" : "#64748b" }}>
              {outOfStockCount} Products
            </strong>
            <span className="stock-kpi-meta">Zero inventory</span>
          </div>
        </div>
      </div>

      {/* Compact Toolbar & Segmented Tabs */}
      <div className="stock-toolbar-box">
        <div className="stock-tabs-segmented">
          <button
            type="button"
            className={`stock-tab-segment ${activeTab === "INVENTORY" ? "active" : ""}`}
            onClick={() => setActiveTab("INVENTORY")}
          >
            <span className="tab-icon">📦</span>
            <span>Live Stock Inventory</span>
            <span className="tab-count">{stockItems.length}</span>
          </button>
          <button
            type="button"
            className={`stock-tab-segment ${activeTab === "LEDGER" ? "active" : ""}`}
            onClick={() => setActiveTab("LEDGER")}
          >
            <span className="tab-icon">📋</span>
            <span>Movement Audit Ledger</span>
            <span className="tab-count">{movements.length}</span>
          </button>
        </div>

        {activeTab === "INVENTORY" ? (
          <div className="stock-filters-row">
            <div className="stock-search-field">
              <span className="search-icon">🔍</span>
              <input
                type="text"
                placeholder="Search code, product name, SKU..."
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setStockPage(1);
                }}
              />
            </div>
            <label className="stock-checkbox-compact">
              <input
                type="checkbox"
                checked={lowStockOnly}
                onChange={(e) => {
                  setLowStockOnly(e.target.checked);
                  setStockPage(1);
                }}
              />
              <span>⚠️ Low Stock Only</span>
            </label>
          </div>
        ) : (
          <div className="stock-filters-row">
            <select
              className="stock-filter-select-compact"
              value={ledgerTypeFilter}
              onChange={(e) => {
                setLedgerTypeFilter(e.target.value);
                setLedgerPage(1);
              }}
            >
              <option value="">All Movements</option>
              <option value="IN">📥 Inward (Purchases / Additions)</option>
              <option value="OUT">📤 Outward (GST &amp; Non-GST Sales)</option>
              <option value="ADJUSTMENT">⚖️ Manual Adjustments</option>
            </select>
          </div>
        )}
      </div>

      {/* Main Tab View */}
      {activeTab === "INVENTORY" ? (
        <div className="stock-tab-content">
          {stockError && (
            <ErrorMessage message={stockError?.data?.message || "Failed to load stock data"} />
          )}

          {isStockLoading ? (
            <Loader variant="table" columns={9} rows={8} label="Synchronizing live stock inventory..." />
          ) : stockItems.length === 0 ? (
            <div className="stock-empty-state">
              <div className="empty-icon">📦</div>
              <h3>No products found</h3>
              <p>Add products to your catalog or import purchases to begin tracking live inventory.</p>
            </div>
          ) : (
            <div className="stock-table-card">
              <div className="table-responsive">
                <table className="stock-grid-table">
                  <thead>
                    <tr>
                      <th style={{ width: "54px", textAlign: "center" }}>Sr. No.</th>
                      <th>Product &amp; Code</th>
                      <th>Category</th>
                      <th className="cell-num">Current Stock</th>
                      <th>Status</th>
                      <th className="cell-num">Reorder Limit</th>
                      <th className="cell-num">Unit Cost</th>
                      <th className="cell-num">Total Valuation</th>
                      <th style={{ textAlign: "center" }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedStockItems.map((item, idx) => {
                      const stock = Number(item.currentStock || 0);
                      const isZero = stock <= 0;
                      const isLow = item.isLowStock;
                      const srNo = (stockPage - 1) * stockPageSize + idx + 1;

                      return (
                        <tr key={item.productId} className={isZero ? "row-out-stock" : ""}>
                          <td style={{ textAlign: "center", fontWeight: 600, color: "#64748b", fontVariantNumeric: "tabular-nums" }}>
                            {srNo}
                          </td>
                          <td>
                            <div className="stock-product-cell" title={`${item.productName || ""} (${item.productCode || ""})`}>
                              <div className="stock-product-chip">
                                {(item.productName || "P").charAt(0).toUpperCase()}
                              </div>
                              <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "260px" }}>
                                <span className="stock-sku-badge">{item.productCode}</span>
                                <strong style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                  {item.productName}
                                </strong>
                                {item.sku && <small className="text-muted" style={{ marginLeft: "2px" }}>({item.sku})</small>}
                              </div>
                            </div>
                          </td>
                          <td>{item.category || "—"}</td>
                          <td className="cell-num">
                            <strong className="stock-num-val">{stock.toLocaleString()} {item.unitOfMeasure || "PCS"}</strong>
                          </td>
                          <td>
                            {isZero ? (
                              <span className="stock-badge-dot stock-badge--out">
                                <span className="dot" /> Out of Stock
                              </span>
                            ) : isLow ? (
                              <span className="stock-badge-dot stock-badge--low">
                                <span className="dot" /> Low Stock
                              </span>
                            ) : (
                              <span className="stock-badge-dot stock-badge--normal">
                                <span className="dot" /> In Stock
                              </span>
                            )}
                          </td>
                          <td className="cell-num">{item.reorderLevel ? `${item.reorderLevel} ${item.unitOfMeasure || "PCS"}` : "—"}</td>
                          <td className="cell-num">{formatINR(item.purchasePrice)}</td>
                          <td className="cell-num font-bold text-teal">{formatINR(item.stockValuation)}</td>
                          <td style={{ textAlign: "center" }}>
                            <button
                              type="button"
                              className="btn-quick-adjust-sm"
                              onClick={() => setAdjustModalOpen(true)}
                              title="Calibrate or adjust stock"
                            >
                              <span>⚖️</span>
                              <span>Adjust</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Integrated Stock Pagination Footer */}
              <div className="stock-pagination">
                <div className="pagination-left">
                  <span className="pagination-entries-info">
                    Showing <strong style={{ color: "#0f172a" }}>{stockStartIndex}</strong> to{" "}
                    <strong style={{ color: "#0f172a" }}>{stockEndIndex}</strong> of{" "}
                    <strong style={{ color: "#0f172a" }}>{stockTotalCount}</strong> items
                  </span>
                  <div className="pagination-pagesize-wrap">
                    <span className="pagesize-label">Rows per page:</span>
                    <select
                      className="pagination-pagesize-select"
                      value={stockPageSize}
                      onChange={(e) => {
                        setStockPageSize(Number(e.target.value));
                        setStockPage(1);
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
                    disabled={stockPage <= 1}
                    onClick={() => setStockPage(1)}
                    title="First Page"
                  >
                    «
                  </button>
                  <button
                    type="button"
                    className="btn-pagination-nav"
                    disabled={stockPage <= 1}
                    onClick={() => setStockPage((p) => Math.max(p - 1, 1))}
                    title="Previous Page"
                  >
                    ‹
                  </button>

                  {renderPaginationButtons(stockPage, stockTotalPages, setStockPage)}

                  <button
                    type="button"
                    className="btn-pagination-nav"
                    disabled={stockPage >= stockTotalPages}
                    onClick={() => setStockPage((p) => Math.min(p + 1, stockTotalPages))}
                    title="Next Page"
                  >
                    ›
                  </button>
                  <button
                    type="button"
                    className="btn-pagination-nav"
                    disabled={stockPage >= stockTotalPages}
                    onClick={() => setStockPage(stockTotalPages)}
                    title="Last Page"
                  >
                    »
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Tab 2: Stock Movement Ledger */
        <div className="stock-tab-content">
          {ledgerError && (
            <ErrorMessage message={ledgerError?.data?.message || "Failed to load audit ledger"} />
          )}

          {isLedgerLoading ? (
            <Loader variant="table" columns={10} rows={8} label="Loading movement audit ledger..." />
          ) : movements.length === 0 ? (
            <div className="stock-empty-state">
              <div className="empty-icon">📋</div>
              <h3>No stock movements recorded yet</h3>
              <p>Purchases, GST/Non-GST sales, and manual adjustments will automatically generate an immutable audit trail here.</p>
            </div>
          ) : (
            <div className="stock-table-card">
              <div className="table-responsive">
                <table className="stock-grid-table">
                  <thead>
                    <tr>
                      <th style={{ width: "54px", textAlign: "center" }}>Sr. No.</th>
                      <th>Date &amp; Time</th>
                      <th>Product</th>
                      <th>Movement Type</th>
                      <th>Reference / Invoice</th>
                      <th className="cell-num">Quantity</th>
                      <th className="cell-num">Stock Before</th>
                      <th className="cell-num">Stock After</th>
                      <th>User</th>
                      <th>Notes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedMovements.map((mov, idx) => {
                      const isOut = mov.movementType === "OUT";
                      const isIn = mov.movementType === "IN";
                      const srNo = (ledgerPage - 1) * ledgerPageSize + idx + 1;

                      return (
                        <tr key={mov.id}>
                          <td style={{ textAlign: "center", fontWeight: 600, color: "#64748b", fontVariantNumeric: "tabular-nums" }}>
                            {srNo}
                          </td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            {mov.movementDate ? new Date(mov.movementDate).toLocaleString("en-IN") : "—"}
                          </td>
                          <td className="stock-mov-product-cell" title={`${mov.productName || ""} (${mov.productCode || ""})`}>
                            <div style={{ display: "inline-flex", alignItems: "center", gap: "6px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "260px" }}>
                              {mov.productCode && <span className="stock-sku-badge">{mov.productCode}</span>}
                              <strong className="stock-mov-product-name" style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                {mov.productName}
                              </strong>
                            </div>
                          </td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            <span
                              className={`mov-badge mov-badge--${
                                isIn ? "in" : isOut ? "out" : "adj"
                              }`}
                            >
                              {isIn ? "📥 Inward (from Supplier)" : isOut ? "📤 Outward (to Customer)" : "⚖️ Adjustment (Warehouse)"}
                            </span>
                          </td>
                          <td style={{ whiteSpace: "nowrap" }}>
                            <strong>{mov.referenceType}</strong>
                            {mov.referenceNumber && (
                              <span className="ref-number"> ({mov.referenceNumber})</span>
                            )}
                          </td>
                          <td className={`cell-num font-bold ${isIn ? "text-emerald" : isOut ? "text-rose" : "text-primary"}`} style={{ whiteSpace: "nowrap" }}>
                            {isIn ? `+${mov.quantity}` : isOut ? `-${mov.quantity}` : `${mov.quantity}`} PCS
                          </td>
                          <td className="cell-num" style={{ whiteSpace: "nowrap" }}>{mov.stockBefore} PCS</td>
                          <td className="cell-num font-bold" style={{ whiteSpace: "nowrap" }}>{mov.stockAfter} PCS</td>
                          <td style={{ whiteSpace: "nowrap" }}>{mov.performedByName || "System"}</td>
                          <td className="notes-col" title={mov.notes || ""}>
                            {mov.notes || "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Integrated Movement Ledger Pagination Footer */}
              <div className="stock-pagination">
                <div className="pagination-left">
                  <span className="pagination-entries-info">
                    Showing <strong style={{ color: "#0f172a" }}>{ledgerStartIndex}</strong> to{" "}
                    <strong style={{ color: "#0f172a" }}>{ledgerEndIndex}</strong> of{" "}
                    <strong style={{ color: "#0f172a" }}>{ledgerTotalCount}</strong> movements
                  </span>
                  <div className="pagination-pagesize-wrap">
                    <span className="pagesize-label">Rows per page:</span>
                    <select
                      className="pagination-pagesize-select"
                      value={ledgerPageSize}
                      onChange={(e) => {
                        setLedgerPageSize(Number(e.target.value));
                        setLedgerPage(1);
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
                    disabled={ledgerPage <= 1}
                    onClick={() => setLedgerPage(1)}
                    title="First Page"
                  >
                    «
                  </button>
                  <button
                    type="button"
                    className="btn-pagination-nav"
                    disabled={ledgerPage <= 1}
                    onClick={() => setLedgerPage((p) => Math.max(p - 1, 1))}
                    title="Previous Page"
                  >
                    ‹
                  </button>

                  {renderPaginationButtons(ledgerPage, ledgerTotalPages, setLedgerPage)}

                  <button
                    type="button"
                    className="btn-pagination-nav"
                    disabled={ledgerPage >= ledgerTotalPages}
                    onClick={() => setLedgerPage((p) => Math.min(p + 1, ledgerTotalPages))}
                    title="Next Page"
                  >
                    ›
                  </button>
                  <button
                    type="button"
                    className="btn-pagination-nav"
                    disabled={ledgerPage >= ledgerTotalPages}
                    onClick={() => setLedgerPage(ledgerTotalPages)}
                    title="Last Page"
                  >
                    »
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Adjust Dialog */}
      {adjustModalOpen && (
        <StockAdjustmentDialog
          onClose={() => setAdjustModalOpen(false)}
          onSave={handleSaveAdjustment}
          isLoading={isAdjusting}
          error={adjustError}
          products={stockItems.map((it) => ({
            id: it.productId,
            name: it.productName,
            productName: it.productName,
            code: it.productCode,
            productCode: it.productCode,
            sku: it.sku,
            currentStock: it.currentStock,
          }))}
          companyId={activeCompany?.id}
        />
      )}
    </div>
  );
}
