import React from "react";
import "../finance.css";

export default function TransactionViewDialog({ isOpen, onClose, transaction }) {
  if (!isOpen || !transaction) return null;

  const handlePrint = () => {
    window.print();
  };

  const getVoucherTitle = () => {
    switch (transaction.transactionType) {
      case "RECEIPT":
        return "Customer Receipt Voucher";
      case "PAYMENT":
        return "Payment Voucher";
      case "EXPENSE":
        return "Operating Expense Voucher";
      case "CONTRA":
        return "Contra Transfer Voucher";
      default:
        return "Financial Transaction Voucher";
    }
  };

  const getVoucherIcon = () => {
    switch (transaction.transactionType) {
      case "RECEIPT": return "📥";
      case "PAYMENT": return "📤";
      case "EXPENSE": return "💸";
      case "CONTRA":  return "🔄";
      default: return "📑";
    }
  };

  return (
    <div className="finance-modal-backdrop">
      <div className="finance-modal" style={{ maxWidth: "660px" }}>
        <div className="fin-modal-header">
          <div className="fin-modal-header-left">
            <span className="fin-modal-header-icon">{getVoucherIcon()}</span>
            <div>
              <h3 className="fin-modal-title">Transaction Voucher: #{transaction.voucherNumber}</h3>
              <p className="fin-modal-subtitle">
                Official financial ledger record &bull; {transaction.transactionDate}
              </p>
            </div>
          </div>
          <button type="button" className="fin-modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <div className="fin-modal-body">
          <div className="voucher-paper" id="printable-voucher">
            <div className="voucher-header">
              <div>
                <div className="voucher-title">{getVoucherTitle()}</div>
                <div style={{ fontSize: "0.76rem", color: "#64748b", marginTop: "0.2rem" }}>
                  TradeFlow ERP &bull; {transaction.companyName || "Primary Company"}
                </div>
              </div>
              <div style={{ textAlign: "right" }}>
                <div style={{ fontWeight: 800, fontSize: "0.95rem", color: "#0f172a" }}>
                  #{transaction.voucherNumber}
                </div>
                <div style={{ fontSize: "0.74rem", color: "#64748b" }}>
                  Date: {transaction.transactionDate}
                </div>
                <div style={{ marginTop: "0.25rem" }}>
                  <span className={`badge-txn badge-txn--${transaction.transactionType.toLowerCase()}`}>
                    {transaction.transactionType}
                  </span>
                  {" "}
                  <span className={`badge-status--${transaction.status.toLowerCase()}`}>
                    {transaction.status}
                  </span>
                </div>
              </div>
            </div>

            <table className="voucher-table">
              <tbody>
                <tr>
                  <td style={{ width: "35%", fontWeight: 600, background: "#f8fafc" }}>Payment Mode</td>
                  <td>{transaction.paymentMode?.replace("_", " ")}</td>
                </tr>
                {transaction.partyName && (
                  <tr>
                    <td style={{ fontWeight: 600, background: "#f8fafc" }}>
                      {transaction.transactionType === "RECEIPT" ? "Received From (Customer)" : "Paid To (Supplier)"}
                    </td>
                    <td style={{ fontWeight: 700 }}>
                      {transaction.partyName} ({transaction.partyType || "Party"})
                    </td>
                  </tr>
                )}
                {transaction.fromAccountName && (
                  <tr>
                    <td style={{ fontWeight: 600, background: "#f8fafc" }}>From Account (Deducted)</td>
                    <td>{transaction.fromAccountName} ({transaction.fromAccountType})</td>
                  </tr>
                )}
                {transaction.toAccountName && (
                  <tr>
                    <td style={{ fontWeight: 600, background: "#f8fafc" }}>To Account (Credited)</td>
                    <td>{transaction.toAccountName} ({transaction.toAccountType})</td>
                  </tr>
                )}
                {transaction.expenseCategoryName && (
                  <tr>
                    <td style={{ fontWeight: 600, background: "#f8fafc" }}>Expense Category</td>
                    <td>{transaction.expenseCategoryName}</td>
                  </tr>
                )}
                {transaction.referenceNumber && (
                  <tr>
                    <td style={{ fontWeight: 600, background: "#f8fafc" }}>Ref / UTR / Cheque #</td>
                    <td>{transaction.referenceNumber}</td>
                  </tr>
                )}
                {transaction.referenceInvoiceNumber && (
                  <tr>
                    <td style={{ fontWeight: 600, background: "#f8fafc" }}>Settled Invoice / Bill</td>
                    <td>
                      {transaction.referenceInvoiceType} #{transaction.referenceInvoiceNumber}
                    </td>
                  </tr>
                )}
                {transaction.notes && (
                  <tr>
                    <td style={{ fontWeight: 600, background: "#f8fafc" }}>Notes / Remarks</td>
                    <td>{transaction.notes}</td>
                  </tr>
                )}
                <tr style={{ background: "#f8fafc", fontSize: "0.95rem", fontWeight: 800 }}>
                  <td>Total Amount</td>
                  <td style={{ color: "#0f172a" }}>
                    ₹{Number(transaction.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* STAMPED DUAL ENTRY POSTING EVIDENCE */}
            <div style={{ marginTop: "1rem", padding: "0.75rem", background: "#f8fafc", borderRadius: "6px", border: "1px solid #e2e8f0", fontSize: "0.78rem" }}>
              <div style={{ fontWeight: 700, color: "#334155", marginBottom: "0.4rem" }}>
                ⚖️ Stamped Synchronized Accounting Entries:
              </div>
              {transaction.transactionType === "RECEIPT" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                  <div style={{ padding: "0.4rem 0.6rem", background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "4px" }}>
                    <div style={{ fontWeight: 700, color: "#166534" }}>1. Master Company Treasury (Dr)</div>
                    <div style={{ color: "#15803d" }}>Inflow to {transaction.toAccountName} (+₹{Number(transaction.amount || 0).toLocaleString("en-IN")})</div>
                  </div>
                  <div style={{ padding: "0.4rem 0.6rem", background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: "4px" }}>
                    <div style={{ fontWeight: 700, color: "#1e40af" }}>2. Customer Party Ledger (Cr)</div>
                    <div style={{ color: "#1d4ed8" }}>Settled against {transaction.partyName} (-₹{Number(transaction.amount || 0).toLocaleString("en-IN")})</div>
                  </div>
                </div>
              )}
              {transaction.transactionType === "PAYMENT" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                  <div style={{ padding: "0.4rem 0.6rem", background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: "4px" }}>
                    <div style={{ fontWeight: 700, color: "#1e40af" }}>1. Supplier Party Ledger (Dr)</div>
                    <div style={{ color: "#1d4ed8" }}>Settle payable of {transaction.partyName} (+₹{Number(transaction.amount || 0).toLocaleString("en-IN")})</div>
                  </div>
                  <div style={{ padding: "0.4rem 0.6rem", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "4px" }}>
                    <div style={{ fontWeight: 700, color: "#991b1b" }}>2. Master Company Treasury (Cr)</div>
                    <div style={{ color: "#b91c1c" }}>Outflow from {transaction.fromAccountName} (-₹{Number(transaction.amount || 0).toLocaleString("en-IN")})</div>
                  </div>
                </div>
              )}
              {transaction.transactionType === "EXPENSE" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                  <div style={{ padding: "0.4rem 0.6rem", background: "#faf5ff", border: "1px solid #e9d5ff", borderRadius: "4px" }}>
                    <div style={{ fontWeight: 700, color: "#6b21a8" }}>1. Expense Ledger (Dr)</div>
                    <div style={{ color: "#7e22ce" }}>Cost booked to {transaction.expenseCategoryName}</div>
                  </div>
                  <div style={{ padding: "0.4rem 0.6rem", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "4px" }}>
                    <div style={{ fontWeight: 700, color: "#991b1b" }}>2. Master Company Treasury (Cr)</div>
                    <div style={{ color: "#b91c1c" }}>Paid from {transaction.fromAccountName} (-₹{Number(transaction.amount || 0).toLocaleString("en-IN")})</div>
                  </div>
                </div>
              )}
              {transaction.transactionType === "CONTRA" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                  <div style={{ padding: "0.4rem 0.6rem", background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "4px" }}>
                    <div style={{ fontWeight: 700, color: "#166534" }}>1. Receiving Account (Dr)</div>
                    <div style={{ color: "#15803d" }}>Inflow to {transaction.toAccountName}</div>
                  </div>
                  <div style={{ padding: "0.4rem 0.6rem", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "4px" }}>
                    <div style={{ fontWeight: 700, color: "#991b1b" }}>2. Sending Account (Cr)</div>
                    <div style={{ color: "#b91c1c" }}>Outflow from {transaction.fromAccountName}</div>
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", marginTop: "1.5rem", paddingTop: "1rem", borderTop: "1px dashed #cbd5e1", fontSize: "0.72rem", color: "#64748b" }}>
              <div>
                <div>Recorded By: {transaction.createdByName || "Authorized User"}</div>
                <div>Timestamp: {transaction.createdAt?.replace("T", " ")?.substring(0, 19)}</div>
              </div>
              <div style={{ textAlign: "right", borderTop: "1px solid #475569", width: "150px", paddingTop: "0.25rem" }}>
                Authorized Signature
              </div>
            </div>
          </div>
        </div>

        <div className="fin-modal-footer">
          <button type="button" className="fin-btn-cancel" onClick={handlePrint}>
            🖨️ Print Voucher
          </button>
          <button type="button" className="fin-btn-submit fin-btn-submit--payment" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
