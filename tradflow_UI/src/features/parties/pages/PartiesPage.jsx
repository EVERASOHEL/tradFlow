import React, { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../hooks/useAuth";
import { usePermissions } from "../../../hooks/usePermissions";
import {
  useGetPartiesQuery,
  useTogglePartyActiveMutation,
  useDeletePartyMutation,
} from "../../purchases/purchasesApi";
import { ROUTES } from "../../../constants/route.constants";
import PartyDialog from "../components/PartyDialog";
import Loader from "../../../components/common/Loader/Loader";
import "./parties.css";

export default function PartiesPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isAdmin, hasPermission } = usePermissions();
  const canManageParties = isAdmin || hasPermission("PARTY_MANAGE");
  const activeCompany = useSelector((state) => state.company?.activeCompany);

  const [activeTab, setActiveTab] = useState("ALL"); // ALL | CHINA_SUPPLIERS | DOMESTIC_SUPPLIERS
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL"); // ALL | ACTIVE | INACTIVE
  const [viewMode, setViewMode] = useState("TABLE"); // TABLE | CARDS
  const [copiedId, setCopiedId] = useState(null);
  const [hoverTooltip, setHoverTooltip] = useState(null);

  const showFullTooltipIfTruncated = (e, fullText) => {
    if (!fullText) return;
    const el = e.currentTarget;
    if (el.scrollWidth > el.clientWidth) {
      const rect = el.getBoundingClientRect();
      setHoverTooltip({
        text: fullText,
        top: rect.bottom + 6,
        left: Math.min(rect.left, window.innerWidth - 380),
      });
    }
  };

  // Sorting
  const [sortField, setSortField] = useState("id");
  const [sortAsc, setSortAsc] = useState(true);

  // Pagination (Default 25 rows per page)
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Dropdown states
  const [openActionMenuId, setOpenActionMenuId] = useState(null);
  const [addDropdownOpen, setAddDropdownOpen] = useState(false);

  // Drawer state for Quick View
  const [viewDrawerParty, setViewDrawerParty] = useState(null);

  // Dialog states
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selectedParty, setSelectedParty] = useState(null);
  const [defaultPartyType, setDefaultPartyType] = useState("SUPPLIER");
  const [defaultCountryPreset, setDefaultCountryPreset] = useState("CN");
  const [actionError, setActionError] = useState("");

  const { data: allParties = [], isLoading, refetch } = useGetPartiesQuery(
    { companyId: activeCompany?.id, type: "ALL" },
    { skip: !activeCompany?.id }
  );

  const [togglePartyActive, { isLoading: isToggling }] = useTogglePartyActiveMutation();
  const [deleteParty, { isLoading: isDeleting }] = useDeletePartyMutation();

  // Close menus on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (!event.target.closest(".row-action-menu-wrap")) {
        setOpenActionMenuId(null);
      }
      if (!event.target.closest(".btn-new-party-wrap")) {
        setAddDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Counts and Categorization
  const customersCount = useMemo(
    () => allParties.filter((p) => p.partyType === "CUSTOMER").length,
    [allParties]
  );
  const chinaSuppliersCount = useMemo(
    () =>
      allParties.filter(
        (p) => (p.partyType === "SUPPLIER" || !p.partyType) && (p.country === "China" || p.currencyCode === "CNY")
      ).length,
    [allParties]
  );
  const domesticSuppliersCount = useMemo(
    () =>
      allParties.filter(
        (p) => (p.partyType === "SUPPLIER" || !p.partyType) && p.country !== "China" && p.currencyCode !== "CNY"
      ).length,
    [allParties]
  );
  const activeCount = useMemo(
    () => allParties.filter((p) => p.active !== false).length,
    [allParties]
  );

  // Filtered and Sorted Parties
  const filteredParties = useMemo(() => {
    let result = allParties.filter((party) => {
      // Tab filter
      if (activeTab === "CUSTOMERS") {
        if (party.partyType !== "CUSTOMER") return false;
      } else if (activeTab === "CHINA_SUPPLIERS") {
        if (party.partyType === "CUSTOMER") return false;
        if (party.country !== "China" && party.currencyCode !== "CNY") {
          return false;
        }
      } else if (activeTab === "DOMESTIC_SUPPLIERS") {
        if (party.partyType === "CUSTOMER") return false;
        if (party.country === "China" || party.currencyCode === "CNY") {
          return false;
        }
      }

      // Status filter
      if (statusFilter === "ACTIVE" && party.active === false) return false;
      if (statusFilter === "INACTIVE" && party.active !== false) return false;

      // Search term filter
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase().trim();
        const matchName = party.partyName?.toLowerCase().includes(q);
        const matchContact = party.contactPerson?.toLowerCase().includes(q);
        const matchEmail = party.email?.toLowerCase().includes(q);
        const matchPhone = party.phone?.toLowerCase().includes(q);
        const matchCity = party.address?.toLowerCase().includes(q);
        const matchGst = party.gstin?.toLowerCase().includes(q);
        if (
          !matchName &&
          !matchContact &&
          !matchEmail &&
          !matchPhone &&
          !matchCity &&
          !matchGst
        ) {
          return false;
        }
      }

      return true;
    });

    // Sorting
    result.sort((a, b) => {
      let valA = a[sortField] || "";
      let valB = b[sortField] || "";
      if (typeof valA === "string") valA = valA.toLowerCase();
      if (typeof valB === "string") valB = valB.toLowerCase();

      if (valA < valB) return sortAsc ? -1 : 1;
      if (valA > valB) return sortAsc ? 1 : -1;
      return 0;
    });

    return result;
  }, [allParties, activeTab, statusFilter, searchTerm, sortField, sortAsc]);

  // Paginated records (Default 10 rows per page)
  const totalItems = filteredParties.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  
  // Safe current page within totalPages
  const validCurrentPage = Math.min(currentPage, totalPages);
  
  const paginatedParties = useMemo(() => {
    const start = (validCurrentPage - 1) * pageSize;
    return filteredParties.slice(start, start + pageSize);
  }, [filteredParties, validCurrentPage, pageSize]);

  const handleSort = (field) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  const handleOpenAddSpecific = (partyType = "SUPPLIER", countryPreset = "IN") => {
    setSelectedParty(null);
    setDefaultPartyType(partyType);
    setDefaultCountryPreset(countryPreset);
    setAddDropdownOpen(false);
    setDialogOpen(true);
  };

  const handleOpenEdit = (party) => {
    setSelectedParty(party);
    setDefaultPartyType(party.partyType || "SUPPLIER");
    setOpenActionMenuId(null);
    setDialogOpen(true);
  };

  const handleToggleActive = async (party) => {
    if (!canManageParties) return;
    try {
      setActionError("");
      setOpenActionMenuId(null);
      await togglePartyActive(party.id).unwrap();
    } catch (err) {
      setActionError(err?.data?.message || "Failed to update supplier status");
    }
  };

  const handleDelete = async (party) => {
    if (!canManageParties) return;
    if (!window.confirm(`Are you sure you want to delete ${party.partyName}?`)) {
      return;
    }
    try {
      setActionError("");
      setOpenActionMenuId(null);
      await deleteParty(party.id).unwrap();
      if (viewDrawerParty?.id === party.id) {
        setViewDrawerParty(null);
      }
    } catch (err) {
      setActionError(err?.data?.message || "Failed to delete supplier");
    }
  };

  const handleCopyTaxId = (taxId, id, e) => {
    if (e) e.stopPropagation();
    if (!taxId) return;
    navigator.clipboard.writeText(taxId);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  const formatCleanPhone = (phone) => {
    if (!phone) return "";
    return phone.replace(/[^\d+]/g, "").replace(/\+/g, "");
  };

  return (
    <div className="parties-page">
      {/* 1. TOP COMPACT HEADER */}
      <div className="parties-page__header">
        <div className="parties-header-left">
          <div className="parties-header-icon" style={{ background: "linear-gradient(135deg, #1e40af 0%, #3b82f6 100%)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "8px", width: "36px", height: "36px" }}>
            <span style={{ fontSize: "1.1rem" }}>👥</span>
          </div>
          <div className="parties-header-text">
            <div className="parties-breadcrumb-mini">
              <span>Workspace</span>
              <span className="crumb-sep">/</span>
              <span className="crumb-active">Parties &amp; Ledgers (Customers &amp; Suppliers)</span>
            </div>
            <h1 className="parties-title">Parties &amp; Ledgers Directory</h1>
          </div>
        </div>

        <div className="parties-actions">
          <div className="parties-quick-stat-badge">
            <span className="stat-dot-live">●</span>
            <span>{allParties.length} Parties ({customersCount} Customers, {chinaSuppliersCount + domesticSuppliersCount} Suppliers)</span>
          </div>

          <div className="btn-new-party-wrap">
            <button
              type="button"
              className="btn-new-party-main"
              onClick={() => setAddDropdownOpen((prev) => !prev)}
              disabled={!canManageParties}
              title={!canManageParties ? "PARTY_MANAGE permission required to create parties" : "Add new party"}
            >
              <span className="btn-plus-symbol">＋</span>
              <span>New Party</span>
              <span className="btn-dropdown-arrow">{addDropdownOpen ? "▲" : "▼"}</span>
            </button>
            {addDropdownOpen && (
              <div className="party-add-dropdown-menu">
                <button
                  type="button"
                  className="party-add-dropdown-item"
                  onClick={() => handleOpenAddSpecific("CUSTOMER", "IN")}
                >
                  <span className="dropdown-item-icon">👤</span>
                  <span>+ Customer / Buyer (Client)</span>
                </button>
                <button
                  type="button"
                  className="party-add-dropdown-item"
                  onClick={() => handleOpenAddSpecific("SUPPLIER", "CN")}
                >
                  <span className="dropdown-item-icon">🇨🇳</span>
                  <span>+ China Factory (CNY)</span>
                </button>
                <button
                  type="button"
                  className="party-add-dropdown-item"
                  onClick={() => handleOpenAddSpecific("SUPPLIER", "IN")}
                >
                  <span className="dropdown-item-icon">🇮🇳</span>
                  <span>+ Domestic Vendor (INR)</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 2. COMPACT KPI SUMMARY TILES (4-Column Single Row) */}
      <div className="parties-metric-cards-grid">
        {/* Customers / Buyers */}
        <div
          className={`kpi-card ${activeTab === "CUSTOMERS" ? "kpi-card--active" : ""}`}
          onClick={() => {
            setActiveTab("CUSTOMERS");
            setCurrentPage(1);
          }}
          title="Filter Registered Customers (Buyers)"
          style={{ cursor: "pointer" }}
        >
          <div className="kpi-card-left">
            <div className="kpi-card-icon-wrap" style={{ background: "#eff6ff", color: "#1d4ed8" }}>
              <span>👤</span>
            </div>
            <div className="kpi-card-content">
              <div className="kpi-card-label-row">
                <span className="kpi-card-title" style={{ color: "#1d4ed8" }}>CUSTOMERS &amp; BUYERS</span>
                <span className="kpi-badge-pill" style={{ background: "#dbeafe", color: "#1e40af" }}>Debtors</span>
              </div>
              <div className="kpi-card-value-row">
                <span className="kpi-card-number">{customersCount}</span>
                <span className="kpi-card-sub">Trade Clients</span>
              </div>
            </div>
          </div>
          <span className="kpi-arrow">→</span>
        </div>

        {/* China Factory Hub */}
        <div
          className={`kpi-card ${activeTab === "CHINA_SUPPLIERS" ? "kpi-card--active" : ""}`}
          onClick={() => {
            setActiveTab("CHINA_SUPPLIERS");
            setCurrentPage(1);
          }}
          title="Filter CNC China Factories"
          style={{ cursor: "pointer" }}
        >
          <div className="kpi-card-left">
            <div className="kpi-card-icon-wrap kpi-icon--blue">
              <span>🇨🇳</span>
            </div>
            <div className="kpi-card-content">
              <div className="kpi-card-label-row">
                <span className="kpi-card-title title--blue">CNC CHINA HUB</span>
                <span className="kpi-badge-pill pill--cny">CNY ¥</span>
              </div>
              <div className="kpi-card-value-row">
                <span className="kpi-card-number">{chinaSuppliersCount}</span>
                <span className="kpi-card-sub">OEM Factories</span>
              </div>
            </div>
          </div>
          <span className="kpi-arrow">→</span>
        </div>

        {/* Domestic Supply */}
        <div
          className={`kpi-card ${activeTab === "DOMESTIC_SUPPLIERS" ? "kpi-card--active" : ""}`}
          onClick={() => {
            setActiveTab("DOMESTIC_SUPPLIERS");
            setCurrentPage(1);
          }}
          title="Filter Domestic Suppliers"
          style={{ cursor: "pointer" }}
        >
          <div className="kpi-card-left">
            <div className="kpi-card-icon-wrap kpi-icon--green">
              <span>🇮🇳</span>
            </div>
            <div className="kpi-card-content">
              <div className="kpi-card-label-row">
                <span className="kpi-card-title title--green">DOMESTIC SUPPLY</span>
                <span className="kpi-badge-pill pill--inr">INR ₹</span>
              </div>
              <div className="kpi-card-value-row">
                <span className="kpi-card-number">{domesticSuppliersCount}</span>
                <span className="kpi-card-sub">Local Distribution</span>
              </div>
            </div>
          </div>
          <span className="kpi-arrow">→</span>
        </div>

        {/* Total Parties */}
        <div
          className={`kpi-card ${activeTab === "ALL" ? "kpi-card--active" : ""}`}
          onClick={() => {
            setActiveTab("ALL");
            setCurrentPage(1);
          }}
          title="View All Parties"
          style={{ cursor: "pointer" }}
        >
          <div className="kpi-card-left">
            <div className="kpi-card-icon-wrap kpi-icon--cyan">
              <span>🌐</span>
            </div>
            <div className="kpi-card-content">
              <div className="kpi-card-label-row">
                <span className="kpi-card-title title--cyan">TOTAL PARTIES</span>
                <span className="kpi-badge-pill pill--live">● Live</span>
              </div>
              <div className="kpi-card-value-row">
                <span className="kpi-card-number">{allParties.length}</span>
                <span className="kpi-card-sub">All Accounts</span>
              </div>
            </div>
          </div>
          <span className="kpi-arrow">→</span>
        </div>
      </div>

      {actionError && (
        <div className="parties-action-error-alert">
          ⚠️ {actionError}
        </div>
      )}

      {/* 3. COMPACT SINGLE-ROW FILTER TOOLBAR */}
      <div className="parties-toolbar-container">
        <div className="parties-tab-pills">
          <button
            type="button"
            className={`tab-nav-btn ${activeTab === "CUSTOMERS" ? "tab-nav-btn--active" : ""}`}
            onClick={() => {
              setActiveTab("CUSTOMERS");
              setCurrentPage(1);
            }}
          >
            <span className="tab-btn-icon">👤</span>
            <span>Customers</span>
            <span className="tab-nav-chip">{customersCount}</span>
          </button>
          <button
            type="button"
            className={`tab-nav-btn ${activeTab === "CHINA_SUPPLIERS" ? "tab-nav-btn--active" : ""}`}
            onClick={() => {
              setActiveTab("CHINA_SUPPLIERS");
              setCurrentPage(1);
            }}
          >
            <span className="tab-btn-icon">🇨🇳</span>
            <span>China Factories</span>
            <span className="tab-nav-chip">{chinaSuppliersCount}</span>
          </button>
          <button
            type="button"
            className={`tab-nav-btn ${activeTab === "DOMESTIC_SUPPLIERS" ? "tab-nav-btn--active" : ""}`}
            onClick={() => {
              setActiveTab("DOMESTIC_SUPPLIERS");
              setCurrentPage(1);
            }}
          >
            <span className="tab-btn-icon">🇮🇳</span>
            <span>Domestic</span>
            <span className="tab-nav-chip">{domesticSuppliersCount}</span>
          </button>
          <button
            type="button"
            className={`tab-nav-btn ${activeTab === "ALL" ? "tab-nav-btn--active" : ""}`}
            onClick={() => {
              setActiveTab("ALL");
              setCurrentPage(1);
            }}
          >
            <span className="tab-btn-icon">🌐</span>
            <span>All Parties</span>
            <span className="tab-nav-chip">{allParties.length}</span>
          </button>
        </div>

        <div className="parties-toolbar-right">
          <div className="toolbar-search-input-wrap">
            <span className="toolbar-search-icon">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="11" cy="11" r="8"/>
                <line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
            </span>
            <input
              type="text"
              className="toolbar-search-input"
              placeholder="Search party, phone, GST..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
            />
            {searchTerm && (
              <button
                type="button"
                className="toolbar-search-clear"
                onClick={() => setSearchTerm("")}
              >
                ✕
              </button>
            )}
          </div>

          <select
            className="toolbar-select-status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setCurrentPage(1);
            }}
          >
            <option value="ALL">All Status ▾</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>

          <div className="toolbar-view-toggle">
            <button
              type="button"
              className={`btn-toggle-view ${viewMode === "TABLE" ? "btn-toggle-view--active" : ""}`}
              onClick={() => setViewMode("TABLE")}
              title="Table View"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="3" y1="12" x2="21" y2="12"/>
                <line x1="3" y1="6" x2="21" y2="6"/>
                <line x1="3" y1="18" x2="21" y2="18"/>
              </svg>
              <span>Table</span>
            </button>
            <button
              type="button"
              className={`btn-toggle-view ${viewMode === "CARDS" ? "btn-toggle-view--active" : ""}`}
              onClick={() => setViewMode("CARDS")}
              title="Compact Cards View"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="3" width="7" height="7"/>
                <rect x="14" y="3" width="7" height="7"/>
                <rect x="14" y="14" width="7" height="7"/>
                <rect x="3" y="14" width="7" height="7"/>
              </svg>
              <span>Cards</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4. CONTENT VIEW + INTEGRATED PAGINATION SHELL */}
      <div className="parties-table-shell">
      {viewMode === "TABLE" ? (
        <div className="parties-table-card">
          <div className="parties-table-overflow">
            <table className="parties-ui-table">
              <thead>
                <tr>
                  <th style={{ width: "36px", textAlign: "center" }} className="sortable-th" onClick={() => handleSort("id")}>
                    # <span className="th-sort-icon">↕</span>
                  </th>
                  <th style={{ minWidth: "200px" }} className="sortable-th" onClick={() => handleSort("partyName")}>
                    PARTY &amp; TYPE <span className="th-sort-icon">↕</span>
                  </th>
                  <th style={{ width: "160px" }} className="sortable-th" onClick={() => handleSort("contactPerson")}>
                    REPRESENTATIVE <span className="th-sort-icon">↕</span>
                  </th>
                  <th style={{ width: "90px", textAlign: "center" }} className="sortable-th" onClick={() => handleSort("country")}>
                    ORIGIN <span className="th-sort-icon">↕</span>
                  </th>
                  <th style={{ width: "70px", textAlign: "center" }} className="sortable-th" onClick={() => handleSort("currencyCode")}>
                    CURRENCY <span className="th-sort-icon">↕</span>
                  </th>
                  <th style={{ width: "120px" }}>
                    ORDERS
                  </th>
                  <th style={{ width: "140px" }} className="sortable-th" onClick={() => handleSort("gstin")}>
                    TAX ID / GSTIN <span className="th-sort-icon">↕</span>
                  </th>
                  <th style={{ width: "50px", textAlign: "center" }}>ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {isLoading ? (
                  <Loader variant="rows" columns={8} rows={8} />
                ) : paginatedParties.length === 0 ? (
                  <tr>
                    <td
                      colSpan="8"
                      style={{ textAlign: "center", padding: "3rem", color: "#64748b" }}
                    >
                      No parties found matching your criteria.
                    </td>
                  </tr>
                ) : (
                  paginatedParties.map((party, index) => {
                    const isChina =
                      party.country === "China" || party.currencyCode === "CNY";
                    const rowIndex = (validCurrentPage - 1) * pageSize + index + 1;

                    return (
                      <tr
                        key={party.id}
                        className={party.active === false ? "tr--inactive" : ""}
                      >
                        {/* Index */}
                        <td className="td-index" style={{ textAlign: "center" }}>{rowIndex}</td>

                        {/* Supplier Name & Origin */}
                        <td>
                          <div className="partner-profile-cell">
                            <div className="partner-avatar-badge">
                              {party.partyType === "CUSTOMER" ? "👤" : isChina ? "🇨🇳" : "🇮🇳"}
                            </div>
                            <div className="partner-title-wrap">
                              <span
                                className="partner-title-text partner-title-clickable"
                                title={party.partyName}
                                onClick={() => setViewDrawerParty(party)}
                                onMouseEnter={(e) => showFullTooltipIfTruncated(e, party.partyName)}
                                onMouseLeave={() => setHoverTooltip(null)}
                              >
                                {party.partyName}
                              </span>
                              <span style={{ 
                                fontSize: "0.65rem", 
                                fontWeight: 700, 
                                padding: "1px 6px", 
                                borderRadius: "4px",
                                flexShrink: 0,
                                background: party.partyType === "CUSTOMER" ? "#eff6ff" : "#f1f5f9",
                                color: party.partyType === "CUSTOMER" ? "#1d4ed8" : "#475569",
                                border: party.partyType === "CUSTOMER" ? "1px solid #bfdbfe" : "1px solid #cbd5e1"
                              }}>
                                {party.partyType === "CUSTOMER" ? "Buyer / Client" : "Supplier"}
                              </span>
                            </div>
                            {party.active !== false ? (
                              <span className="status-green-dot" title="Active Supplier">●</span>
                            ) : (
                              <span className="status-gray-dot" title="Inactive Supplier">●</span>
                            )}
                          </div>
                        </td>

                        {/* Contact Representative (Contact number hidden from table) */}
                        <td>
                          <div className="contact-inline-cell">
                            <span
                              className="contact-name-line"
                              title={party.contactPerson || "Sales Representative"}
                              onMouseEnter={(e) => showFullTooltipIfTruncated(e, party.contactPerson)}
                              onMouseLeave={() => setHoverTooltip(null)}
                            >
                              👤 {party.contactPerson || "Sales Rep"}
                            </span>
                            {party.email && (
                              <a
                                href={`mailto:${party.email}`}
                                className="contact-mini-chip chip--mail"
                                title={`Email: ${party.email}`}
                              >
                                ✉️
                              </a>
                            )}
                          </div>
                        </td>

                        {/* Origin */}
                        <td style={{ textAlign: "center" }}>
                          <span
                            className={`badge-type-pill ${
                              isChina ? "badge-type--china" : "badge-type--domestic"
                            }`}
                          >
                            {isChina ? "CN FACTORY" : "DOMESTIC"}
                          </span>
                        </td>

                        {/* Currency */}
                        <td style={{ textAlign: "center" }}>
                          <span
                            className={`badge-curr-pill ${
                              isChina
                                ? "badge-curr--cny"
                                : party.currencyCode === "INR"
                                ? "badge-curr--inr"
                                : "badge-curr--usd"
                            }`}
                          >
                            {party.currencyCode || (isChina ? "CNY" : "INR")}
                          </span>
                        </td>

                        {/* Direct Order Actions */}
                        <td>
                          <div className="sourcing-actions-wrap">
                            {party.partyType === "CUSTOMER" ? (
                              <button
                                type="button"
                                className="direct-connect-btn connect--sale"
                                title="Create Sales Invoice"
                                onClick={() => navigate(ROUTES.SALES || "/sales")}
                              >
                                <span>+ Invoice</span>
                              </button>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  className="direct-connect-btn connect--order"
                                  title="Create Purchase Order"
                                  onClick={() => navigate(ROUTES.PURCHASES || "/purchases")}
                                >
                                  <span>+ PO</span>
                                </button>
                                {isChina && (
                                  <button
                                    type="button"
                                    className="direct-connect-btn connect--import"
                                    title="Book Import Shipment (LCL / FCL)"
                                    onClick={() => navigate(ROUTES.IMPORTS || "/imports")}
                                  >
                                    <span>🚢 Import</span>
                                  </button>
                                )}
                              </>
                            )}
                          </div>
                        </td>

                        {/* Tax ID / USCI / GSTIN */}
                        <td>
                          {party.gstin ? (
                            <div
                              className="tax-id-copy-cell"
                              onClick={(e) => handleCopyTaxId(party.gstin, party.id, e)}
                              title="Click to copy Tax ID"
                            >
                              <span className="tax-code-text">{party.gstin}</span>
                              <span className="tax-copy-badge">
                                {copiedId === party.id ? "✓ Copied" : "📋"}
                              </span>
                            </div>
                          ) : (
                            <span className="tax-empty-dash" title="Unregistered Tax ID">— None</span>
                          )}
                        </td>

                        {/* Actions (3-dots) */}
                        <td style={{ textAlign: "center" }}>
                          <div className="row-action-menu-wrap">
                            <button
                              type="button"
                              className="btn-row-action-dots"
                              onClick={() =>
                                setOpenActionMenuId(
                                  openActionMenuId === party.id ? null : party.id
                                )
                              }
                              title="Actions"
                            >
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                                <circle cx="12" cy="5" r="2" />
                                <circle cx="12" cy="12" r="2" />
                                <circle cx="12" cy="19" r="2" />
                              </svg>
                            </button>

                            {openActionMenuId === party.id && (
                              <div className="row-action-floating-menu">
                                <button
                                  type="button"
                                  className="row-action-item"
                                  onClick={() => {
                                    setOpenActionMenuId(null);
                                    setViewDrawerParty(party);
                                  }}
                                >
                                  <span>🔍</span>
                                  <span>Quick Details</span>
                                </button>
                                {canManageParties && (
                                  <>
                                    <button
                                      type="button"
                                      className="row-action-item"
                                      onClick={() => handleOpenEdit(party)}
                                    >
                                      <span>✏️</span>
                                      <span>{party.partyType === "CUSTOMER" ? "Edit Customer" : "Edit Supplier"}</span>
                                    </button>
                                    <button
                                      type="button"
                                      className="row-action-item"
                                      onClick={() => handleToggleActive(party)}
                                      disabled={isToggling}
                                    >
                                      <span>🔄</span>
                                      <span>
                                        {party.active !== false ? "Mark Inactive" : "Mark Active"}
                                      </span>
                                    </button>
                                    <button
                                      type="button"
                                      className="row-action-item row-action-item--delete"
                                      onClick={() => handleDelete(party)}
                                      disabled={isDeleting}
                                    >
                                      <span>🗑️</span>
                                      <span>{party.partyType === "CUSTOMER" ? "Delete Customer" : "Delete Supplier"}</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* COMPACT CARDS VIEW (Suppliers Only) */
        <div className="parties-compact-cards-grid">
          {paginatedParties.map((party) => {
            const isChina =
              party.country === "China" || party.currencyCode === "CNY";
            const cleanPhone = formatCleanPhone(party.phone);

            return (
              <div
                key={party.id}
                className={`compact-partner-card ${party.active === false ? "card--inactive" : ""}`}
              >
                <div className="cpc-header">
                  <div className="cpc-brand-box">
                    <span className="cpc-flag">{party.partyType === "CUSTOMER" ? "👤" : isChina ? "🇨🇳" : "🇮🇳"}</span>
                    <div className="cpc-title-col">
                      <span
                        className="cpc-name"
                        title={party.partyName}
                        onClick={() => setViewDrawerParty(party)}
                      >
                        {party.partyName}
                      </span>
                      <span className="cpc-loc-sub">
                        📍 {party.address || (party.partyType === "CUSTOMER" ? (party.city || "Client Office") : isChina ? "Yueqing, China" : "India")}
                      </span>
                    </div>
                  </div>
                  <div className="cpc-top-pills">
                    <span
                      className={`badge-type-pill ${
                        party.partyType === "CUSTOMER" ? "badge-type--domestic" : isChina ? "badge-type--china" : "badge-type--domestic"
                      }`}
                      style={party.partyType === "CUSTOMER" ? { background: "#dbeafe", color: "#1e40af" } : {}}
                    >
                      {party.partyType === "CUSTOMER" ? "BUYER / DEBTOR" : isChina ? "CN FACTORY" : "DOMESTIC"}
                    </span>
                    {party.active !== false ? (
                      <span className="cpc-status-dot cpc-dot--active" title="Active Supplier" />
                    ) : (
                      <span className="cpc-status-dot cpc-dot--inactive" title="Inactive Supplier" />
                    )}
                  </div>
                </div>

                <div className="cpc-body">
                  <div className="cpc-meta-row">
                    <span className="cpc-meta-label">👤 Contact:</span>
                    <span className="cpc-meta-val">{party.contactPerson || "Sales Rep"}</span>
                  </div>

                  <div className="cpc-meta-row">
                    <span className="cpc-meta-label">📞 Phone:</span>
                    {party.phone ? (
                      <a
                        href={cleanPhone ? `https://wa.me/${cleanPhone}` : `tel:${party.phone}`}
                        target={cleanPhone ? "_blank" : undefined}
                        rel="noreferrer"
                        className="cpc-phone-link"
                      >
                        {party.phone}
                      </a>
                    ) : (
                      <span className="cpc-empty-val">—</span>
                    )}
                  </div>

                  <div className="cpc-meta-row">
                    <span className="cpc-meta-label">✉️ Email:</span>
                    {party.email ? (
                      <a href={`mailto:${party.email}`} className="cpc-email-link" title={party.email}>
                        {party.email}
                      </a>
                    ) : (
                      <span className="cpc-empty-val">—</span>
                    )}
                  </div>

                  <div className="cpc-meta-row">
                    <span className="cpc-meta-label">💳 Tax ID:</span>
                    {party.gstin ? (
                      <span
                        className="cpc-tax-code"
                        onClick={(e) => handleCopyTaxId(party.gstin, party.id, e)}
                        title="Click to copy Tax ID"
                      >
                        {party.gstin} {copiedId === party.id ? "✓" : "📋"}
                      </span>
                    ) : (
                      <span className="cpc-empty-val">— Unregistered</span>
                    )}
                  </div>

                  <div className="cpc-meta-row">
                    <span className="cpc-meta-label">💱 Currency:</span>
                    <span
                      className={`badge-curr-pill ${
                        isChina
                          ? "badge-curr--cny"
                          : party.currencyCode === "INR"
                          ? "badge-curr--inr"
                          : "badge-curr--usd"
                      }`}
                    >
                      {party.currencyCode || (isChina ? "CNY" : "INR")}
                    </span>
                  </div>
                </div>

                <div className="cpc-footer">
                  <div className="cpc-action-links">
                    {cleanPhone && (
                      <a
                        href={`https://wa.me/${cleanPhone}`}
                        target="_blank"
                        rel="noreferrer"
                        className="cpc-btn cpc-btn--wa"
                      >
                        💬 Chat
                      </a>
                    )}
                    {party.phone && (
                      <a href={`tel:${party.phone}`} className="cpc-btn cpc-btn--call">
                        📞 Call
                      </a>
                    )}
                    {party.partyType === "CUSTOMER" ? (
                      <button
                        type="button"
                        className="cpc-btn cpc-btn--sale"
                        onClick={() => navigate(ROUTES.SALES || "/sales")}
                        title="Create Sales Invoice"
                      >
                        + Invoice
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="cpc-btn cpc-btn--order"
                          onClick={() => navigate(ROUTES.PURCHASES || "/purchases")}
                          title="Create Purchase Order"
                        >
                          + PO
                        </button>
                        {isChina && (
                          <button
                            type="button"
                            className="cpc-btn cpc-btn--import"
                            onClick={() => navigate(ROUTES.IMPORTS || "/imports")}
                            title="Book Import Shipment"
                          >
                            🚢 Import
                          </button>
                        )}
                      </>
                    )}
                    <button
                      type="button"
                      className="cpc-btn cpc-btn--view"
                      onClick={() => setViewDrawerParty(party)}
                      title="View Details"
                    >
                      🔍
                    </button>
                    {canManageParties && (
                      <button
                        type="button"
                        className="cpc-btn cpc-btn--edit"
                        onClick={() => handleOpenEdit(party)}
                        title={party.partyType === "CUSTOMER" ? "Edit Customer" : "Edit Supplier"}
                      >
                        ✏️
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 5. TABLE FOOTER & PAGINATION */}
      <div className="parties-table-footer">
        <div className="pagination-left">
          <span className="pagination-entries-info">
            Showing{" "}
            <strong style={{ color: "#0f172a" }}>
              {totalItems > 0 ? (validCurrentPage - 1) * pageSize + 1 : 0}
            </strong>{" "}
            to{" "}
            <strong style={{ color: "#0f172a" }}>
              {Math.min(validCurrentPage * pageSize, totalItems)}
            </strong>{" "}
            of <strong style={{ color: "#0f172a" }}>{totalItems}</strong> parties
          </span>
          <div className="pagination-pagesize-wrap">
            <span className="pagesize-label">Rows per page:</span>
            <select
              className="pagination-pagesize-select"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(1);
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
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={validCurrentPage <= 1}
            title="Previous Page"
          >
            ‹
          </button>

          {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
            <button
              key={pageNum}
              type="button"
              className={`btn-pagination-page ${
                validCurrentPage === pageNum ? "btn-pagination-page--active" : ""
              }`}
              onClick={() => setCurrentPage(pageNum)}
            >
              {pageNum}
            </button>
          ))}

          <button
            type="button"
            className="btn-pagination-nav"
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={validCurrentPage >= totalPages}
            title="Next Page"
          >
            ›
          </button>
        </div>
      </div>
      </div>

      {/* 6. SLIDE-OVER QUICK VIEW DRAWER (Supplier Intelligence) */}
      {viewDrawerParty && (
        <div className="partner-drawer-backdrop">
          <div className="partner-drawer-card">
            <div className="drawer-header">
              <div className="drawer-header-left">
                <span className="drawer-flag-icon">
                  {viewDrawerParty.partyType === "CUSTOMER" ? "👤" : (viewDrawerParty.country === "China" || viewDrawerParty.currencyCode === "CNY" ? "🇨🇳" : "🇮🇳")}
                </span>
                <div>
                  <h2 className="drawer-title">{viewDrawerParty.partyName}</h2>
                  <div className="drawer-subtitle-row">
                    <span
                      className="badge-type-pill"
                      style={viewDrawerParty.partyType === "CUSTOMER" ? { background: "#dbeafe", color: "#1e40af" } : {}}
                    >
                      {viewDrawerParty.partyType === "CUSTOMER" ? "TRADE CUSTOMER (BUYER)" : (viewDrawerParty.country === "China" || viewDrawerParty.currencyCode === "CNY" ? "CN FACTORY" : "DOMESTIC VENDOR")}
                    </span>
                    <span className="drawer-country-tag">{viewDrawerParty.country || "China"}</span>
                    {viewDrawerParty.active !== false ? (
                      <span className="drawer-active-badge">● Active</span>
                    ) : (
                      <span className="drawer-inactive-badge">● Inactive</span>
                    )}
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn-drawer-close"
                onClick={() => setViewDrawerParty(null)}
                title="Close Drawer"
              >
                ✕
              </button>
            </div>

            <div className="drawer-body">
              {/* Commercial Profile Box */}
              <div className="drawer-section-card">
                <div className="drawer-sec-title">Commercial &amp; Tax Information</div>
                <div className="drawer-grid-2">
                  <div className="drawer-field">
                    <span className="df-label">Invoicing Currency:</span>
                    <span className="df-val">
                      <span
                        className={`badge-curr-pill ${
                          viewDrawerParty.currencyCode === "CNY" || viewDrawerParty.country === "China"
                            ? "badge-curr--cny"
                            : viewDrawerParty.currencyCode === "INR"
                            ? "badge-curr--inr"
                            : "badge-curr--usd"
                        }`}
                      >
                        {viewDrawerParty.currencyCode || "CNY"}
                      </span>
                    </span>
                  </div>
                  <div className="drawer-field">
                    <span className="df-label">Tax ID / USCI / GSTIN:</span>
                    <span className="df-val">
                      {viewDrawerParty.gstin ? (
                        <span
                          className="tax-id-copy-cell"
                          onClick={(e) => handleCopyTaxId(viewDrawerParty.gstin, "drawer", e)}
                          title="Click to copy Tax ID"
                        >
                          <span className="tax-code-text">{viewDrawerParty.gstin}</span>
                          <span className="tax-copy-badge">
                            {copiedId === "drawer" ? "✓ Copied" : "📋"}
                          </span>
                        </span>
                      ) : (
                        <span className="tax-empty-dash">— Unregistered</span>
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Contact Information Card */}
              <div className="drawer-section-card">
                <div className="drawer-sec-title">Contact &amp; Key Representative</div>
                <div className="drawer-grid-2">
                  <div className="drawer-field">
                    <span className="df-label">Representative Name:</span>
                    <span className="df-val font-semibold">{viewDrawerParty.contactPerson || "Sales Contact"}</span>
                  </div>
                  <div className="drawer-field">
                    <span className="df-label">Phone / WhatsApp:</span>
                    <span className="df-val">
                      {viewDrawerParty.phone ? (
                        <a
                          href={`https://wa.me/${formatCleanPhone(viewDrawerParty.phone)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="drawer-contact-link link--phone"
                        >
                          💬 WhatsApp / 📞 {viewDrawerParty.phone}
                        </a>
                      ) : (
                        "—"
                      )}
                    </span>
                  </div>
                  <div className="drawer-field">
                    <span className="df-label">Email Address:</span>
                    <span className="df-val">
                      {viewDrawerParty.email ? (
                        <a href={`mailto:${viewDrawerParty.email}`} className="drawer-contact-link link--email">
                          ✉️ {viewDrawerParty.email}
                        </a>
                      ) : (
                        "—"
                      )}
                    </span>
                  </div>
                  <div className="drawer-field">
                    <span className="df-label">Country / Jurisdiction:</span>
                    <span className="df-val">{viewDrawerParty.country || (viewDrawerParty.partyType === "CUSTOMER" ? "India" : "China")}</span>
                  </div>
                </div>

                <div className="drawer-address-block">
                  <span className="df-label">{viewDrawerParty.partyType === "CUSTOMER" ? "Office / Billing Address:" : "Factory / Warehouse Address:"}</span>
                  <div className="drawer-address-text">
                    📍 {viewDrawerParty.address || "Address details on record."}
                  </div>
                </div>
              </div>

              {/* Direct Enterprise Actions */}
              <div className="drawer-section-card">
                <div className="drawer-sec-title">
                  {viewDrawerParty.partyType === "CUSTOMER" ? "Sales & Customer Billing" : "Enterprise Transactions & Sourcing"}
                </div>
                <div className="drawer-actions-grid">
                  {viewDrawerParty.partyType === "CUSTOMER" ? (
                    <button
                      type="button"
                      className="drawer-action-btn btn--sale"
                      onClick={() => navigate(ROUTES.SALES || "/sales")}
                    >
                      🧾 + Create Sales Invoice
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        className="drawer-action-btn btn--purchase"
                        onClick={() => navigate(ROUTES.PURCHASES || "/purchases")}
                      >
                        📦 + Create Purchase Order
                      </button>
                      {(viewDrawerParty.country === "China" || viewDrawerParty.currencyCode === "CNY") && (
                        <button
                          type="button"
                          className="drawer-action-btn btn--import"
                          onClick={() => navigate(ROUTES.IMPORTS || "/imports")}
                        >
                          🚢 + Book Import Shipment
                        </button>
                      )}
                    </>
                  )}
                  {canManageParties && (
                    <button
                      type="button"
                      className="drawer-action-btn btn--edit"
                      onClick={() => {
                        handleOpenEdit(viewDrawerParty);
                        setViewDrawerParty(null);
                      }}
                    >
                      ✏️ Edit {viewDrawerParty.partyType === "CUSTOMER" ? "Customer" : "Supplier"} Details
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="drawer-footer">
              <div className="df-left">
                {canManageParties && (
                  <button
                    type="button"
                    className="btn-drawer-status-toggle"
                    onClick={() => handleToggleActive(viewDrawerParty)}
                    disabled={isToggling}
                  >
                    🔄 {viewDrawerParty.active !== false ? "Mark Inactive" : "Mark Active"}
                  </button>
                )}
              </div>
              <button
                type="button"
                className="btn-drawer-close-flat"
                onClick={() => setViewDrawerParty(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Admin Dialog for Add / Edit */}
      <PartyDialog
        open={dialogOpen}
        party={selectedParty}
        defaultType={defaultPartyType}
        defaultPreset={defaultCountryPreset}
        onClose={() => setDialogOpen(false)}
        onSuccess={() => refetch()}
      />
      {/* Floating Full-Name Hover Tooltip */}
      {hoverTooltip &&
        createPortal(
          <div
            className="party-floating-tooltip"
            style={{
              top: hoverTooltip.top,
              left: Math.max(12, hoverTooltip.left),
            }}
          >
            {hoverTooltip.text}
          </div>,
          document.body
        )}
    </div>
  );
}
