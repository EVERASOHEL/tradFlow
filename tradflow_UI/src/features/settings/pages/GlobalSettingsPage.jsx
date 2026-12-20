import { useEffect, useState } from "react";
import Button from "../../../components/common/Button/Button";
import Loader from "../../../components/common/Loader/Loader";
import {
  useGetGlobalConfigQuery,
  useUpdateGlobalConfigMutation,
  useSendTestGlobalEmailMutation,
} from "../settingsApi";
import "./GlobalSettingsPage.css";

const SECTIONS = [
  { id: "general", label: "General & ERP", icon: "⚙️" },
  { id: "invoicing", label: "Invoicing & Stock", icon: "🧾" },
  { id: "imports", label: "Import Logistics", icon: "🚢" },
  { id: "email", label: "Email Config", icon: "✉️", tag: "Optional" },
];

const PROVIDER_PRESETS = [
  { id: "gmail", label: "📧 Gmail", host: "smtp.gmail.com", port: "587" },
  { id: "outlook", label: "📨 Outlook / Office 365", host: "smtp.office365.com", port: "587" },
  { id: "custom", label: "⚙️ Custom SMTP", host: "", port: "587" },
];

const MONTHS = [
  { value: 1, label: "January" },
  { value: 4, label: "April (India FY)" },
  { value: 7, label: "July" },
  { value: 10, label: "October" },
];

