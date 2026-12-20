import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "../../../components/common/Button/Button";
import ErrorMessage from "../../../components/common/ErrorMessage/ErrorMessage";
import Loader from "../../../components/common/Loader/Loader";
import { useActiveCompany } from "../../../hooks/useActiveCompany";
import { ROUTES } from "../../../constants/route.constants";
import { useCreateCompanyMutation, useDeleteCompanyMutation, useGetCompaniesQuery, useUpdateCompanyMutation } from "../companiesApi";
import "../companies.css";
import StateAutocomplete from "../../../components/common/StateAutocomplete/StateAutocomplete";
import { getStateDisplayName, getStateFromGstin, INDIAN_STATES } from "../../../constants/indianStates";

function getRecords(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.records)) return data.records;
  if (Array.isArray(data?.content)) return data.content;
  if (Array.isArray(data?.responseObj)) return data.responseObj;
  return [];
}

const EMPTY = {
  companyCode: "",
  companyName: "",
  tradeName: "",
  gstin: "",
  pan: "",
  email: "",
  phone: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  stateId: "",
  pincode: "",
  country: "India",
  currencyCode: "INR",
  financialYearStart: "",
  smtpHost: "smtp.gmail.com",
  smtpPort: 587,
  smtpUsername: "",
  smtpPassword: "",
  active: true,
};

