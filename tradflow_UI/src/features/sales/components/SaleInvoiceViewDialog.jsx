import { useState } from "react";
import Button from "../../../components/common/Button/Button";
import { useActiveCompany } from "../../../hooks/useActiveCompany";
import SaleInvoicePdfDialog from "./SaleInvoicePdfDialog";
import "../sales.css";

export default function SaleInvoiceViewDialog({
  sale,
  onClose,
  onCancelSale,
  onEditSale,
  isCancelling,
  onOpenPdf,
}) {
  const [showPdf, setShowPdf] = useState(false);
  const { activeCompany } = useActiveCompany();
  if (!sale) return null;

  const formatINR = (val) =>
    `₹${Number(val || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  const isGst = sale.transactionType === "GST";
  const items = sale.items || [];

  const invoiceNum = sale.invoiceNumber || sale.saleNumber;
  const invoiceDt = sale.invoiceDate || sale.saleDate;
  const dueAmt = sale.outstandingAmount !== undefined ? sale.outstandingAmount : sale.balanceAmount;
  const totalTaxCalculated =
    Number(sale.totalTaxAmount) > 0
      ? Number(sale.totalTaxAmount)
      : Number(sale.cgstAmount || 0) + Number(sale.sgstAmount || 0) + Number(sale.igstAmount || 0);

  const sellerCompany = activeCompany || {
    companyName: sale.companyName || "Active Company",
  };

  const sellerName = sellerCompany?.tradeName || sellerCompany?.companyName || "Active Company";
  const sellerAddress = [
    sellerCompany?.addressLine1,
    sellerCompany?.addressLine2,
    sellerCompany?.city,
    sellerCompany?.pincode,
    sellerCompany?.country,
  ]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="sale-modal-overlay">
      <div className="sale-modal sale-modal--view">
        <header className="sale-modal__header">
          <div className="sale-modal__header-left">
            <span className="sale-modal__icon">📄</span>
            <div>
              <h2 className="sale-modal__title">
                Sales Invoice: {invoiceNum}
                <span
                  className={`status-badge status-badge--${
                    sale.status === "COMPLETED" || sale.status === "CONFIRMED"
                      ? "success"
                      : sale.status === "CANCELLED"
                      ? "danger"
                      : "warning"
                  }`}
                  style={{ marginLeft: 12, verticalAlign: "middle" }}
                >
                  {sale.status}
                </span>
                <span
                  className={`badge-pill ${
                    isGst ? "badge-pill--blue" : "badge-pill--teal"
                  }`}
                  style={{ marginLeft: 8, verticalAlign: "middle" }}
                >
                  {isGst ? "GST Sales" : "Non-GST Sales"}
                </span>
                {sale.isTemporary && (
                  <span
                    className="badge-pill badge-pill--temp"
                    style={{ marginLeft: 8, verticalAlign: "middle" }}
                  >
                    ⏳ Proforma / Temporary (Mock)
                  </span>
                )}
              </h2>
              <p className="sale-modal__sub">
                Date: {invoiceDt} | Customer: {sale.customerName} (
                {sale.customerGstin || "Unregistered"})
              </p>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button
              type="button"
              className="btn-print-invoice-shortcut"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "5px",
                fontSize: "0.8rem",
                fontWeight: 600,
                background: "#0284c7",
                color: "#ffffff",
                border: "1px solid #0369a1",
                padding: "0.35rem 0.75rem",
                borderRadius: "6px",
                cursor: "pointer",
              }}
              onClick={() => (onOpenPdf ? onOpenPdf(sale) : setShowPdf(true))}
              title="Open Printable Tax Invoice PDF format"
            >
              <span>🖨️</span>
              <span>Print / PDF Format</span>
            </button>
            <button type="button" className="sale-modal__close" onClick={onClose} aria-label="Close">
              ✕
            </button>
          </div>
        </header>

        <div className="sale-view-content">
          {sale.isTemporary && (
            <div className="sale-temp-alert-banner" style={{ marginBottom: "16px" }}>
              <span className="temp-alert-icon">⚡</span>
              <div className="temp-alert-content">
                <strong>Proforma / Temporary Sales Invoice</strong>
                <p>This invoice is created off-the-record for temporary viewing/quotation. Zero stock was deducted from warehouse inventory, and these amounts do not reflect in actual company sales turnover.</p>
              </div>
            </div>
          )}
          {/* Compact Top Strip with Rich Hover Popovers */}
          <div className="sale-view-compact-strip">
            {/* Seller Company Chip */}
            <div className="view-info-item">
              <span className="view-info-icon">🏛️</span>
              <span className="view-info-label">Seller:</span>
              <strong className="view-info-value">{sellerName}</strong>
              <span className="view-info-badge">ℹ️ Details</span>

              <div className="view-info-popover">
                <div className="popover-header">
                  <span className="popover-badge">Issued By (Seller Company)</span>
                  <h4 className="popover-name">{sellerCompany?.companyName || sellerName}</h4>
                  {sellerCompany?.tradeName && sellerCompany.tradeName !== sellerCompany.companyName && (
                    <div style={{ fontSize: "0.75rem", color: "#64748b" }}>Trade Name: {sellerCompany.tradeName}</div>
                  )}
                </div>
                <div className="popover-body">
                  <div className="popover-row">
                    <span className="popover-label">GSTIN:</span>
                    <span className="popover-val">
                      {sellerCompany?.gstin ? <strong>{sellerCompany.gstin}</strong> : <em style={{ color: "#94a3b8" }}>Not Configured</em>}
                    </span>
                  </div>
                  {sellerCompany?.pan && (
                    <div className="popover-row">
                      <span className="popover-label">PAN:</span>
                      <span className="popover-val">{sellerCompany.pan}</span>
                    </div>
                  )}
                  {sellerAddress && (
                    <div className="popover-row">
                      <span className="popover-label">Address:</span>
                      <span className="popover-val">{sellerAddress}</span>
                    </div>
                  )}
                  {(sellerCompany?.phone || sellerCompany?.email) && (
                    <div className="popover-row">
                      <span className="popover-label">Contact:</span>
                      <span className="popover-val">
                        {[sellerCompany?.phone, sellerCompany?.email].filter(Boolean).join(" | ")}
                      </span>
                    </div>
                  )}
                  {sellerCompany?.bankName && (
                    <div className="popover-row" style={{ marginTop: "4px", borderTop: "1px dashed #e2e8f0", paddingTop: "4px" }}>
                      <span className="popover-label">Bank:</span>
                      <span className="popover-val">
                        <strong>{sellerCompany.bankName}</strong> {sellerCompany.accountNumber ? `(A/C: ${sellerCompany.accountNumber})` : ""}
                      </span>
                    </div>
                  )}
                  {activeCompany?.ifscCode && (
                    <div className="popover-row">
                      <span className="popover-label">IFSC:</span>
                      <span className="popover-val"><code>{activeCompany.ifscCode}</code></span>
                    </div>
                  )}
                  {activeCompany?.upiId && (
                    <div className="popover-row">
                      <span className="popover-label">UPI ID:</span>
                      <span className="popover-val" style={{ color: "#0284c7" }}>{activeCompany.upiId}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Customer Chip */}
            <div className="view-info-item">
              <span className="view-info-icon">🏢</span>
              <span className="view-info-label">Customer:</span>
              <strong className="view-info-value">{sale.customerName}</strong>
              <span className="view-info-badge">ℹ️ Details</span>

              <div className="view-info-popover">
                <div className="popover-header">
                  <span className="popover-badge">Billed To (Customer)</span>
                  <h4 className="popover-name">{sale.customerName}</h4>
                </div>
                <div className="popover-body">
                  <div className="popover-row">
                    <span className="popover-label">GSTIN:</span>
                    <span className="popover-val">
                      {sale.customerGstin ? <strong>{sale.customerGstin}</strong> : <em style={{ color: "#94a3b8" }}>Unregistered</em>}
                    </span>
                  </div>
                  <div className="popover-row">
                    <span className="popover-label">State:</span>
                    <span className="popover-val">{sale.placeOfSupply || "N/A"}</span>
                  </div>
                  {(sale.billingAddress || sale.customerAddress) && (
                    <div className="popover-row">
                      <span className="popover-label">Address:</span>
                      <span className="popover-val">{sale.billingAddress || sale.customerAddress}</span>
                    </div>
                  )}
                  {sale.customerPhone && (
                    <div className="popover-row">
                      <span className="popover-label">Phone:</span>
                      <span className="popover-val">{sale.customerPhone}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Invoice Summary Chip */}
            <div className="view-info-item">
              <span className="view-info-icon">🧾</span>
              <span className="view-info-label">Invoice:</span>
              <strong className="view-info-value">#{invoiceNum}</strong>
              <span className="view-info-date">({invoiceDt})</span>
              <span className="view-info-badge">ℹ️ Info</span>

              <div className="view-info-popover">
                <div className="popover-header">
                  <span className="popover-badge">Invoice Summary</span>
                  <h4 className="popover-name">#{invoiceNum}</h4>
                </div>
                <div className="popover-body">
                  <div className="popover-row">
                    <span className="popover-label">Date:</span>
                    <span className="popover-val">{invoiceDt}</span>
                  </div>
                  <div className="popover-row">
                    <span className="popover-label">Type:</span>
                    <span className="popover-val"><strong>{isGst ? "Tax Invoice (GST)" : "Commercial Invoice (Non-GST)"}</strong></span>
                  </div>
                  <div className="popover-row">
                    <span className="popover-label">Status:</span>
                    <span className="popover-val">
                      <span className={`status-badge status-badge--${
                        sale.status === "COMPLETED" || sale.status === "CONFIRMED"
                          ? "success"
                          : sale.status === "CANCELLED"
                          ? "danger"
                          : "warning"
                      }`}>
                        {sale.status}
                      </span>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Payment Status Chip */}
            <div className="view-info-item">
              <span className="view-info-icon">💳</span>
              <span className="view-info-label">Total:</span>
              <strong className="view-info-value">{formatINR(sale.grandTotal)}</strong>
              <span className="view-info-divider">·</span>
              <span className="view-info-due">
                Due: <strong className={Number(dueAmt) > 0 ? "text-danger" : "text-success"}>{formatINR(dueAmt)}</strong>
              </span>
              <span className="view-info-badge">ℹ️ Status</span>

              <div className="view-info-popover popover--right">
                <div className="popover-header">
                  <span className="popover-badge">Payment Status</span>
                  <h4 className="popover-name">{Number(dueAmt) <= 0 ? "Fully Paid" : "Balance Pending"}</h4>
                </div>
                <div className="popover-body">
                  <div className="popover-row">
                    <span className="popover-label">Grand Total:</span>
                    <span className="popover-val"><strong>{formatINR(sale.grandTotal)}</strong></span>
                  </div>
                  <div className="popover-row">
                    <span className="popover-label">Paid Amount:</span>
                    <span className="popover-val" style={{ color: "#059669", fontWeight: 600 }}>{formatINR(sale.paidAmount)}</span>
                  </div>
                  <div className="popover-row">
                    <span className="popover-label">Balance Due:</span>
                    <span className="popover-val">
                      <strong className={Number(dueAmt) > 0 ? "text-danger" : "text-success"}>{formatINR(dueAmt)}</strong>
                    </span>
                  </div>
                  <div className="popover-row">
                    <span className="popover-label">Payment Mode:</span>
                    <span className="popover-val">{sale.paymentMode || "Credit (30 Days)"}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Table Container */}
          <div className="sale-view-table-container">
            <table className="sale-items-table sale-view-table">
              <thead>
                <tr>
                  <th style={{ width: "36px", textAlign: "center" }}>#</th>
                  <th style={{ textAlign: "left" }}>Product Details</th>
                  <th style={{ width: "80px", textAlign: "center" }}>HSN</th>
                  <th style={{ width: "70px", textAlign: "center" }}>Qty</th>
                  <th style={{ width: "85px", textAlign: "right" }}>Unit Price</th>
                  <th style={{ width: "95px", textAlign: "right" }}>{isGst ? "Taxable" : "Net Amount"}</th>
                  {isGst && <th style={{ width: "70px", textAlign: "center" }}>GST Rate</th>}
                  {isGst && <th style={{ width: "90px", textAlign: "right" }}>GST Amount</th>}
                  <th style={{ width: "100px", textAlign: "right" }}>Line Total</th>
                </tr>
              </thead>
              <tbody>
                {items.map((item, idx) => {
                  const gstAmount =
                    Number(item.totalTaxAmount) > 0
                      ? Number(item.totalTaxAmount)
                      : Number(item.cgstAmount || 0) +
                        Number(item.sgstAmount || 0) +
                        Number(item.igstAmount || 0);
                  const lineTotal =
                    item.totalAmount !== undefined
                      ? item.totalAmount
                      : item.lineTotal !== undefined
                      ? item.lineTotal
                      : Number(item.taxableAmount || 0) + gstAmount;

                  return (
                    <tr key={idx}>
                      <td style={{ textAlign: "center", color: "#64748b" }}>{idx + 1}</td>
                      <td className="product-view-cell">
                        <div className="product-view-name">{item.productName || "Product"}</div>
                        {item.productCode && (
                          <div className="product-view-code-tag">
                            <code>{item.productCode}</code>
                          </div>
                        )}
                      </td>
                      <td style={{ textAlign: "center" }}>{item.hsnCode || "—"}</td>
                      <td style={{ textAlign: "center", fontWeight: 600 }}>{item.quantity} PCS</td>
                      <td style={{ textAlign: "right" }} className="cell-num">{formatINR(item.unitPrice)}</td>
                      <td style={{ textAlign: "right" }} className="cell-num">{formatINR(item.taxableAmount)}</td>
                      {isGst && <td style={{ textAlign: "center" }}>{item.taxRate}%</td>}
                      {isGst && <td style={{ textAlign: "right" }} className="cell-num">{formatINR(gstAmount)}</td>}
                      <td style={{ textAlign: "right", fontWeight: 700 }} className="cell-num">{formatINR(lineTotal)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Symmetrical 2-Column Bottom Layout */}
          <div className="sale-view-bottom-layout">
            {/* Left Column: Settlement Info & Terms */}
            <div className="sale-view-left-panel">
              <div className="sale-view-settlement-card">
                <div className="settlement-card-header">
                  <span className="settlement-icon">💳</span>
                  <strong>Payment &amp; Settlement Details</strong>
                  <span className={`status-badge status-badge--${Number(dueAmt) <= 0 ? "success" : Number(sale.paidAmount) > 0 ? "warning" : "danger"}`}>
                    {Number(dueAmt) <= 0 ? "PAID IN FULL" : Number(sale.paidAmount) > 0 ? "PARTIAL PAYMENT" : "PENDING ON CREDIT"}
                  </span>
                </div>
                <div className="settlement-card-grid">
                  <div className="settlement-item">
                    <span className="settlement-label">Payment Mode</span>
                    <span className="settlement-val">
                      {sale.paymentMode === "CASH"
                        ? "💵 Cash"
                        : sale.paymentMode === "BANK"
                        ? "🏦 Bank Transfer"
                        : sale.paymentMode === "UPI"
                        ? "📲 UPI"
                        : "📋 Commercial Credit (30 Days)"}
                    </span>
                  </div>
                  <div className="settlement-item">
                    <span className="settlement-label">Amount Paid</span>
                    <span className="settlement-val font-semibold" style={{ color: "#15803d" }}>
                      {formatINR(sale.paidAmount)}
                    </span>
                  </div>
                  <div className="settlement-item">
                    <span className="settlement-label">Balance Outstanding</span>
                    <span className={`settlement-val font-bold ${Number(dueAmt) > 0 ? "text-danger" : "text-success"}`}>
                      {formatINR(dueAmt)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Company Bank & Remittance Details for Payments */}
              {(activeCompany?.bankName || activeCompany?.accountNumber || activeCompany?.upiId) && (
                <div className="sale-view-settlement-card" style={{ marginTop: "10px" }}>
                  <div className="settlement-card-header">
                    <span className="settlement-icon">🏦</span>
                    <strong>Company Bank Details (For Payment Remittance)</strong>
                  </div>
                  <div className="settlement-card-grid">
                    {activeCompany.bankName && (
                      <div className="settlement-item">
                        <span className="settlement-label">Bank Name</span>
                        <span className="settlement-val font-semibold">{activeCompany.bankName}</span>
                      </div>
                    )}
                    {activeCompany.accountNumber && (
                      <div className="settlement-item">
                        <span className="settlement-label">Account No</span>
                        <span className="settlement-val font-semibold">{activeCompany.accountNumber}</span>
                      </div>
                    )}
                    {activeCompany.ifscCode && (
                      <div className="settlement-item">
                        <span className="settlement-label">IFSC Code</span>
                        <span className="settlement-val"><code>{activeCompany.ifscCode}</code></span>
                      </div>
                    )}
                    {activeCompany.upiId && (
                      <div className="settlement-item">
                        <span className="settlement-label">UPI ID / VPA</span>
                        <span className="settlement-val" style={{ color: "#0284c7", fontWeight: 600 }}>{activeCompany.upiId}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {sale.remarks ? (
                <div className="sale-view-remarks-card">
                  <span className="remarks-label">📝 Remarks / Delivery Notes:</span>
                  <p className="remarks-content">{sale.remarks}</p>
                </div>
              ) : (
                <div className="sale-view-terms-card">
                  <span className="terms-label">ℹ️ Terms &amp; Conditions:</span>
                  <p className="terms-content">
                    {isGst
                      ? "Computer generated tax invoice. Goods once sold are subject to standard commercial terms."
                      : "Computer generated commercial bill of supply. Goods once sold are subject to standard commercial terms."}
                  </p>
                </div>
              )}
            </div>

            {/* Right Column: Financial Totals */}
            <div className="sale-view-totals">
              <div className="view-tot-row">
                <span>{isGst ? "Taxable Goods Value:" : "Goods Net Subtotal:"}</span>
                <strong>{formatINR(sale.taxableAmount)}</strong>
              </div>
              {isGst && (
                <>
                  {Number(sale.cgstAmount || 0) > 0 && (
                    <div className="view-tot-row">
                      <span>CGST:</span>
                      <span>{formatINR(sale.cgstAmount)}</span>
                    </div>
                  )}
                  {Number(sale.sgstAmount || 0) > 0 && (
                    <div className="view-tot-row">
                      <span>SGST:</span>
                      <span>{formatINR(sale.sgstAmount)}</span>
                    </div>
                  )}
                  {Number(sale.igstAmount || 0) > 0 && (
                    <div className="view-tot-row">
                      <span>IGST:</span>
                      <span>{formatINR(sale.igstAmount)}</span>
                    </div>
                  )}
                  <div className="view-tot-row highlight-tax">
                    <span>Total Tax:</span>
                    <strong>{formatINR(totalTaxCalculated)}</strong>
                  </div>
                </>
              )}
              {Number(sale.otherCharges || 0) > 0 && (
                <div className="view-tot-row">
                  <span>Other Charges:</span>
                  <span>{formatINR(sale.otherCharges)}</span>
                </div>
              )}
              {Number(sale.roundOff || 0) !== 0 && (
                <div className="view-tot-row">
                  <span>Round Off:</span>
                  <span>{formatINR(sale.roundOff)}</span>
                </div>
              )}
              <div className="view-tot-divider" />
              <div className="view-tot-row view-tot-grand">
                <span>Grand Total:</span>
                <span className="grand-val">{formatINR(sale.grandTotal)}</span>
              </div>
            </div>
          </div>
        </div>

        <footer className="sale-modal__footer">
          <Button
            type="button"
            style={{
              background: "#0284c7",
              borderColor: "#0369a1",
              color: "#ffffff",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px",
            }}
            onClick={() => (onOpenPdf ? onOpenPdf(sale) : setShowPdf(true))}
          >
            <span>🖨️</span>
            <span>Print / PDF Format</span>
          </Button>

          {sale.status !== "CANCELLED" && onEditSale && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                onClose();
                onEditSale(sale);
              }}
            >
              ✏️ Edit Invoice
            </Button>
          )}
          {sale.status !== "CANCELLED" && onCancelSale && (
            <Button
              type="button"
              variant="danger"
              isLoading={isCancelling}
              onClick={() => onCancelSale(sale)}
            >
              Cancel Sale &amp; Restore Stock
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onClose}>
            Close
          </Button>
        </footer>
      </div>

      {showPdf && <SaleInvoicePdfDialog sale={sale} onClose={() => setShowPdf(false)} />}
    </div>
  );
}