export default function GlobalSettingsPage() {
  const { data: config, isLoading, error } = useGetGlobalConfigQuery();
  const [updateConfig, { isLoading: isSaving }] = useUpdateGlobalConfigMutation();
  const [sendTestEmail, { isLoading: isTesting }] = useSendTestGlobalEmailMutation();

  const [activeTab, setActiveTab] = useState("general");

  // General & ERP Defaults
  const [defaultCurrency, setDefaultCurrency] = useState("INR");
  const [dateFormat, setDateFormat] = useState("dd-MM-yyyy");
  const [financialYearStartMonth, setFinancialYearStartMonth] = useState("4");
  const [defaultCreditDays, setDefaultCreditDays] = useState("30");

  // Invoicing & Stock Defaults
  const [defaultGstRate, setDefaultGstRate] = useState("18");
  const [autoRoundOff, setAutoRoundOff] = useState(true);
  const [allowNegativeStock, setAllowNegativeStock] = useState(true);
  const [lowStockAlertThreshold, setLowStockAlertThreshold] = useState("5");
  const [invoicePrefix, setInvoicePrefix] = useState("INV-");
  const [nonGstPrefix, setNonGstPrefix] = useState("BOS-");
  const [purchasePrefix, setPurchasePrefix] = useState("PUR-");
  const [importPrefix, setImportPrefix] = useState("IMP-");

  // Import Logistics Defaults
  const [defaultImportMode, setDefaultImportMode] = useState("LCL");
  const [defaultImportAdvancePct, setDefaultImportAdvancePct] = useState("30");

  // Optional Email Configuration
  const [emailEnabled, setEmailEnabled] = useState(false);
  const [smtpHost, setSmtpHost] = useState("smtp.gmail.com");
  const [smtpPort, setSmtpPort] = useState("587");
  const [smtpUsername, setSmtpUsername] = useState("");
  const [smtpPassword, setSmtpPassword] = useState("");
  const [senderName, setSenderName] = useState("");
  const [replyToEmail, setReplyToEmail] = useState("");
  const [defaultCcEmail, setDefaultCcEmail] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [testToEmail, setTestToEmail] = useState("");
  const [saveFeedback, setSaveFeedback] = useState(null);
  const [testFeedback, setTestFeedback] = useState(null);

  useEffect(() => {
    if (!config) return;
    if (config.defaultCurrency) setDefaultCurrency(config.defaultCurrency);
    if (config.dateFormat) setDateFormat(config.dateFormat);
    if (config.financialYearStartMonth != null) {
      setFinancialYearStartMonth(String(config.financialYearStartMonth));
    }
    if (config.defaultCreditDays != null) setDefaultCreditDays(String(config.defaultCreditDays));
    if (config.defaultGstRate != null) setDefaultGstRate(String(Number(config.defaultGstRate)));
    setAutoRoundOff(config.autoRoundOff !== false);
    setAllowNegativeStock(config.allowNegativeStock !== false);
    if (config.lowStockAlertThreshold != null) {
      setLowStockAlertThreshold(String(config.lowStockAlertThreshold));
    }
    if (config.invoicePrefix !== undefined && config.invoicePrefix !== null) {
      setInvoicePrefix(config.invoicePrefix);
    }
    if (config.nonGstPrefix !== undefined && config.nonGstPrefix !== null) {
      setNonGstPrefix(config.nonGstPrefix);
    }
    if (config.purchasePrefix !== undefined && config.purchasePrefix !== null) {
      setPurchasePrefix(config.purchasePrefix);
    }
    if (config.importPrefix !== undefined && config.importPrefix !== null) {
      setImportPrefix(config.importPrefix);
    }
    if (config.defaultImportMode) setDefaultImportMode(config.defaultImportMode);
    if (config.defaultImportAdvancePct != null) {
      setDefaultImportAdvancePct(String(Number(config.defaultImportAdvancePct)));
    }

    setEmailEnabled(Boolean(config.emailEnabled));
    setSmtpHost(config.smtpHost || "smtp.gmail.com");
    setSmtpPort(config.smtpPort ? String(config.smtpPort) : "587");
    setSmtpUsername(config.smtpUsername || "");
    setSenderName(config.senderName || "");
    setReplyToEmail(config.replyToEmail || "");
    setDefaultCcEmail(config.defaultCcEmail || "");
    if (!testToEmail && config.smtpUsername) {
      setTestToEmail(config.smtpUsername);
    }
  }, [config]);

  const activePreset =
    smtpHost === "smtp.gmail.com"
      ? "gmail"
      : smtpHost === "smtp.office365.com"
      ? "outlook"
      : "custom";

  const handleSave = async (e) => {
    if (e) e.preventDefault();
    setSaveFeedback(null);
    try {
      const payload = {
        defaultCurrency,
        dateFormat,
        financialYearStartMonth: Number(financialYearStartMonth || 4),
        defaultCreditDays: Number(defaultCreditDays || 30),
        defaultGstRate: Number(defaultGstRate || 18),
        autoRoundOff,
        allowNegativeStock,
        lowStockAlertThreshold: Number(lowStockAlertThreshold || 5),
        invoicePrefix,
        nonGstPrefix,
        purchasePrefix,
        importPrefix,
        defaultImportMode,
        defaultImportAdvancePct: Number(defaultImportAdvancePct || 30),
        emailEnabled,
        smtpHost: smtpHost.trim() || null,
        smtpPort: smtpPort ? Number(smtpPort) : 587,
        smtpUsername: smtpUsername.trim() || null,
        smtpPassword: smtpPassword.trim() || null,
        senderName: senderName.trim() || null,
        replyToEmail: replyToEmail.trim() || null,
        defaultCcEmail: defaultCcEmail.trim() || null,
      };
      await updateConfig(payload).unwrap();
      setSmtpPassword("");
      setSaveFeedback({
        type: "success",
        msg: "Global configuration saved successfully.",
      });
    } catch (err) {
      setSaveFeedback({
        type: "error",
        msg: err?.data?.message || err?.error || "Failed to save Global Configuration.",
      });
    }
  };

  const handleTestSend = async (e) => {
    e.preventDefault();
    setTestFeedback(null);
    if (!testToEmail.trim()) {
      setTestFeedback({ type: "error", msg: "Enter a recipient email address for the test." });
      return;
    }
    try {
      const res = await sendTestEmail({
        toEmail: testToEmail.trim(),
        smtpHost: smtpHost.trim() || null,
        smtpPort: smtpPort ? Number(smtpPort) : 587,
        smtpUsername: smtpUsername.trim() || null,
        smtpPassword: smtpPassword.trim() || null,
        senderName: senderName.trim() || null,
      }).unwrap();
      setTestFeedback({
        type: "success",
        msg: `Test email delivered to ${res?.toEmail || testToEmail.trim()} from ${res?.sentFrom || smtpUsername}.`,
      });
    } catch (err) {
      setTestFeedback({
        type: "error",
        msg: err?.data?.message || err?.error || "Test email failed. Please check SMTP details.",
      });
    }
  };

  if (isLoading) {
    return <Loader variant="wave" label="Loading global configuration..." />;
  }

  const fyLabel = MONTHS.find((m) => String(m.value) === String(financialYearStartMonth))?.label || "April";

  return (
    <div className="global-config-page">
      {/* Executive Top Banner */}
      <div className="global-hero-banner">
        <div className="global-hero-left">
          <div className="global-hero-kicker-row">
            <span className="global-hero-chip">
              <span className="global-hero-dot" />
              <span>SYSTEM PREFERENCES</span>
            </span>
          </div>
          <h1 className="global-hero-title">Global Configuration</h1>
          <p className="global-hero-desc">
            Centralized ERP defaults for currency, GST invoicing, stock rules, import logistics, and optional email sending
          </p>
        </div>

        <div className="global-hero-actions">
          <span
            className={`global-status-pill ${
              config?.emailConfigured ? "global-status-pill--ok" : "global-status-pill--muted"
            }`}
          >
            {config?.emailConfigured
              ? `✉️ Email Ready (${config.smtpUsername})`
              : "✉️ Email: Optional (Off)"}
          </span>
          <Button type="button" size="sm" isLoading={isSaving} onClick={handleSave}>
            💾 Save Changes
          </Button>
        </div>
      </div>

      {error && (
        <div className="global-alert global-alert--error">
          <span>⚠️</span>
          <span>{error?.data?.message || "Failed to load global settings."}</span>
        </div>
      )}

      {/* Segmented Section Tabs */}
      <div className="global-tabs-bar" role="tablist" aria-label="Global Configuration Sections">
        {SECTIONS.map((sec) => (
          <button
            key={sec.id}
            type="button"
            role="tab"
            aria-selected={activeTab === sec.id}
            className={`global-tab-btn ${activeTab === sec.id ? "is-active" : ""}`}
            onClick={() => {
              setActiveTab(sec.id);
              setSaveFeedback(null);
            }}
          >
            <span>{sec.icon}</span>
            <span>{sec.label}</span>
            {sec.tag && <span className="global-tab-tag">{sec.tag}</span>}
          </button>
        ))}
      </div>

      {saveFeedback && (
        <div
          className={`global-alert ${
            saveFeedback.type === "success" ? "global-alert--success" : "global-alert--error"
          }`}
        >
          <span>{saveFeedback.type === "success" ? "✅" : "⚠️"}</span>
          <span>{saveFeedback.msg}</span>
        </div>
      )}

      <form onSubmit={handleSave} autoComplete="off">
        <div className="global-settings-grid">
          {/* LEFT PANEL: ACTIVE TAB FORM */}
          <div className="global-panel-card">
            {activeTab === "general" && (
              <>
                <div className="global-panel-header">
                  <div className="global-panel-title-wrap">
                    <span className="global-panel-icon">⚙️</span>
                    <div>
                      <p className="global-panel-kicker">Core Preferences</p>
                      <h2 className="global-panel-title">General &amp; Accounting Defaults</h2>
                    </div>
                  </div>
                </div>

                <div className="global-settings-form-grid">
                  <div className="global-field">
                    <label htmlFor="cfg-currency">Default Base Currency</label>
                    <select
                      id="cfg-currency"
                      className="global-input"
                      value={defaultCurrency}
                      onChange={(e) => setDefaultCurrency(e.target.value)}
                    >
                      <option value="INR">INR (₹ Indian Rupee)</option>
                      <option value="USD">USD ($ US Dollar)</option>
                      <option value="CNY">CNY (¥ Chinese Yuan)</option>
                      <option value="EUR">EUR (€ Euro)</option>
                    </select>
                    <small>Primary reporting currency across dashboards and reports.</small>
                  </div>

                  <div className="global-field">
                    <label htmlFor="cfg-date-format">Display Date Format</label>
                    <select
                      id="cfg-date-format"
                      className="global-input"
                      value={dateFormat}
                      onChange={(e) => setDateFormat(e.target.value)}
                    >
                      <option value="dd-MM-yyyy">dd-MM-yyyy (20-12-2026)</option>
                      <option value="yyyy-MM-dd">yyyy-MM-dd (2026-12-20)</option>
                      <option value="dd/MM/yyyy">dd/MM/yyyy (20/12/2026)</option>
                    </select>
                    <small>Standard date style for invoices, registers, and exports.</small>
                  </div>

                  <div className="global-field">
                    <label htmlFor="cfg-fy-month">Financial Year Start Month</label>
                    <select
                      id="cfg-fy-month"
                      className="global-input"
                      value={financialYearStartMonth}
                      onChange={(e) => setFinancialYearStartMonth(e.target.value)}
                    >
                      {MONTHS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <small>Used for annual accounting periods and P&amp;L summaries.</small>
                  </div>

                  <div className="global-field">
                    <label htmlFor="cfg-credit-days">Default Credit Terms (Days)</label>
                    <input
                      id="cfg-credit-days"
                      type="number"
                      min="0"
                      max="365"
                      className="global-input"
                      value={defaultCreditDays}
                      onChange={(e) => setDefaultCreditDays(e.target.value)}
                    />
                    <small>Default settlement term for credit sales and AR aging.</small>
                  </div>
                </div>
              </>
            )}

            {activeTab === "invoicing" && (
              <>
                <div className="global-panel-header">
                  <div className="global-panel-title-wrap">
                    <span className="global-panel-icon">🧾</span>
                    <div>
                      <p className="global-panel-kicker">Billing &amp; Inventory Rules</p>
                      <h2 className="global-panel-title">Invoicing, Numbering &amp; Stock Defaults</h2>
                    </div>
                  </div>
                </div>

                <div className="global-settings-form-grid">
                  <div className="global-field">
                    <label htmlFor="cfg-gst-rate">Default GST Rate (%)</label>
                    <select
                      id="cfg-gst-rate"
                      className="global-input"
                      value={defaultGstRate}
                      onChange={(e) => setDefaultGstRate(e.target.value)}
                    >
                      <option value="0">0% (Exempt / Nil)</option>
                      <option value="5">5% GST</option>
                      <option value="12">12% GST</option>
                      <option value="18">18% GST</option>
                      <option value="28">28% GST</option>
                    </select>
                  </div>

                  <div className="global-field">
                    <label htmlFor="cfg-low-stock">Low Stock Alert Threshold (Units)</label>
                    <input
                      id="cfg-low-stock"
                      type="number"
                      min="0"
                      className="global-input"
                      value={lowStockAlertThreshold}
                      onChange={(e) => setLowStockAlertThreshold(e.target.value)}
                    />
                  </div>

                  <div className="global-field">
                    <label htmlFor="cfg-inv-prefix">GST Sales Invoice Prefix</label>
                    <input
                      id="cfg-inv-prefix"
                      type="text"
                      className="global-input"
                      value={invoicePrefix}
                      onChange={(e) => setInvoicePrefix(e.target.value)}
                      placeholder="INV-"
                    />
                  </div>

                  <div className="global-field">
                    <label htmlFor="cfg-nongst-prefix">Non-GST Bill Prefix</label>
                    <input
                      id="cfg-nongst-prefix"
                      type="text"
                      className="global-input"
                      value={nonGstPrefix}
                      onChange={(e) => setNonGstPrefix(e.target.value)}
                      placeholder="BOS-"
                    />
                  </div>

                  <div className="global-field">
                    <label htmlFor="cfg-pur-prefix">Purchase Bill Prefix</label>
                    <input
                      id="cfg-pur-prefix"
                      type="text"
                      className="global-input"
                      value={purchasePrefix}
                      onChange={(e) => setPurchasePrefix(e.target.value)}
                      placeholder="PUR-"
                    />
                  </div>

                  <div className="global-field">
                    <label htmlFor="cfg-imp-prefix">Import Shipment Ref Prefix</label>
                    <input
                      id="cfg-imp-prefix"
                      type="text"
                      className="global-input"
                      value={importPrefix}
                      onChange={(e) => setImportPrefix(e.target.value)}
                      placeholder="IMP-"
                    />
                  </div>

                  <div className="global-field global-field--full">
                    <div className="global-toggle-row">
                      <div>
                        <strong>Automatic Round-Off on Invoices</strong>
                        <span>Automatically round invoice grand totals to the nearest whole rupee (.00).</span>
                      </div>
                      <label className="global-switch">
                        <input
                          type="checkbox"
                          checked={autoRoundOff}
                          onChange={(e) => setAutoRoundOff(e.target.checked)}
                        />
                        <span className="global-switch-slider" />
                      </label>
                    </div>
                  </div>

                  <div className="global-field global-field--full">
                    <div className="global-toggle-row">
                      <div>
                        <strong>Allow Negative Stock on Urgent Dispatch</strong>
                        <span>Permit creating real sales invoices even when warehouse stock is currently 0.</span>
                      </div>
                      <label className="global-switch">
                        <input
                          type="checkbox"
                          checked={allowNegativeStock}
                          onChange={(e) => setAllowNegativeStock(e.target.checked)}
                        />
                        <span className="global-switch-slider" />
                      </label>
                    </div>
                  </div>
                </div>
              </>
            )}

            {activeTab === "imports" && (
              <>
                <div className="global-panel-header">
                  <div className="global-panel-title-wrap">
                    <span className="global-panel-icon">🚢</span>
                    <div>
                      <p className="global-panel-kicker">International Freight &amp; Sourcing</p>
                      <h2 className="global-panel-title">Import Shipment Defaults (LCL &amp; FCL)</h2>
                    </div>
                  </div>
                </div>

                <div className="global-settings-form-grid">
                  <div className="global-field">
                    <label htmlFor="cfg-imp-mode">Default Shipment Mode</label>
                    <select
                      id="cfg-imp-mode"
                      className="global-input"
                      value={defaultImportMode}
                      onChange={(e) => setDefaultImportMode(e.target.value)}
                    >
                      <option value="LCL">📦 LCL (Less than Container Load)</option>
                      <option value="FCL">🚢 FCL (Full Container Load)</option>
                    </select>
                    <small>Pre-selected container mode when booking new import shipments.</small>
                  </div>

                  <div className="global-field">
                    <label htmlFor="cfg-imp-adv">Default Supplier Advance (%)</label>
                    <input
                      id="cfg-imp-adv"
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      className="global-input"
                      value={defaultImportAdvancePct}
                      onChange={(e) => setDefaultImportAdvancePct(e.target.value)}
                    />
                    <small>Standard upfront payment percentage used in import costing.</small>
                  </div>
                </div>
              </>
            )}

            {activeTab === "email" && (
              <>
                <div className="global-panel-header">
                  <div className="global-panel-title-wrap">
                    <span className="global-panel-icon">✉️</span>
                    <div>
                      <p className="global-panel-kicker">Optional Outgoing Mail</p>
                      <h2 className="global-panel-title">Email Send Configuration (Optional)</h2>
                    </div>
                  </div>
                </div>

                <div className="global-field global-field--full" style={{ marginBottom: 14 }}>
                  <div className="global-toggle-row">
                    <div>
                      <strong>
                        Enable Global Email Sending{" "}
                        <span
                          style={{
                            marginLeft: 6,
                            fontSize: "10.5px",
                            padding: "1.5px 7px",
                            borderRadius: "999px",
                            background: emailEnabled ? "#dcfce7" : "#fef3c7",
                            color: emailEnabled ? "#166534" : "#92400e",
                          }}
                        >
                          {emailEnabled ? "ON (Active)" : "OFF (Disabled)"}
                        </span>
                      </strong>
                      <span>Turn ON to enable sending Sales Invoices via SMTP/Gmail.</span>
                    </div>
                    <label className="global-switch">
                      <input
                        type="checkbox"
                        checked={emailEnabled}
                        onChange={(e) => setEmailEnabled(e.target.checked)}
                      />
                      <span className="global-switch-slider" />
                    </label>
                  </div>
                </div>

                {!emailEnabled && smtpUsername.trim() && (config?.hasPassword || smtpPassword.trim()) && (
                  <div className="global-alert global-alert--error" style={{ marginBottom: 14, justifyContent: "space-between", background: "#fffbeb", color: "#92400e", borderColor: "#fde68a" }}>
                    <span>
                      ⚠️ Credentials are saved for <strong>{smtpUsername.trim()}</strong>, but email sending is turned OFF.
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setEmailEnabled(true);
                      }}
                    >
                      Turn ON
                    </Button>
                  </div>
                )}

                <div className="global-email-presets">
                  {PROVIDER_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className={`global-preset-btn ${activePreset === preset.id ? "is-active" : ""}`}
                      onClick={() => {
                        if (preset.host) setSmtpHost(preset.host);
                        else setSmtpHost("");
                        setSmtpPort(preset.port);
                      }}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="global-settings-form-grid">
                  <div className="global-field">
                    <label htmlFor="global-smtp-host">SMTP Host (Optional)</label>
                    <input
                      id="global-smtp-host"
                      name="global_smtp_host"
                      type="text"
                      autoComplete="off"
                      className="global-input"
                      value={smtpHost}
                      onChange={(e) => setSmtpHost(e.target.value)}
                      placeholder="smtp.gmail.com"
                    />
                  </div>

                  <div className="global-field">
                    <label htmlFor="global-smtp-port">SMTP Port (Optional)</label>
                    <input
                      id="global-smtp-port"
                      name="global_smtp_port"
                      type="number"
                      autoComplete="off"
                      className="global-input"
                      value={smtpPort}
                      onChange={(e) => setSmtpPort(e.target.value)}
                      placeholder="587"
                    />
                  </div>

                  <div className="global-field">
                    <label htmlFor="global-smtp-user">Sender Email (Optional)</label>
                    <input
                      id="global-smtp-user"
                      name="global_smtp_username"
                      type="email"
                      autoComplete="off"
                      className="global-input"
                      value={smtpUsername}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSmtpUsername(val);
                        if (val.trim() && !emailEnabled && (config?.hasPassword || smtpPassword.trim())) {
                          setEmailEnabled(true);
                        }
                      }}
                      placeholder="billing@yourcompany.com"
                    />
                  </div>

                  <div className="global-field">
                    <label htmlFor="global-smtp-pass">
                      App Password{" "}
                      {config?.hasPassword && (
                        <span style={{ fontWeight: 500, color: "#64748b" }}>(leave blank to keep saved)</span>
                      )}
                    </label>
                    <div className="global-pass-wrap">
                      <input
                        id="global-smtp-pass"
                        name="global_smtp_password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        className="global-input"
                        value={smtpPassword}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSmtpPassword(val);
                          if (val.trim() && !emailEnabled) {
                            setEmailEnabled(true);
                          }
                        }}
                        placeholder={config?.hasPassword ? "••••••••••••••••" : "16-char Gmail App Password"}
                      />
                      <button
                        type="button"
                        className="global-pass-toggle"
                        onClick={() => setShowPassword((p) => !p)}
                        title={showPassword ? "Hide password" : "Show password"}
                      >
                        {showPassword ? "🙈" : "👁"}
                      </button>
                    </div>
                  </div>

                  <div className="global-field">
                    <label htmlFor="global-sender-name">Sender Display Name (Optional)</label>
                    <input
                      id="global-sender-name"
                      type="text"
                      autoComplete="off"
                      className="global-input"
                      value={senderName}
                      onChange={(e) => setSenderName(e.target.value)}
                      placeholder="e.g. Vexon Electric Billing"
                    />
                  </div>

                  <div className="global-field">
                    <label htmlFor="global-reply-to">Reply-To Email (Optional)</label>
                    <input
                      id="global-reply-to"
                      type="email"
                      autoComplete="off"
                      className="global-input"
                      value={replyToEmail}
                      onChange={(e) => setReplyToEmail(e.target.value)}
                      placeholder="support@yourcompany.com"
                    />
                  </div>

                  <div className="global-field global-field--full">
                    <label htmlFor="global-default-cc">Default CC Email (Optional)</label>
                    <input
                      id="global-default-cc"
                      type="text"
                      autoComplete="off"
                      className="global-input"
                      value={defaultCcEmail}
                      onChange={(e) => setDefaultCcEmail(e.target.value)}
                      placeholder="accounts@yourcompany.com"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="global-panel-footer">
              <Button type="submit" isLoading={isSaving}>
                {activeTab === "email" ? "💾 Save Email Configuration" : "💾 Save Global Configuration"}
              </Button>
            </div>
          </div>

          {/* RIGHT PANEL: CONTEXTUAL SUMMARY / EMAIL TEST */}
          <div className="global-panel-card">
            {activeTab === "email" ? (
              <>
                <div className="global-panel-header">
                  <div className="global-panel-title-wrap">
                    <span className="global-panel-icon">🧪</span>
                    <div>
                      <p className="global-panel-kicker">Optional Verification</p>
                      <h2 className="global-panel-title">Test Email Delivery</h2>
                    </div>
                  </div>
                </div>

                <div className="global-guide-box">
                  <strong>Email Setup is Completely Optional:</strong>
                  <ul>
                    <li>
                      Leave email disabled if you only print/download PDFs — all other Global Config settings save
                      without requiring email credentials.
                    </li>
                    <li>
                      For Gmail, turn on 2-Step Verification and create a{" "}
                      <a href="https://myaccount.google.com/apppasswords" target="_blank" rel="noreferrer">
                        16-character App Password
                      </a>
                      .
                    </li>
                    <li>
                      Customer emails saved in <strong>Parties</strong> automatically populate <strong>To Email</strong>{" "}
                      when sending invoices.
                    </li>
                  </ul>
                </div>

                <div className="global-field">
                  <label htmlFor="global-test-email">Send Test Email To</label>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input
                      id="global-test-email"
                      type="email"
                      autoComplete="off"
                      className="global-input"
                      value={testToEmail}
                      onChange={(e) => setTestToEmail(e.target.value)}
                      placeholder="your-test-inbox@gmail.com"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      isLoading={isTesting}
                      onClick={handleTestSend}
                      style={{ whiteSpace: "nowrap" }}
                    >
                      ✉️ Send Test
                    </Button>
                  </div>
                </div>

                {testFeedback && (
                  <div
                    className={`global-alert ${
                      testFeedback.type === "success" ? "global-alert--success" : "global-alert--error"
                    }`}
                    style={{ marginTop: 12, marginBottom: 0 }}
                  >
                    <span>{testFeedback.type === "success" ? "✅" : "⚠️"}</span>
                    <span>{testFeedback.msg}</span>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="global-panel-header">
                  <div className="global-panel-title-wrap">
                    <span className="global-panel-icon">📊</span>
                    <div>
                      <p className="global-panel-kicker">Active Snapshot</p>
                      <h2 className="global-panel-title">Current System Defaults</h2>
                    </div>
                  </div>
                </div>

                <div className="global-summary-list">
                  <div className="global-summary-row">
                    <span>Base Currency</span>
                    <strong>{defaultCurrency}</strong>
                  </div>
                  <div className="global-summary-row">
                    <span>Date Format</span>
                    <strong>{dateFormat}</strong>
                  </div>
                  <div className="global-summary-row">
                    <span>Financial Year Start</span>
                    <strong>{fyLabel}</strong>
                  </div>
                  <div className="global-summary-row">
                    <span>Credit Terms</span>
                    <strong>{defaultCreditDays} Days</strong>
                  </div>
                  <div className="global-summary-row">
                    <span>Default GST Rate</span>
                    <strong>{defaultGstRate}%</strong>
                  </div>
                  <div className="global-summary-row">
                    <span>Document Prefixes</span>
                    <strong>
                      {invoicePrefix} / {nonGstPrefix} / {importPrefix}
                    </strong>
                  </div>
                  <div className="global-summary-row">
                    <span>Import Mode &amp; Advance</span>
                    <strong>
                      {defaultImportMode} · {defaultImportAdvancePct}%
                    </strong>
                  </div>
                  <div className="global-summary-row">
                    <span>Outgoing Email</span>
                    <strong style={{ color: config?.emailConfigured ? "#059669" : "#64748b" }}>
                      {config?.emailConfigured ? "CONFIGURED" : "OPTIONAL (OFF)"}
                    </strong>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </form>
    </div>
  );
}