export default function CompaniesPage() {
  const navigate = useNavigate();
  const { activeCompany, selectCompany } = useActiveCompany();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState({ company: "", state: "", city: "", status: "" });
  const pageSize = 50;

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const handleLaunchCompany = (company) => {
    selectCompany(company);
    navigate(ROUTES.SALES);
  };

  const { data, isLoading, error, refetch } = useGetCompaniesQuery({
    page: Math.max(page - 1, 0),
    size: pageSize,
    search: debouncedSearch.trim(),
    company: filters.company.trim(),
    state: filters.state.trim(),
    city: filters.city.trim(),
    status: filters.status,
  });

  const companies = getRecords(data);
  const recordsTotal = Number(data?.totalCount ?? data?.count ?? data?.total ?? data?.totalElements ?? companies.length ?? 0);
  const [createCompany, createState] = useCreateCompanyMutation();
  const [updateCompany, updateState] = useUpdateCompanyMutation();
  const [deleteCompany] = useDeleteCompanyMutation();

  const companyOptions = useMemo(() => {
    const names = new Set();
    companies.forEach((c) => {
      if (c.companyName) names.add(c.companyName);
      if (c.companyCode) names.add(c.companyCode);
      if (c.tradeName) names.add(c.tradeName);
    });
    return Array.from(names).sort();
  }, [companies]);

  const stateOptions = useMemo(() => Array.from(new Set(companies.map((company) => String(company.stateId ?? company.state ?? "")).filter(Boolean))).sort(), [companies]);
  const cityOptions = useMemo(() => Array.from(new Set(companies.map((company) => company.city).filter(Boolean))).sort(), [companies]);

  const hasActiveFilters = Boolean(filters.company || filters.state || filters.city || filters.status);

  const filtered = companies;

  const totalPages = Math.max(1, Math.ceil(recordsTotal / pageSize));
  const safePage = Math.min(page, totalPages);

  const handleResetFilters = () => {
    setFilters({ company: "", state: "", city: "", status: "" });
    setSearch("");
    setDebouncedSearch("");
    setPage(1);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const payload = {
      ...values,
      stateId: values.stateId ? Number(values.stateId) : null,
      active: values.active === "on",
      financialYearStart: values.financialYearStart || null,
      bankName: values.bankName || null,
      accountNumber: values.accountNumber || null,
      ifscCode: values.ifscCode || null,
      upiId: values.upiId || null,
      smtpHost: values.smtpHost?.trim() || null,
      smtpPort: values.smtpPort ? Number(values.smtpPort) : null,
      smtpUsername: values.smtpUsername?.trim() || null,
      smtpPassword: values.smtpPassword?.trim() || null,
    };

    try {
      if (draft?.id) {
        const updatedRes = await updateCompany({ id: draft.id, ...payload }).unwrap();
        const updatedComp = updatedRes?.responseObj ?? updatedRes?.data ?? updatedRes;
        if (updatedComp?.id && activeCompany?.id === updatedComp.id) {
          selectCompany(updatedComp);
        }
      } else {
        const createdRes = await createCompany(payload).unwrap();
        const createdComp = createdRes?.responseObj ?? createdRes?.data ?? createdRes;
        if (createdComp?.id) {
          selectCompany(createdComp);
        }
        // Clear filters so the newly created company is immediately visible
        setSearch("");
        setDebouncedSearch("");
        setFilters({ company: "", state: "", city: "", status: "" });
      }
      setDraft(null);
      setPage(1);
      refetch();
    } catch {
      // Error is displayed in the dialog through the mutation error prop.
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Deactivate this company? This will mark it as inactive.")) {
      await deleteCompany(id).unwrap();
      setPage(1);
      refetch();
    }
  };

  return (
    <div className="company-page">
      {/* Page Header */}
      <div className="company-page-heading">
        <div>
          <p className="access-kicker">Settings / Companies</p>
          <h1>Companies</h1>
        </div>
        <Button size="sm" onClick={() => setDraft(EMPTY)}>
          + Create company
        </Button>
      </div>

      {/* Multi-Company Workspace Banner */}
      <div className="company-architecture-banner">
        <div className="company-architecture-banner__icon">🏢</div>
        <div className="company-architecture-banner__text">
          <strong>Multi-Company Enterprise Architecture:</strong> Create and manage multiple companies here. Each company has its own isolated Products, Stock, Parties (Customers &amp; Suppliers), Purchases, Sales, and Financial Books. Assign companies to users under <em>Settings → Users</em>.
        </div>
      </div>

      {/* Toolbar: Search, Filters & Counter */}
      <div className="company-toolbar">
        <div className="company-toolbar__left">
          <div className="company-search-box">
            <span className="search-icon" aria-hidden="true">🔍</span>
            <input
              className="company-search-input"
              placeholder="Search by code, company, trade name, city..."
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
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
                aria-label="Clear search"
              >
                ×
              </button>
            )}
          </div>
          <button
            type="button"
            className={`company-filter-toggle-btn ${filterOpen ? "company-filter-toggle-btn--active" : ""}`}
            onClick={() => setFilterOpen(!filterOpen)}
          >
            <span className="filter-icon" aria-hidden="true">⚙</span>
            <span>Filters</span>
            {hasActiveFilters && <span className="filter-count-badge">Active</span>}
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              className="company-filter-reset-link"
              onClick={handleResetFilters}
            >
              Reset filters
            </button>
          )}
        </div>
        <div className="company-toolbar__right">
          <span className="company-count-badge">
            <strong>{recordsTotal}</strong> {recordsTotal === 1 ? "company" : "companies"}
          </span>
          <button
            type="button"
            className="company-refresh-btn"
            onClick={refetch}
            title="Refresh directory"
            aria-label="Refresh directory"
          >
            ↻
          </button>
        </div>
      </div>

      {/* Collapsible Filter Panel */}
      {filterOpen && (
        <div className="company-filter-panel">
          <div className="company-filter-panel__header">
            <span className="filter-panel-title">Filter by Attributes</span>
            <button
              type="button"
              className="filter-panel-close"
              onClick={() => setFilterOpen(false)}
              aria-label="Close filters"
            >
              ×
            </button>
          </div>
          <div className="company-filter-grid">
            <label className="filter-control">
              <span className="filter-control__label">Company</span>
              <input
                type="text"
                className="filter-control__select"
                placeholder="Type code, name, or pick..."
                list="company-filter-options"
                value={filters.company}
                onChange={(event) => {
                  setFilters({ ...filters, company: event.target.value });
                  setPage(1);
                }}
              />
              <datalist id="company-filter-options">
                {companyOptions.map((company) => (
                  <option key={company} value={company} />
                ))}
              </datalist>
            </label>
            <label className="filter-control">
              <span className="filter-control__label">State</span>
              <input
                type="text"
                className="filter-control__select"
                placeholder="State ID (e.g. 24)..."
                list="state-filter-options"
                value={filters.state}
                onChange={(event) => {
                  setFilters({ ...filters, state: event.target.value });
                  setPage(1);
                }}
              />
              <datalist id="state-filter-options">
                {INDIAN_STATES.map((st) => (
                  <option key={st.code} value={st.code} label={`${st.name} (${st.gstCode})`} />
                ))}
              </datalist>
            </label>
            <label className="filter-control">
              <span className="filter-control__label">City</span>
              <input
                type="text"
                className="filter-control__select"
                placeholder="City name..."
                list="city-filter-options"
                value={filters.city}
                onChange={(event) => {
                  setFilters({ ...filters, city: event.target.value });
                  setPage(1);
                }}
              />
              <datalist id="city-filter-options">
                {cityOptions.map((city) => (
                  <option key={city} value={city} />
                ))}
              </datalist>
            </label>
            <label className="filter-control">
              <span className="filter-control__label">Status</span>
              <select
                className="filter-control__select"
                value={filters.status}
                onChange={(event) => {
                  setFilters({ ...filters, status: event.target.value });
                  setPage(1);
                }}
              >
                <option value="">All statuses</option>
                <option value="active">Active only</option>
                <option value="inactive">Inactive only</option>
              </select>
            </label>
            <div className="filter-actions">
              <Button
                size="sm"
                variant="secondary"
                type="button"
                onClick={handleResetFilters}
              >
                Reset
              </Button>
              <Button
                size="sm"
                type="button"
                onClick={() => {
                  setPage(1);
                  setFilterOpen(false);
                }}
              >
                Apply
              </Button>
            </div>
          </div>
        </div>
      )}

      <ErrorMessage>
        {error?.data?.message || error?.error || createState.error?.data?.message || updateState.error?.data?.message || ""}
      </ErrorMessage>

      {/* Main Table Card */}
      <section className="company-card">
        {isLoading ? (
          <Loader variant="table" columns={9} rows={6} label="Synchronizing companies..." />
        ) : filtered.length === 0 ? (
          <p className="access-empty" style={{ padding: "40px", textAlign: "center" }}>No companies found matching criteria.</p>
        ) : (
          <div className="company-table-wrap">
            <table className="company-table">
              <thead>
                <tr>
                  <th className="col-code">Code</th>
                  <th className="col-name">Company</th>
                  <th className="col-trade">Trade Name</th>
                  <th className="col-email">Email</th>
                  <th className="col-phone">Phone</th>
                  <th className="col-city">City</th>
                  <th className="col-state">State</th>
                  <th className="col-status">Status</th>
                  <th className="col-actions">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((company) => (
                  <tr key={company.id}>
                    <td className="col-code">
                      <code>{company.companyCode}</code>
                    </td>
                    <td className="col-name">
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <button
                          type="button"
                          className="company-name-link"
                          onClick={() => handleLaunchCompany(company)}
                          title="Open workspace for this company"
                        >
                          <span>{company.companyName}</span>
                          <span className="company-link-arrow">↗</span>
                        </button>
                      </div>
                    </td>
                    <td className="col-trade">{company.tradeName || "—"}</td>
                    <td className="col-email">{company.email || "—"}</td>
                    <td className="col-phone">{company.phone || "—"}</td>
                    <td className="col-city">{company.city || "—"}</td>
                    <td className="col-state">{getStateDisplayName(company.stateId) || company.state || "—"}</td>
                    <td className="col-status">
                      <span className={`company-status-pill ${company.active ? "company-status-pill--active" : "company-status-pill--inactive"}`}>
                        {company.active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="col-actions">
                      <button
                        type="button"
                        className="company-action-btn company-action-btn--primary"
                        onClick={() => handleLaunchCompany(company)}
                        title="Open workspace for this company"
                      >
                        Launch
                      </button>
                      <button
                        type="button"
                        className="company-action-btn"
                        onClick={() => setDraft(company)}
                        title="Edit company profile"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="company-action-btn company-action-btn--danger"
                        onClick={() => handleDelete(company.id)}
                        title="Deactivate company"
                      >
                        Deactivate
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Integrated Pagination Footer */}
        {filtered.length > 0 && (
          <div className="company-table-footer">
            <div className="company-pagination-info">
              Showing <strong>{(safePage - 1) * pageSize + 1}</strong> to{" "}
              <strong>{Math.min(safePage * pageSize, recordsTotal || filtered.length)}</strong> of{" "}
              <strong>{recordsTotal || filtered.length}</strong> companies
            </div>
            <div className="company-pagination-controls">
              <button
                type="button"
                className="pagination-btn"
                disabled={safePage <= 1}
                onClick={() => setPage((current) => Math.max(1, current - 1))}
              >
                ← Previous
              </button>
              <span className="pagination-pages">
                Page <strong>{safePage}</strong> of <strong>{totalPages}</strong>
              </span>
              <button
                type="button"
                className="pagination-btn"
                disabled={safePage >= totalPages}
                onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
              >
                Next →
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Modal Dialog */}
      {draft && (
        <CompanyDialog
          draft={draft}
          onClose={() => setDraft(null)}
          onSave={handleSave}
          isLoading={createState.isLoading || updateState.isLoading}
          error={createState.error || updateState.error}
        />
      )}
    </div>
  );
}

function CompanyDialog({ draft, onClose, onSave, isLoading, error }) {
  const [selectedStateId, setSelectedStateId] = useState(draft.stateId ?? "");
  const [gstinValue, setGstinValue] = useState(draft.gstin ?? "");

  const handleGstinChange = (e) => {
    const val = e.target.value.toUpperCase();
    setGstinValue(val);
    const autoState = getStateFromGstin(val);
    if (autoState) {
      setSelectedStateId(autoState.code);
    }
  };

  const handleStateChange = (stateObj) => {
    setSelectedStateId(stateObj ? stateObj.code : "");
  };
  return (
    <div className="access-modal-backdrop">
      <form className="company-modal-dialog" onSubmit={onSave}>
        <div className="company-modal-head">
          <div>
            <p className="access-kicker">Company profile</p>
            <h2>{draft?.id ? "Edit company" : "Create company"}</h2>
          </div>
          <button type="button" className="access-close" onClick={onClose} aria-label="Close dialog">×</button>
        </div>

        {error && (
          <ErrorMessage style={{ marginBottom: "14px" }}>
            {error?.data?.message || error?.error || "Unable to save company."}
          </ErrorMessage>
        )}

        <div className="company-dialog-grid">
          <div className="company-dialog-field">
            <label htmlFor="companyCode">Company Code *</label>
            <input id="companyCode" name="companyCode" defaultValue={draft.companyCode} required maxLength={30} placeholder="e.g. COMP001" />
          </div>

          <div className="company-dialog-field">
            <label htmlFor="companyName">Company Name *</label>
            <input id="companyName" name="companyName" defaultValue={draft.companyName} required maxLength={200} placeholder="Full Legal Name" />
          </div>

          <div className="company-dialog-field">
            <label htmlFor="tradeName">Trade Name</label>
            <input id="tradeName" name="tradeName" defaultValue={draft.tradeName} maxLength={200} placeholder="Operating/Brand Name" />
          </div>

          <div className="company-dialog-field">
            <label htmlFor="email">Email</label>
            <input id="email" name="email" defaultValue={draft.email} type="email" maxLength={150} placeholder="accounts@example.com" />
          </div>

          <div className="company-dialog-field">
            <label htmlFor="phone">Phone</label>
            <input id="phone" name="phone" defaultValue={draft.phone} maxLength={20} placeholder="+91-..." />
          </div>

          <div className="company-dialog-field">
            <label htmlFor="gstin">GSTIN</label>
            <input
              id="gstin"
              name="gstin"
              value={gstinValue}
              onChange={handleGstinChange}
              maxLength={15}
              placeholder="15-digit GSTIN (e.g. 24AABCT1234F1Z9)"
            />
          </div>

          <div className="company-dialog-field">
            <label htmlFor="pan">PAN</label>
            <input id="pan" name="pan" defaultValue={draft.pan} maxLength={10} placeholder="10-digit PAN" />
          </div>

          <div className="company-dialog-field">
            <label htmlFor="city">City</label>
            <input id="city" name="city" defaultValue={draft.city} maxLength={100} placeholder="City" />
          </div>

          <div className="company-dialog-field">
            <label htmlFor="stateId">State (India) *</label>
            <StateAutocomplete
              id="stateId"
              name="stateId"
              value={selectedStateId}
              onChange={handleStateChange}
              placeholder="Search Indian State (e.g. Gujarat, 24, Delhi)..."
            />
          </div>

          <div className="company-dialog-field">
            <label htmlFor="pincode">Pincode</label>
            <input id="pincode" name="pincode" defaultValue={draft.pincode} maxLength={10} placeholder="Postal Pincode" />
          </div>

          <div className="company-dialog-field full-width">
            <label htmlFor="addressLine1">Address Line 1</label>
            <input id="addressLine1" name="addressLine1" defaultValue={draft.addressLine1} maxLength={255} placeholder="Street address" />
          </div>

          <div className="company-dialog-field full-width">
            <label htmlFor="addressLine2">Address Line 2</label>
            <input id="addressLine2" name="addressLine2" defaultValue={draft.addressLine2} maxLength={255} placeholder="Suite, floor, etc." />
          </div>

          <div className="company-dialog-field">
            <label htmlFor="country">Country</label>
            <input id="country" name="country" defaultValue={draft.country ?? "India"} maxLength={100} />
          </div>

          <div className="company-dialog-field">
            <label htmlFor="currencyCode">Currency</label>
            <input id="currencyCode" name="currencyCode" defaultValue={draft.currencyCode ?? "INR"} maxLength={10} />
          </div>

          <div className="company-dialog-field">
            <label htmlFor="financialYearStart">Financial Year Start</label>
            <input id="financialYearStart" name="financialYearStart" defaultValue={draft.financialYearStart ?? ""} type="date" />
          </div>

          <div className="company-dialog-field" style={{ justifyContent: "center" }}>
            <label className="company-dialog-checkbox">
              <input
                type="checkbox"
                name="active"
                defaultChecked={draft.active !== false}
              />
              Active status
            </label>
          </div>

          {/* Bank & Payment Details Section */}
          <div className="company-dialog-field full-width" style={{ gridColumn: "1 / -1", marginTop: "8px" }}>
            <div style={{
              fontSize: "0.7rem",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              color: "#0284c7",
              marginBottom: "8px",
              paddingBottom: "4px",
              borderBottom: "1px solid #bae6fd"
            }}>
              🏦 Bank &amp; Payment Details (Printed on Sales Invoices)
            </div>
          </div>

          <div className="company-dialog-field">
            <label htmlFor="bankName">Bank Name</label>
            <input id="bankName" name="bankName" defaultValue={draft.bankName || ""} maxLength={100} placeholder="e.g. State Bank of India" />
          </div>

          <div className="company-dialog-field">
            <label htmlFor="accountNumber">Account Number</label>
            <input id="accountNumber" name="accountNumber" defaultValue={draft.accountNumber || ""} maxLength={30} placeholder="e.g. 123456789012" />
          </div>

          <div className="company-dialog-field">
            <label htmlFor="ifscCode">IFSC Code</label>
            <input id="ifscCode" name="ifscCode" defaultValue={draft.ifscCode || ""} maxLength={15} placeholder="e.g. SBIN0001234" />
          </div>

          <div className="company-dialog-field">
            <label htmlFor="upiId">UPI ID / VPA</label>
            <input id="upiId" name="upiId" defaultValue={draft.upiId || ""} maxLength={100} placeholder="e.g. company@ybl" />
          </div>

          <div className="company-dialog-field company-dialog-field--full" style={{ marginTop: "12px" }}>
            <div style={{
              fontSize: "0.7rem",
              fontWeight: 700,
              textTransform: "uppercase",
              letterSpacing: "0.06em",
              color: "#7c3aed",
              marginBottom: "8px",
              paddingBottom: "4px",
              borderBottom: "1px solid #ddd6fe",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}>
              <span>✉️ Email / SMTP Settings (For Sending Sales Invoices)</span>
              <span style={{
                fontSize: "0.66rem",
                padding: "1px 8px",
                borderRadius: "999px",
                background: draft.smtpConfigured ? "#dcfce7" : "#fef3c7",
                color: draft.smtpConfigured ? "#15803d" : "#b45309",
                textTransform: "none",
              }}>
                {draft.smtpConfigured ? "Configured" : "Not Configured"}
              </span>
            </div>
          </div>

          <div className="company-dialog-field">
            <label htmlFor="smtpHost">SMTP Host</label>
            <input id="smtpHost" name="smtpHost" defaultValue={draft.smtpHost || "smtp.gmail.com"} maxLength={150} placeholder="smtp.gmail.com" />
          </div>

          <div className="company-dialog-field">
            <label htmlFor="smtpPort">SMTP Port</label>
            <input id="smtpPort" name="smtpPort" type="number" defaultValue={draft.smtpPort || 587} placeholder="587" />
          </div>

          <div className="company-dialog-field">
            <label htmlFor="smtpUsername">Sender Email</label>
            <input id="smtpUsername" name="smtpUsername" type="email" defaultValue={draft.smtpUsername || draft.email || ""} maxLength={150} placeholder="yourbusiness@gmail.com" />
          </div>

          <div className="company-dialog-field">
            <label htmlFor="smtpPassword">
              App Password{" "}
              {draft.smtpConfigured && (
                <span style={{ fontWeight: 400, color: "#64748b", fontSize: "0.68rem" }}>(leave blank to keep saved)</span>
              )}
            </label>
            <input
              id="smtpPassword"
              name="smtpPassword"
              type="password"
              defaultValue=""
              maxLength={255}
              placeholder={draft.smtpConfigured ? "••••••••••••" : "16-char Gmail App Password"}
            />
          </div>
        </div>

        <div className="company-modal-actions">
          <Button size="sm" variant="secondary" type="button" onClick={onClose}>Cancel</Button>
          <Button size="sm" type="submit" isLoading={isLoading}>
            {draft?.id ? "Save changes" : "Create company"}
          </Button>
        </div>
      </form>
    </div>
  );
}
