import { useEffect, useMemo, useState } from "react";
import { useDispatch } from "react-redux";
import { Link } from "react-router-dom";
import Button from "../../../components/common/Button/Button";
import { ROUTES } from "../../../constants/route.constants";
import { useSendSaleEmailMutation } from "../salesApi";
import { companiesApi, useGetCompanyQuery } from "../../companies/companiesApi";
import { setActiveCompany } from "../../companies/companySlice";
import { useGetGlobalEmailStatusQuery } from "../../settings/settingsApi";

function formatDate(dateVal) {
  if (!dateVal) return "—";
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return String(dateVal);
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function formatInr(val) {
  const num = Number(val || 0);
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function getDocLabel(sale) {
  if (sale?.isTemporary) return "Proforma Invoice";
  if (String(sale?.transactionType || "").toUpperCase() === "NON_GST") {
    return "Commercial Invoice";
  }
  return "Tax Invoice";
}

function buildPdfFilename(invoiceNumber) {
  const safe = (invoiceNumber || "Invoice").replace(/[^A-Za-z0-9_-]/g, "_");
  return `Tax_Invoice_${safe}.pdf`;
}

export default function SaleEmailDialog({ sale, customers = [], activeCompany, onClose }) {
  const dispatch = useDispatch();
  const [sendSaleEmail, { isLoading }] = useSendSaleEmailMutation();
  const { data: liveCompany, refetch: refetchCompany } = useGetCompanyQuery(activeCompany?.id, {
    skip: !activeCompany?.id,
  });
  const { data: globalEmailStatus, isLoading: isCheckingGlobal } = useGetGlobalEmailStatusQuery();

  const companyData = liveCompany || activeCompany;
  const companyName = companyData?.companyName || companyData?.name || "TradeFlow ERP";
  const docLabel = getDocLabel(sale);

  const partyEmail = useMemo(() => {
    if (sale?.customerEmail && sale.customerEmail.trim()) {
      return sale.customerEmail.trim();
    }
    const matched = customers.find((c) => c.id === sale?.customerId);
    return matched?.email ? matched.email.trim() : "";
  }, [sale?.customerEmail, sale?.customerId, customers]);

  const companySmtpConfigured = Boolean(companyData?.smtpConfigured);
  const globalEmailConfigured = Boolean(globalEmailStatus?.configured);
  const smtpAlreadyConfigured = companySmtpConfigured || globalEmailConfigured;

  const [toEmail, setToEmail] = useState(partyEmail);
  const [ccEmail, setCcEmail] = useState("");
  const [subject, setSubject] = useState(
    `${docLabel} ${sale?.invoiceNumber || ""} from ${companyName}`.trim()
  );
  const [message, setMessage] = useState(
    `Dear ${sale?.customerName || "Customer"},\n\n` +
      `Please find attached your ${docLabel} (${sale?.invoiceNumber || ""}) dated ${formatDate(
        sale?.invoiceDate
      )} for ₹${formatInr(sale?.grandTotal)}.\n\n` +
      `Please let us know if you have any questions.\n\n` +
      `Regards,\n${companyName}`
  );
  const [attachPdf, setAttachPdf] = useState(true);

  const [showSmtp, setShowSmtp] = useState(false);
  const [smtpHost, setSmtpHost] = useState(companyData?.smtpHost || "smtp.gmail.com");
  const [smtpPort, setSmtpPort] = useState(
    companyData?.smtpPort ? String(companyData.smtpPort) : "587"
  );
  const [smtpUsername, setSmtpUsername] = useState(
    companyData?.smtpUsername || companyData?.email || ""
  );
  const [smtpPassword, setSmtpPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [saveSmtpSettings, setSaveSmtpSettings] = useState(true);

  useEffect(() => {
    if (partyEmail) {
      setToEmail((prev) => prev || partyEmail);
    }
  }, [partyEmail]);

  useEffect(() => {
    if (globalEmailStatus?.defaultCcEmail) {
      setCcEmail((prev) => prev || globalEmailStatus.defaultCcEmail);
    }
  }, [globalEmailStatus?.defaultCcEmail]);

  useEffect(() => {
    if (!liveCompany) return;
    dispatch(setActiveCompany(liveCompany));
    if (liveCompany.smtpHost) setSmtpHost(liveCompany.smtpHost);
    if (liveCompany.smtpPort) setSmtpPort(String(liveCompany.smtpPort));
    if (liveCompany.smtpUsername || liveCompany.email) {
      setSmtpUsername((prev) => prev || liveCompany.smtpUsername || liveCompany.email || "");
    }
    if (liveCompany.smtpConfigured) {
      setShowSmtp(false);
    }
  }, [liveCompany, dispatch]);

  const [errorMsg, setErrorMsg] = useState("");
  const [sentResult, setSentResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!toEmail.trim()) {
      setErrorMsg("Please enter at least one recipient email address.");
      return;
    }
    if (!subject.trim()) {
      setErrorMsg("Please enter an email subject.");
      return;
    }

    const payload = {
      toEmail: toEmail.trim(),
      ccEmail: ccEmail.trim() || null,
      subject: subject.trim(),
      message: message.trim(),
      attachPdf,
      saveSmtpSettings: Boolean(saveSmtpSettings && showSmtp),
    };

    if (showSmtp) {
      payload.smtpHost = smtpHost.trim() || null;
      payload.smtpPort = smtpPort ? Number(smtpPort) : 587;
      payload.smtpUsername = smtpUsername.trim() || null;
      if (smtpPassword.trim()) {
        payload.smtpPassword = smtpPassword.trim();
      }
    }

    try {
      const res = await sendSaleEmail({ id: sale.id, body: payload }).unwrap();
      if (res?.smtpSaved) {
        dispatch(
          companiesApi.util.invalidateTags([
            { type: "Company", id: "MY" },
            { type: "Company", id: "LIST" },
            { type: "Company", id: activeCompany?.id },
          ])
        );
        if (activeCompany?.id) {
          const refreshed = await refetchCompany();
          if (refreshed?.data) {
            dispatch(setActiveCompany(refreshed.data));
          }
        }
      }
      setSentResult(res);
    } catch (err) {
      const apiMsg =
        err?.data?.message ||
        err?.data?.error ||
        err?.error ||
        "Failed to send email. Please check recipient email address.";
      setErrorMsg(apiMsg);
    }
  };

  return (
    <div className="sale-modal-overlay">
      <div className="sale-modal sale-email-modal" role="dialog" aria-modal="true">
        <div className="sale-modal__header">
          <div className="sale-modal__header-left">
            <span className="sale-modal__icon">✉️</span>
            <div>
              <h2 className="sale-modal__title">Email Sales Invoice</h2>
              <p className="sale-modal__sub">
                {sale?.invoiceNumber} &bull; {sale?.customerName} &bull; ₹{formatInr(sale?.grandTotal)}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="sale-modal__close"
            onClick={onClose}
            aria-label="Close email dialog"
            disabled={isLoading}
          >
            ✕
          </button>
        </div>

        <form className="sale-email-form" onSubmit={handleSubmit}>
          {errorMsg && (
            <div className="sale-email-alert sale-email-alert--error">
              <span>⚠️</span>
              <span>{errorMsg}</span>
            </div>
          )}

          {sentResult ? (
            <div className="sale-email-success-box">
              <div className="sale-email-success-icon">✅</div>
              <h3>Invoice Email Sent Successfully!</h3>
              <p>
                Delivered <strong>{sentResult.invoiceNumber}</strong> to{" "}
                <strong>{sentResult.toEmail}</strong>
                {sentResult.ccEmail ? ` (CC: ${sentResult.ccEmail})` : ""}.
              </p>
              {sentResult.pdfAttached && (
                <div className="sale-email-attachment-pill">
                  📎 Attached: {sentResult.attachmentName}
                </div>
              )}
              {sentResult.smtpSaved && (
                <p className="sale-email-saved-note">
                  ✓ SMTP settings saved for {companyName} for future invoices.
                </p>
              )}
              <div className="sale-email-success-actions">
                <Button type="button" onClick={onClose}>
                  Close
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="sale-email-grid">
                <div className="sale-email-field">
                  <label htmlFor="sale-email-to">
                    To Email <span className="sale-email-req">*</span>
                  </label>
                  <input
                    id="sale-email-to"
                    type="text"
                    className="sale-input"
                    placeholder="customer@company.com (comma-separated for multiple)"
                    value={toEmail}
                    onChange={(e) => setToEmail(e.target.value)}
                    required
                  />
                  {partyEmail ? (
                    <span className="sale-email-hint" style={{ color: "#15803d", fontWeight: 600 }}>
                      ✓ Auto-filled from {sale?.customerName || "Party"}&apos;s configured email ({partyEmail})
                    </span>
                  ) : (
                    <span className="sale-email-hint">
                      No email saved on {sale?.customerName || "customer"}&apos;s party profile — enter recipient address or update in{" "}
                      <Link to={ROUTES.PARTIES} onClick={onClose}>
                        Parties
                      </Link>
                      .
                    </span>
                  )}
                </div>

                <div className="sale-email-field">
                  <label htmlFor="sale-email-cc">CC Email (Optional)</label>
                  <input
                    id="sale-email-cc"
                    type="text"
                    className="sale-input"
                    placeholder="accounts@company.com"
                    value={ccEmail}
                    onChange={(e) => setCcEmail(e.target.value)}
                  />
                </div>
              </div>

              <div className="sale-email-field">
                <label htmlFor="sale-email-subject">
                  Subject <span className="sale-email-req">*</span>
                </label>
                <input
                  id="sale-email-subject"
                  type="text"
                  className="sale-input"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                />
              </div>

              <div className="sale-email-field">
                <label htmlFor="sale-email-message">Message</label>
                <textarea
                  id="sale-email-message"
                  className="sale-input sale-email-textarea"
                  rows={5}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </div>

              <label className="sale-email-attach-row">
                <input
                  type="checkbox"
                  checked={attachPdf}
                  onChange={(e) => setAttachPdf(e.target.checked)}
                />
                <span>Attach A4 Tally Tax Invoice PDF</span>
                <span className="sale-email-attachment-pill">
                  📎 {buildPdfFilename(sale?.invoiceNumber)}
                </span>
              </label>

              <div className="sale-email-smtp-card">
                <button
                  type="button"
                  className="sale-email-smtp-toggle"
                  onClick={() => setShowSmtp((prev) => !prev)}
                >
                  <span className="sale-email-smtp-title">
                    <span>
                      {smtpAlreadyConfigured
                        ? `✉️ Sender: ${companySmtpConfigured ? companyData?.smtpUsername : globalEmailStatus?.smtpUsername} (${companySmtpConfigured ? "Company Config" : "Global Config"})`
                        : "⚙️ Email Sender Settings"}
                    </span>
                    <span
                      className={`sale-email-smtp-badge ${
                        smtpAlreadyConfigured
                          ? "sale-email-smtp-badge--ok"
                          : "sale-email-smtp-badge--warn"
                      }`}
                    >
                      {isCheckingGlobal
                        ? "Checking..."
                        : smtpAlreadyConfigured
                        ? "Ready (Global/Company)"
                        : "Configure in Global Config"}
                    </span>
                  </span>
                  <span className="sale-email-smtp-chevron">{showSmtp ? "▲" : "▼"}</span>
                </button>

                {!smtpAlreadyConfigured && !isCheckingGlobal && !showSmtp && (
                  <div style={{ padding: "8px 12px", fontSize: "12px", color: "#475569", borderTop: "1px solid #e2e8f0" }}>
                    Configure outgoing email once in{" "}
                    <Link to={ROUTES.SETTINGS_GLOBAL} onClick={onClose} style={{ fontWeight: 700, color: "#2563eb" }}>
                      Settings → Global Config
                    </Link>{" "}
                    (no need to enter SMTP details here every time).
                  </div>
                )}

                {showSmtp && (
                  <div className="sale-email-smtp-body">
                    <p className="sale-email-smtp-note">
                      For Gmail, turn on <strong>2-Step Verification</strong> and create a{" "}
                      <a
                        href="https://myaccount.google.com/apppasswords"
                        target="_blank"
                        rel="noreferrer"
                      >
                        16-character App Password
                      </a>{" "}
                      (host <code>smtp.gmail.com</code>, port <code>587</code>). Your regular Gmail
                      login password will not work.
                    </p>
                    <div className="sale-email-smtp-grid">
                      <div className="sale-email-field">
                        <label htmlFor="smtp-host">SMTP Host</label>
                        <input
                          id="smtp-host"
                          type="text"
                          className="sale-input"
                          placeholder="smtp.gmail.com"
                          value={smtpHost}
                          onChange={(e) => setSmtpHost(e.target.value)}
                        />
                      </div>

                      <div className="sale-email-field">
                        <label htmlFor="smtp-port">Port</label>
                        <input
                          id="smtp-port"
                          type="number"
                          className="sale-input"
                          placeholder="587"
                          value={smtpPort}
                          onChange={(e) => setSmtpPort(e.target.value)}
                        />
                      </div>

                      <div className="sale-email-field">
                        <label htmlFor="smtp-username">Sender Email</label>
                        <input
                          id="smtp-username"
                          type="email"
                          className="sale-input"
                          placeholder="yourbusiness@gmail.com"
                          value={smtpUsername}
                          onChange={(e) => setSmtpUsername(e.target.value)}
                        />
                      </div>

                      <div className="sale-email-field">
                        <label htmlFor="smtp-password">
                          App Password{" "}
                          {smtpAlreadyConfigured && (
                            <span className="sale-email-hint-inline">(leave blank to keep saved)</span>
                          )}
                        </label>
                        <div className="sale-email-pass-wrap">
                          <input
                            id="smtp-password"
                            type={showPassword ? "text" : "password"}
                            className="sale-input"
                            placeholder={
                              smtpAlreadyConfigured ? "••••••••••••" : "16-char Gmail App Password"
                            }
                            value={smtpPassword}
                            onChange={(e) => setSmtpPassword(e.target.value)}
                          />
                          <button
                            type="button"
                            className="sale-email-pass-btn"
                            onClick={() => setShowPassword((v) => !v)}
                            title={showPassword ? "Hide password" : "Show password"}
                          >
                            {showPassword ? "🙈" : "👁"}
                          </button>
                        </div>
                      </div>
                    </div>

                    <label className="sale-email-save-check">
                      <input
                        type="checkbox"
                        checked={saveSmtpSettings}
                        onChange={(e) => setSaveSmtpSettings(e.target.checked)}
                      />
                      <span>Save SMTP settings for {companyName}</span>
                    </label>
                  </div>
                )}
              </div>

              <div className="sale-modal__footer">
                <Button type="button" variant="secondary" onClick={onClose} disabled={isLoading}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isLoading}>
                  {isLoading ? "Sending Email..." : "✉️ Send Invoice Email"}
                </Button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}
