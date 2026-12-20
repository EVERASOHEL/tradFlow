import { useState } from "react";
import Button from "../../../components/common/Button/Button";
import ErrorMessage from "../../../components/common/ErrorMessage/ErrorMessage";
import Loader from "../../../components/common/Loader/Loader";
import { useActiveCompany } from "../../../hooks/useActiveCompany";
import {
  useGetImportsQuery,
  useCreateImportMutation,
  useUpdateImportStageMutation,
  useDeleteImportMutation,
  useGetSuppliersQuery,
  useGetMarketRatesQuery,
} from "../purchasesApi";
import ImportStageModal from "../components/ImportStageModal";
import "../purchases.css";

export default function ImportsPage() {
  const { activeCompany } = useActiveCompany();
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [modeFilter, setModeFilter] = useState("");

  const [activeShipment, setActiveShipment] = useState(null); // For edit/stepper
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createDefaultMode, setCreateDefaultMode] = useState("LCL");

  // Queries
  const { data: suppliers = [] } = useGetSuppliersQuery(activeCompany?.id);
  const { data, isLoading, isFetching, error, refetch } = useGetImportsQuery({
    companyId: activeCompany?.id,
    page: Math.max(page - 1, 0),
    size: pageSize,
    search: search.trim(),
    status: statusFilter,
    shipmentMode: modeFilter,
  }, { skip: !activeCompany?.id });

  const [createImport, createState] = useCreateImportMutation();
  const [updateImportStage, updateState] = useUpdateImportStageMutation();
  const [deleteImport] = useDeleteImportMutation();
  const { data: marketRates, isFetching: isFetchingRates, refetch: refetchRates } = useGetMarketRatesQuery(false);

  const shipments = data?.records || [];
  const totalCount = data?.totalCount || 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const startIndex = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIndex = Math.min(page * pageSize, totalCount);

  // Quick KPI calculations
  const totalRmbSum = shipments.reduce((sum, s) => sum + Number(s.totalRmb || s.rmbPrice || 0), 0);
  const totalLandedCostSum = shipments.reduce((sum, s) => sum + Number(s.landedCost || 0), 0);
  const lclCount = shipments.filter((s) => (s.shipmentMode || "LCL").toUpperCase() === "LCL").length;
  const fclCount = shipments.filter((s) => (s.shipmentMode || "").toUpperCase() === "FCL").length;

  const formatCurrency = (val) =>
    `₹${Number(val || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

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

  const handleSaveShipment = async (payload) => {
    try {
      if (activeShipment?.id) {
        await updateImportStage({ id: activeShipment.id, ...payload }).unwrap();
      } else {
        await createImport(payload).unwrap();
      }
      setActiveShipment(null);
      setCreateModalOpen(false);
      refetch();
    } catch {
      // Handled in modal
    }
  };

  const handleDelete = async (shipment) => {
    if (window.confirm(`Delete import shipment record "${shipment.importNumber}"?`)) {
      try {
        await deleteImport(shipment.id).unwrap();
        refetch();
      } catch (err) {
        alert(err?.data?.message || "Failed to delete import shipment");
      }
    }
  };

  const getStageBadgeClass = (st) => {
    const s = String(st || "").toUpperCase();
    if (s === "ORDERED") return "stage-badge--ordered";
    if (s === "IN_PRODUCTION") return "stage-badge--production";
    if (s === "SHIPPED") return "stage-badge--shipped";
    if (s === "PORT_ARRIVED") return "stage-badge--port";
    if (s === "CUSTOMS_CLEARING") return "stage-badge--customs";
    if (s === "WAREHOUSE_RECEIVED") return "stage-badge--warehouse";
    if (s === "COMPLETED") return "stage-badge--completed";
    return "stage-badge--ordered";
  };

  return (
    <div className="purchase-page">
      {/* Page Header */}
      <div className="purchase-page-heading">
        <div>
          <p className="access-kicker">International Sourcing &amp; Freight Logistics</p>
          <h1>Import Shipments (LCL &amp; FCL)</h1>
        </div>
        <div className="heading-actions" style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setCreateDefaultMode("FCL");
              setCreateModalOpen(true);
            }}
            disabled={!activeCompany}
          >
            🚢 + Book FCL Container
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setCreateDefaultMode("LCL");
              setCreateModalOpen(true);
            }}
            disabled={!activeCompany}
          >
            📦 + Book LCL / Import
          </Button>
        </div>
      </div>

      {!activeCompany && (
        <div className="product-global-notice">
          <span>ℹ Please select an active company workspace from the top bar to track international import shipments.</span>
        </div>
      )}

      {/* KPI Cards Strip */}
      <div className="purchase-kpi-grid">
        <div className="purchase-kpi-card" style={{ borderLeft: "3px solid #2563eb" }}>
          <span className="kpi-label">Active Shipments</span>
          <span className="kpi-val">{totalCount}</span>
          <span className="kpi-sub">{lclCount} LCL · {fclCount} FCL in pipeline</span>
        </div>

        <div className="purchase-kpi-card" style={{ borderLeft: "3px solid #d97706" }}>
          <span className="kpi-label">Total RMB Committed</span>
          <span className="kpi-val" style={{ color: "#d97706" }}>¥{totalRmbSum.toLocaleString()}</span>
          <span className="kpi-sub">Order billing in Chinese Yuan</span>
        </div>

        <div className="purchase-kpi-card" style={{ borderLeft: "3px solid #059669" }}>
          <span className="kpi-label">Total Landed Value</span>
          <span className="kpi-val" style={{ color: "#059669" }}>{formatCurrency(totalLandedCostSum)}</span>
          <span className="kpi-sub">Goods + Agent + Freight + Duty</span>
        </div>

        {/* Live Market Benchmark Rates Card in Top Empty Space */}
        <div
          className="purchase-kpi-card"
          style={{
            gridColumn: "span 2",
            borderLeft: "3px solid #8b5cf6",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "6px 10px",
            background: "#ffffff",
          }}
        >
          {/* Top row: Label + Live Status + Refresh */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
              <span style={{ fontSize: "12px" }}>⚡</span>
              <span className="kpi-label" style={{ fontWeight: 700, color: "#1e293b", margin: 0, textTransform: "uppercase" }}>
                Live Benchmark Rates
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <span
                style={{
                  fontSize: "9px",
                  fontWeight: 700,
                  padding: "1px 6px",
                  borderRadius: "10px",
                  background: marketRates?.status === "LIVE" ? "#dcfce7" : "#f1f5f9",
                  color: marketRates?.status === "LIVE" ? "#15803d" : "#475569",
                  textTransform: "uppercase",
                  lineHeight: "1.3",
                }}
              >
                {marketRates?.status || "LIVE"}
              </span>
              <button
                type="button"
                onClick={() => refetchRates()}
                disabled={isFetchingRates}
                title="Refresh live benchmark rates"
                style={{
                  padding: "1px 6px",
                  fontSize: "10px",
                  fontWeight: 600,
                  background: "#f8fafc",
                  border: "1px solid #cbd5e1",
                  borderRadius: "4px",
                  cursor: isFetchingRates ? "not-allowed" : "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "3px",
                  color: "#334155",
                  height: "20px",
                  lineHeight: "1",
                }}
              >
                {isFetchingRates ? "⏳" : "🔄 Refresh"}
              </button>
            </div>
          </div>

          {/* Bottom row: The 3 benchmark values side by side */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: "8px",
              marginTop: "2px",
            }}
          >
            {/* Forex */}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "10px", color: "#64748b", fontWeight: 500, lineHeight: 1.2 }}>
                Forex (CNY/INR)
              </span>
              <span style={{ fontSize: "12.5px", fontWeight: 800, color: "#16a34a", lineHeight: 1.2 }}>
                1¥ = ₹{marketRates?.exchangeRate ? Number(marketRates.exchangeRate).toFixed(2) : "14.19"}
              </span>
            </div>

            {/* Divider */}
            <div style={{ width: "1px", height: "22px", background: "#e2e8f0" }} />

            {/* Silver */}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "10px", color: "#64748b", fontWeight: 500, lineHeight: 1.2 }}>
                Silver Benchmark
              </span>
              <span style={{ fontSize: "12.5px", fontWeight: 800, color: "#334155", lineHeight: 1.2 }}>
                ₹{marketRates?.silverRate ? Number(marketRates.silverRate).toLocaleString("en-IN", { maximumFractionDigits: 0 }) : "1,68,714"}
                <span style={{ fontSize: "9.5px", fontWeight: 500, color: "#64748b" }}>/kg</span>
              </span>
            </div>

            {/* Divider */}
            <div style={{ width: "1px", height: "22px", background: "#e2e8f0" }} />

            {/* Copper */}
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span style={{ fontSize: "10px", color: "#64748b", fontWeight: 500, lineHeight: 1.2 }}>
                Copper Benchmark
              </span>
              <span style={{ fontSize: "12.5px", fontWeight: 800, color: "#b45309", lineHeight: 1.2 }}>
                ₹{marketRates?.copperRate ? Number(marketRates.copperRate).toLocaleString("en-IN", { maximumFractionDigits: 0 }) : "1,347"}
                <span style={{ fontSize: "9.5px", fontWeight: 500, color: "#64748b" }}>/kg</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="purchase-toolbar">
        <div className="purchase-toolbar__left">
          <div className="product-search-box">
            <span className="search-icon" aria-hidden="true">🔍</span>
            <input
              className="product-search-input"
              placeholder="Search by import ref, supplier, container, B/L..."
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
            value={modeFilter}
            onChange={(e) => {
              setModeFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Modes (LCL &amp; FCL)</option>
            <option value="LCL">📦 LCL Cargo</option>
            <option value="FCL">🚢 FCL Container</option>
          </select>

          <select
            className="product-select-filter"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Stages</option>
            <option value="ORDERED">Ordered</option>
            <option value="IN_PRODUCTION">In Production</option>
            <option value="SHIPPED">Shipped (Sea LCL / FCL)</option>
            <option value="PORT_ARRIVED">Port Arrived</option>
            <option value="CUSTOMS_CLEARING">Customs Clearance</option>
            <option value="WAREHOUSE_RECEIVED">Warehouse Received</option>
            <option value="COMPLETED">Completed</option>
          </select>
        </div>

        <span className="product-count-badge">
          {totalCount} Shipment{totalCount === 1 ? "" : "s"}
        </span>
      </div>

      {error && (
        <ErrorMessage style={{ marginBottom: "12px" }}>
          {error?.data?.message || error?.error || "Error loading shipments."}
        </ErrorMessage>
      )}

      {/* High-Density Pipeline Table */}
      <div className="product-table-wrapper">
        <table className="product-table">
          <thead>
            <tr>
              <th style={{ width: "130px" }}>Import Ref</th>
              <th>Mode</th>
              <th>Supplier / Factory</th>
              <th>Order Date</th>
              <th style={{ textAlign: "right" }}>Total RMB (¥)</th>
              <th style={{ textAlign: "right" }}>Ex. Rate</th>
              <th style={{ textAlign: "right" }}>Purchase (₹)</th>
              <th style={{ textAlign: "right" }}>Landed Cost (₹)</th>
              <th>Shipping Date</th>
              <th>Port Arrival</th>
              <th>Customs Status</th>
              <th style={{ textAlign: "center" }}>Pipeline Stage</th>
              <th style={{ width: "120px", textAlign: "right" }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <Loader variant="rows" columns={13} rows={6} />
            ) : shipments.length === 0 ? (
              <tr>
                <td colSpan={13} style={{ textAlign: "center", padding: "36px 0", color: "#64748b" }}>
                  No import shipments found. Click <strong>+ Book LCL / Import</strong> or <strong>+ Book FCL Container</strong> to initiate your order.
                </td>
              </tr>
            ) : (
              shipments.map((s) => {
                const mode = (s.shipmentMode || "LCL").toUpperCase();
                const isFcl = mode === "FCL";
                return (
                <tr key={s.id}>
                  <td className="product-code-col" style={{ whiteSpace: "nowrap" }}>
                    <span
                      style={{ cursor: "pointer", color: "#2563eb", textDecoration: "underline", fontWeight: 600 }}
                      onClick={() => setActiveShipment(s)}
                      title={s.blNumber ? `B/L: ${s.blNumber}` : undefined}
                    >
                      {s.importNumber}
                    </span>
                    {s.totalBoxes > 0 && (
                      <span style={{ marginLeft: "6px", fontSize: "10px", color: "#0284c7", fontWeight: 600 }}>
                        📦 {s.totalBoxes} Boxes
                      </span>
                    )}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {isFcl ? (
                      <span
                        className="import-mode-badge import-mode-badge--fcl"
                        title={s.containerNumber ? `Container: ${s.containerNumber}` : "Full Container Load"}
                      >
                        🚢 FCL · {s.containerSize || "20FT"} ×{s.containerCount || 1}
                      </span>
                    ) : (
                      <span
                        className="import-mode-badge import-mode-badge--lcl"
                        title={s.totalCbm ? `Volume: ${s.totalCbm} CBM` : "Less than Container Load"}
                      >
                        📦 LCL{s.totalCbm ? ` · ${Number(s.totalCbm)} CBM` : ""}
                      </span>
                    )}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }} title={`${s.supplierName || ""} ${s.supplierCountry ? `(${s.supplierCountry})` : ""}`}>
                    <strong style={{ maxWidth: "220px", display: "inline-block", verticalAlign: "middle", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {s.supplierName || "—"}
                    </strong>
                    {s.supplierCountry && (
                      <span style={{ color: "#64748b", marginLeft: "4px", fontSize: "10.5px" }}>
                        ({s.supplierCountry})
                      </span>
                    )}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>{s.orderDate || "—"}</td>
                  <td style={{ textAlign: "right", fontFamily: "monospace", fontWeight: 600, whiteSpace: "nowrap" }}>
                    ¥{Number(s.totalRmb || s.rmbPrice || 0).toLocaleString()}
                  </td>
                  <td style={{ textAlign: "right", fontFamily: "monospace", color: "#64748b", whiteSpace: "nowrap" }}>
                    {s.exchangeRate ? Number(s.exchangeRate).toFixed(2) : "—"}
                  </td>
                  <td style={{ textAlign: "right", fontFamily: "monospace", whiteSpace: "nowrap" }}>
                    {formatCurrency(s.totalPurchaseValue)}
                  </td>
                  <td
                    style={{ textAlign: "right", fontFamily: "monospace", fontWeight: 700, color: "#059669", whiteSpace: "nowrap" }}
                    title={Number(s.agentCharges || 0) > 0 ? `Agent Fee: ${formatCurrency(s.agentCharges)}` : ""}
                  >
                    <span>{formatCurrency(s.landedCost)}</span>
                    {Number(s.agentCharges || 0) > 0 && (
                      <span style={{ marginLeft: "4px", fontSize: "9.5px", color: "#9a3412", fontWeight: 500, background: "#ffedd5", padding: "1px 4px", borderRadius: "3px" }}>
                        Fee: {formatCurrency(s.agentCharges)}
                      </span>
                    )}
                  </td>
                  <td style={{ whiteSpace: "nowrap" }}>{s.goodsLoadingDate || "—"}</td>
                  <td style={{ whiteSpace: "nowrap" }}>{s.portArrivalDate || "—"}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {s.customsStatus ? (
                      <span className="badge-gst">{s.customsStatus}</span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td style={{ textAlign: "center", whiteSpace: "nowrap" }}>
                    <span className={`stage-badge ${getStageBadgeClass(s.status)}`}>
                      {s.status || "ORDERED"}
                    </span>
                  </td>
                  <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                    <div className="table-actions" style={{ justifyContent: "flex-end" }}>
                      <button
                        type="button"
                        className="table-btn-spec"
                        title="Update shipment stage"
                        onClick={() => setActiveShipment(s)}
                      >
                        🚚 Update
                      </button>
                      <button
                        type="button"
                        className="table-btn-icon danger"
                        title="Delete shipment"
                        onClick={() => handleDelete(s)}
                      >
                        🗑
                      </button>
                    </div>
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
            <strong style={{ color: "#0f172a" }}>{totalCount}</strong> shipments
            {isFetching && <span style={{ marginLeft: "8px", fontStyle: "italic", fontSize: "10.5px" }}>(refreshing...)</span>}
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

      {/* Stepper Modal */}
      {(createModalOpen || activeShipment) && (
        <ImportStageModal
          shipment={activeShipment}
          defaultShipmentMode={createDefaultMode}
          onClose={() => {
            setActiveShipment(null);
            setCreateModalOpen(false);
          }}
          onSave={handleSaveShipment}
          isLoading={createState.isLoading || updateState.isLoading}
          error={createState.error || updateState.error}
          suppliers={suppliers}
          companyId={activeCompany?.id}
        />
      )}
    </div>
  );
}

