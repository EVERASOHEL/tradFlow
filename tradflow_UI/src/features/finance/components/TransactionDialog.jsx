import React, { useState, useEffect } from "react";
import {
  useRecordTransactionMutation,
  useGetBankAccountsQuery,
  useGetExpenseCategoriesQuery,
} from "../financeApi";
import { useGetPartiesQuery, useGetPurchasesQuery } from "../../purchases/purchasesApi";
import { useGetSalesQuery } from "../../sales/salesApi";
import "../finance.css";

export default function TransactionDialog({
  isOpen,
  onClose,
  companyId,
  initialType = "RECEIPT",
  initialInvoice = null,
}) {
  const [recordTransaction, { isLoading }] = useRecordTransactionMutation();

  const { data: accounts = [] } = useGetBankAccountsQuery(companyId, { skip: !companyId || !isOpen });
  const { data: categories = [] } = useGetExpenseCategoriesQuery(companyId, { skip: !companyId || !isOpen });

  const [txnType, setTxnType] = useState(initialType);
  const [partyType, setPartyType] = useState(initialType === "RECEIPT" ? "CUSTOMER" : "SUPPLIER");

  const { data: parties = [] } = useGetPartiesQuery(
    { companyId, type: partyType },
    { skip: !companyId || !isOpen || (txnType !== "RECEIPT" && txnType !== "PAYMENT") }
  );

  const safeAccounts = Array.isArray(accounts) ? accounts : Array.isArray(accounts?.records) ? accounts.records : [];
  const safeCategories = Array.isArray(categories) ? categories : Array.isArray(categories?.records) ? categories.records : [];
  const safeParties = Array.isArray(parties) ? parties : Array.isArray(parties?.records) ? parties.records : [];

  const [formData, setFormData] = useState({
    transactionDate: new Date().toISOString().split("T")[0],
    paymentMode: "BANK_TRANSFER",
    amount: "",
    fromAccountId: "",
    toAccountId: "",
    partyId: "",
    expenseCategoryId: "",
    referenceNumber: "",
    referenceInvoiceType: "NONE",
    referenceInvoiceId: "",
    referenceInvoiceNumber: "",
    notes: "",
  });

  const [errorMsg, setErrorMsg] = useState("");

  // Default accounts initialization
  useEffect(() => {
    if (safeAccounts.length > 0) {
      const defaultAcc = safeAccounts.find((a) => a.isDefault) || safeAccounts[0];
      setFormData((prev) => ({
        ...prev,
        fromAccountId: prev.fromAccountId || defaultAcc?.id || "",
        toAccountId: prev.toAccountId || defaultAcc?.id || "",
      }));
    }
  }, [accounts]);

  useEffect(() => {
    if (!isOpen) return;

    if (initialInvoice) {
      if (initialInvoice.invoiceNumber) {
        // Sales Invoice
        setTxnType("RECEIPT");
        setPartyType("CUSTOMER");
        setFormData((prev) => ({
          ...prev,
          partyId: initialInvoice.customerId || "",
          referenceInvoiceId: initialInvoice.id || "",
          referenceInvoiceNumber: initialInvoice.invoiceNumber || "",
          referenceInvoiceType: "SALE",
          amount: String(initialInvoice.outstandingAmount ?? initialInvoice.balanceAmount ?? initialInvoice.grandTotal ?? ""),
          notes: `Receipt for Sales Inv #${initialInvoice.invoiceNumber}`,
        }));
      } else if (initialInvoice.purchaseNumber) {
        // Purchase Bill
        setTxnType("PAYMENT");
        setPartyType("SUPPLIER");
        setFormData((prev) => ({
          ...prev,
          partyId: initialInvoice.supplierId || "",
          referenceInvoiceId: initialInvoice.id || "",
          referenceInvoiceNumber: initialInvoice.purchaseNumber || "",
          referenceInvoiceType: "PURCHASE",
          amount: String(initialInvoice.outstandingAmount ?? initialInvoice.grandTotal ?? ""),
          notes: `Payment for Purchase Bill #${initialInvoice.purchaseNumber}`,
        }));
      }
    } else {
      setTxnType(initialType);
      setPartyType(initialType === "RECEIPT" ? "CUSTOMER" : "SUPPLIER");
      setFormData((prev) => ({
        ...prev,
        partyId: "",
        referenceInvoiceId: "",
        referenceInvoiceNumber: "",
        referenceInvoiceType: initialType === "RECEIPT" ? "SALE" : initialType === "PAYMENT" ? "PURCHASE" : "NONE",
        amount: "",
        notes: "",
      }));
    }
    setErrorMsg("");
  }, [initialType, initialInvoice, isOpen]);

  // Fetch invoices when party is selected
  const { data: customerSales } = useGetSalesQuery(
    { companyId, status: "CONFIRMED", size: 50 },
    { skip: !companyId || !isOpen || txnType !== "RECEIPT" || !formData.partyId }
  );

  const { data: supplierPurchases } = useGetPurchasesQuery(
    { companyId, status: "CONFIRMED", size: 50 },
    { skip: !companyId || !isOpen || txnType !== "PAYMENT" || !formData.partyId }
  );

  const salesList = Array.isArray(customerSales?.records)
    ? customerSales.records
    : Array.isArray(customerSales)
    ? customerSales
    : [];

  const purchasesList = Array.isArray(supplierPurchases?.records)
    ? supplierPurchases.records
    : Array.isArray(supplierPurchases)
    ? supplierPurchases
    : [];

  const filteredSales = salesList.filter(
    (s) => (s.customerId === formData.partyId || s.partyId === formData.partyId) && Number(s.outstandingAmount ?? s.balanceAmount ?? 0) > 0
  );

  const filteredPurchases = purchasesList.filter(
    (p) => (p.supplierId === formData.partyId || p.partyId === formData.partyId) && Number(p.outstandingAmount ?? p.balanceAmount ?? 0) > 0
  );

  if (!isOpen) return null;

  const handleTypeChange = (type) => {
    setTxnType(type);
    if (type === "RECEIPT") setPartyType("CUSTOMER");
    if (type === "PAYMENT") setPartyType("SUPPLIER");
    setFormData((prev) => ({
      ...prev,
      partyId: "",
      referenceInvoiceId: "",
      referenceInvoiceNumber: "",
      referenceInvoiceType: type === "RECEIPT" ? "SALE" : type === "PAYMENT" ? "PURCHASE" : "NONE",
    }));
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleInvoiceSelect = (e) => {
    const invoiceId = e.target.value;
    if (!invoiceId) {
      setFormData((prev) => ({
        ...prev,
        referenceInvoiceId: "",
        referenceInvoiceNumber: "",
      }));
      return;
    }

    if (txnType === "RECEIPT") {
      const sale = filteredSales.find((s) => s.id === invoiceId);
      if (sale) {
        setFormData((prev) => ({
          ...prev,
          referenceInvoiceId: sale.id,
          referenceInvoiceNumber: sale.invoiceNumber,
          referenceInvoiceType: "SALE",
          amount: String(sale.outstandingAmount || sale.grandTotal || ""),
        }));
      }
    } else if (txnType === "PAYMENT") {
      const purchase = filteredPurchases.find((p) => p.id === invoiceId);
      if (purchase) {
        setFormData((prev) => ({
          ...prev,
          referenceInvoiceId: purchase.id,
          referenceInvoiceNumber: purchase.purchaseNumber,
          referenceInvoiceType: "PURCHASE",
          amount: String(purchase.outstandingAmount || purchase.grandTotal || ""),
        }));
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    const amt = parseFloat(formData.amount);
    if (!amt || amt <= 0) {
      setErrorMsg("Please enter a valid amount greater than 0");
      return;
    }

    if (txnType === "RECEIPT" && !formData.toAccountId) {
      setErrorMsg("Please select receiving Bank/Cash account");
      return;
    }

    if (txnType === "PAYMENT" && !formData.fromAccountId) {
      setErrorMsg("Please select paying Bank/Cash account");
      return;
    }

    if (txnType === "EXPENSE" && !formData.fromAccountId) {
      setErrorMsg("Please select source account for expense");
      return;
    }

    if (txnType === "EXPENSE" && !formData.expenseCategoryId) {
      setErrorMsg("Please select expense category");
      return;
    }

    if (txnType === "CONTRA") {
      if (!formData.fromAccountId || !formData.toAccountId) {
        setErrorMsg("Please select both From and To accounts");
        return;
      }
      if (formData.fromAccountId === formData.toAccountId) {
        setErrorMsg("From and To accounts cannot be identical");
        return;
      }
    }

    try {
      await recordTransaction({
        companyId,
        transactionType: txnType,
        transactionDate: formData.transactionDate,
        paymentMode: formData.paymentMode,
        amount: amt,
        fromAccountId: (txnType === "PAYMENT" || txnType === "EXPENSE" || txnType === "CONTRA") ? formData.fromAccountId : null,
        toAccountId: (txnType === "RECEIPT" || txnType === "CONTRA") ? formData.toAccountId : null,
        partyId: (txnType === "RECEIPT" || txnType === "PAYMENT") ? formData.partyId || null : null,
        partyType: (txnType === "RECEIPT" || txnType === "PAYMENT") ? partyType : null,
        expenseCategoryId: txnType === "EXPENSE" ? formData.expenseCategoryId : null,
        referenceNumber: formData.referenceNumber,
        referenceInvoiceType: (txnType === "RECEIPT" && formData.referenceInvoiceId) ? "SALE" : (txnType === "PAYMENT" && formData.referenceInvoiceId) ? "PURCHASE" : "NONE",
        referenceInvoiceId: formData.referenceInvoiceId || null,
        referenceInvoiceNumber: formData.referenceInvoiceNumber || null,
        notes: formData.notes,
      }).unwrap();

      onClose();
    } catch (err) {
      setErrorMsg(err?.data?.message || err?.error || "Failed to record transaction");
    }
  };

  const getHeaderIcon = () => {
    switch (txnType) {
      case "RECEIPT": return "📥";
      case "PAYMENT": return "📤";
      case "EXPENSE": return "💸";
      case "CONTRA":  return "🔄";
      default: return "📑";
    }
  };

  return (
    <div className="finance-modal-backdrop">
      <div className="finance-modal">
        {/* Header */}
        <div className="fin-modal-header">
          <div className="fin-modal-header-left">
            <span className="fin-modal-header-icon">{getHeaderIcon()}</span>
            <div>
              <h3 className="fin-modal-title">Record Financial Transaction</h3>
              <p className="fin-modal-subtitle">
                {txnType === "RECEIPT" && "Inward settlement from customer with optional sales invoice matching"}
                {txnType === "PAYMENT" && "Outward payment to vendor with optional purchase bill settlement"}
                {txnType === "EXPENSE" && "Operating expense logged against selected ledger category"}
                {txnType === "CONTRA" && "Internal balance transfer between own accounts"}
              </p>
            </div>
          </div>
          <button type="button" className="fin-modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        {/* 4-Type Segmented Pill Navigation */}
        <div className="fin-type-nav-wrapper">
          <div className="fin-type-nav">
            <button
              type="button"
              className={`fin-type-btn ${txnType === "RECEIPT" ? "fin-type-btn--active fin-type-btn--receipt" : ""}`}
              onClick={() => handleTypeChange("RECEIPT")}
            >
              <span className="fin-type-btn-icon">📥</span>
              <span>Customer Receipt</span>
            </button>
            <button
              type="button"
              className={`fin-type-btn ${txnType === "PAYMENT" ? "fin-type-btn--active fin-type-btn--payment" : ""}`}
              onClick={() => handleTypeChange("PAYMENT")}
            >
              <span className="fin-type-btn-icon">📤</span>
              <span>Supplier Payment</span>
            </button>
            <button
              type="button"
              className={`fin-type-btn ${txnType === "EXPENSE" ? "fin-type-btn--active fin-type-btn--expense" : ""}`}
              onClick={() => handleTypeChange("EXPENSE")}
            >
              <span className="fin-type-btn-icon">💸</span>
              <span>Direct Expense</span>
            </button>
            <button
              type="button"
              className={`fin-type-btn ${txnType === "CONTRA" ? "fin-type-btn--active fin-type-btn--contra" : ""}`}
              onClick={() => handleTypeChange("CONTRA")}
            >
              <span className="fin-type-btn-icon">🔄</span>
              <span>Contra Transfer</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0, width: "100%", maxWidth: "100%", overflowX: "hidden" }}>
          <div className="fin-modal-body">
            {errorMsg && (
              <div style={{ padding: "0.5rem 0.75rem", background: "#fef2f2", color: "#dc2626", borderRadius: "6px", fontSize: "0.78rem", border: "1px solid #fecaca" }}>
                {errorMsg}
              </div>
            )}

            <div className="fin-form-grid">
              <div className="fin-form-group">
                <label className="fin-form-label">
                  Transaction Date <span className="fin-required">*</span>
                </label>
                <input
                  type="date"
                  name="transactionDate"
                  className="fin-form-control"
                  value={formData.transactionDate}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="fin-form-group">
                <label className="fin-form-label">
                  Payment Mode <span className="fin-required">*</span>
                </label>
                <select
                  name="paymentMode"
                  className="fin-form-control"
                  value={formData.paymentMode}
                  onChange={handleChange}
                >
                  <option value="BANK_TRANSFER">Bank Transfer (NEFT / RTGS / IMPS)</option>
                  <option value="UPI">UPI / QR Code</option>
                  <option value="CHEQUE">Cheque / Demand Draft</option>
                  <option value="CASH">Cash</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              {/* Source Account for PAYMENT, EXPENSE, CONTRA */}
              {(txnType === "PAYMENT" || txnType === "EXPENSE" || txnType === "CONTRA") && (
                <div className="fin-form-group">
                  <label className="fin-form-label">
                    From Account (Debit Source) <span className="fin-required">*</span>
                  </label>
                  <select
                    name="fromAccountId"
                    className="fin-form-control"
                    value={formData.fromAccountId}
                    onChange={handleChange}
                    required
                  >
                    <option value="">-- Select Source Account --</option>
                    {safeAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.accountName} ({acc.accountType}) - ₹{Number(acc.currentBalance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Destination Account for RECEIPT, CONTRA */}
              {(txnType === "RECEIPT" || txnType === "CONTRA") && (
                <div className="fin-form-group">
                  <label className="fin-form-label">
                    To Account (Credit Destination) <span className="fin-required">*</span>
                  </label>
                  <select
                    name="toAccountId"
                    className="fin-form-control"
                    value={formData.toAccountId}
                    onChange={handleChange}
                    required
                  >
                    <option value="">-- Select Destination Account --</option>
                    {safeAccounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {acc.accountName} ({acc.accountType}) - ₹{Number(acc.currentBalance || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Party Selection for RECEIPT or PAYMENT */}
              {(txnType === "RECEIPT" || txnType === "PAYMENT") && (
                <div className="fin-form-group">
                  <label className="fin-form-label">
                    {txnType === "RECEIPT" ? "Customer" : "Supplier / Vendor"}
                  </label>
                  <select
                    name="partyId"
                    className="fin-form-control"
                    value={formData.partyId}
                    onChange={handleChange}
                  >
                    <option value="">-- Select {txnType === "RECEIPT" ? "Customer" : "Supplier"} --</option>
                    {safeParties.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.partyName} {p.phone ? `(${p.phone})` : ""}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Linked Invoice for RECEIPT */}
              {txnType === "RECEIPT" && formData.partyId && filteredSales.length > 0 && (
                <div className="fin-form-group">
                  <label className="fin-form-label">Settle Sales Invoice (Optional)</label>
                  <select
                    name="referenceInvoiceId"
                    className="fin-form-control"
                    value={formData.referenceInvoiceId}
                    onChange={handleInvoiceSelect}
                  >
                    <option value="">-- On Account (No Invoice Linked) --</option>
                    {filteredSales.map((s) => (
                      <option key={s.id} value={s.id}>
                        Inv #{s.invoiceNumber} (Due: ₹{Number(s.outstandingAmount).toLocaleString("en-IN")})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Linked Invoice for PAYMENT */}
              {txnType === "PAYMENT" && formData.partyId && filteredPurchases.length > 0 && (
                <div className="fin-form-group">
                  <label className="fin-form-label">Settle Purchase Bill (Optional)</label>
                  <select
                    name="referenceInvoiceId"
                    className="fin-form-control"
                    value={formData.referenceInvoiceId}
                    onChange={handleInvoiceSelect}
                  >
                    <option value="">-- On Account (No Bill Linked) --</option>
                    {filteredPurchases.map((p) => (
                      <option key={p.id} value={p.id}>
                        Bill #{p.purchaseNumber} (Due: ₹{Number(p.outstandingAmount).toLocaleString("en-IN")})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Expense Category for EXPENSE */}
              {txnType === "EXPENSE" && (
                <div className="fin-form-group">
                  <label className="fin-form-label">
                    Expense Category <span className="fin-required">*</span>
                  </label>
                  <select
                    name="expenseCategoryId"
                    className="fin-form-control"
                    value={formData.expenseCategoryId}
                    onChange={handleChange}
                    required
                  >
                    <option value="">-- Select Expense Category --</option>
                    {safeCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.categoryName}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="fin-form-group">
                <label className="fin-form-label">
                  Amount (₹) <span className="fin-required">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  name="amount"
                  className="fin-form-control"
                  placeholder="0.00"
                  value={formData.amount}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="fin-form-group">
                <label className="fin-form-label">Reference / UTR / Cheque #</label>
                <input
                  type="text"
                  name="referenceNumber"
                  className="fin-form-control"
                  placeholder="Transaction UTR, Cheque #, etc."
                  value={formData.referenceNumber}
                  onChange={handleChange}
                />
              </div>

              {/* Remarks spans full width with proper vertical label/input stack */}
              <div className="fin-form-group fin-form-group--full">
                <label className="fin-form-label">Notes / Remarks</label>
                <input
                  type="text"
                  name="notes"
                  className="fin-form-control"
                  placeholder="Additional context or remarks..."
                  value={formData.notes}
                  onChange={handleChange}
                />
              </div>
            </div>

            {/* STAMPED DOUBLE-ENTRY JOURNAL PREVIEW */}
            <div style={{
              marginTop: "1.25rem",
              padding: "0.85rem 1rem",
              borderRadius: "8px",
              background: "#f8fafc",
              border: "1px solid #cbd5e1",
              fontSize: "0.82rem"
            }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.5rem" }}>
                <span style={{ fontWeight: 700, color: "#1e293b", display: "inline-flex", alignItems: "center", gap: "6px" }}>
                  <span>⚖️</span> Stamped Double-Entry Journal Impact
                </span>
                <span style={{ fontSize: "0.72rem", background: "#e2e8f0", color: "#475569", padding: "2px 8px", borderRadius: "12px", fontWeight: 600 }}>
                  Synchronized Posting
                </span>
              </div>

              {txnType === "RECEIPT" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                  <div style={{ padding: "0.6rem 0.75rem", background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "6px" }}>
                    <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "#166534", textTransform: "uppercase" }}>
                      Entry 1: Master Company Treasury
                    </div>
                    <div style={{ fontWeight: 800, color: "#15803d", marginTop: "2px" }}>
                      Dr. {safeAccounts.find((a) => a.id === formData.toAccountId)?.accountName || "Bank / Cash Account"}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "#166534", marginTop: "2px" }}>
                      +₹{Number(formData.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })} (Inflow to TradeFlow)
                    </div>
                  </div>

                  <div style={{ padding: "0.6rem 0.75rem", background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: "6px" }}>
                    <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "#1e40af", textTransform: "uppercase" }}>
                      Entry 2: Customer Party Ledger
                    </div>
                    <div style={{ fontWeight: 800, color: "#1d4ed8", marginTop: "2px" }}>
                      Cr. {safeParties.find((p) => p.id === formData.partyId)?.partyName || "Customer Ledger"}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "#1e40af", marginTop: "2px" }}>
                      -₹{Number(formData.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })} (Settles {formData.referenceInvoiceNumber ? `Inv #${formData.referenceInvoiceNumber}` : "Receivable Debt"})
                    </div>
                  </div>
                </div>
              )}

              {txnType === "PAYMENT" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                  <div style={{ padding: "0.6rem 0.75rem", background: "#eff6ff", border: "1px solid #bfdbfe", borderRadius: "6px" }}>
                    <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "#1e40af", textTransform: "uppercase" }}>
                      Entry 1: Supplier Party Ledger
                    </div>
                    <div style={{ fontWeight: 800, color: "#1d4ed8", marginTop: "2px" }}>
                      Dr. {safeParties.find((p) => p.id === formData.partyId)?.partyName || "Supplier Ledger"}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "#1e40af", marginTop: "2px" }}>
                      +₹{Number(formData.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })} (Settles {formData.referenceInvoiceNumber ? `Bill #${formData.referenceInvoiceNumber}` : "Vendor Payable"})
                    </div>
                  </div>

                  <div style={{ padding: "0.6rem 0.75rem", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "6px" }}>
                    <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "#991b1b", textTransform: "uppercase" }}>
                      Entry 2: Master Company Treasury
                    </div>
                    <div style={{ fontWeight: 800, color: "#b91c1c", marginTop: "2px" }}>
                      Cr. {safeAccounts.find((a) => a.id === formData.fromAccountId)?.accountName || "Bank / Cash Account"}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "#991b1b", marginTop: "2px" }}>
                      -₹{Number(formData.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })} (Outflow from TradeFlow)
                    </div>
                  </div>
                </div>
              )}

              {txnType === "EXPENSE" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                  <div style={{ padding: "0.6rem 0.75rem", background: "#faf5ff", border: "1px solid #e9d5ff", borderRadius: "6px" }}>
                    <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "#6b21a8", textTransform: "uppercase" }}>
                      Entry 1: Operating Expense Account
                    </div>
                    <div style={{ fontWeight: 800, color: "#7e22ce", marginTop: "2px" }}>
                      Dr. {safeCategories.find((c) => c.id === formData.expenseCategoryId)?.categoryName || "Expense Ledger"}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "#6b21a8", marginTop: "2px" }}>
                      ₹{Number(formData.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })} (P&L Overhead Cost)
                    </div>
                  </div>

                  <div style={{ padding: "0.6rem 0.75rem", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "6px" }}>
                    <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "#991b1b", textTransform: "uppercase" }}>
                      Entry 2: Master Company Treasury
                    </div>
                    <div style={{ fontWeight: 800, color: "#b91c1c", marginTop: "2px" }}>
                      Cr. {safeAccounts.find((a) => a.id === formData.fromAccountId)?.accountName || "Bank / Cash Account"}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "#991b1b", marginTop: "2px" }}>
                      -₹{Number(formData.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })} (Outflow from TradeFlow)
                    </div>
                  </div>
                </div>
              )}

              {txnType === "CONTRA" && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                  <div style={{ padding: "0.6rem 0.75rem", background: "#f0fdf4", border: "1px solid #bbf7d0", borderRadius: "6px" }}>
                    <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "#166534", textTransform: "uppercase" }}>
                      Entry 1: Receiving Treasury Account
                    </div>
                    <div style={{ fontWeight: 800, color: "#15803d", marginTop: "2px" }}>
                      Dr. {safeAccounts.find((a) => a.id === formData.toAccountId)?.accountName || "To Account"}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "#166534", marginTop: "2px" }}>
                      +₹{Number(formData.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })} (Internal Inflow)
                    </div>
                  </div>

                  <div style={{ padding: "0.6rem 0.75rem", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "6px" }}>
                    <div style={{ fontSize: "0.7rem", fontWeight: 700, color: "#991b1b", textTransform: "uppercase" }}>
                      Entry 2: Sending Treasury Account
                    </div>
                    <div style={{ fontWeight: 800, color: "#b91c1c", marginTop: "2px" }}>
                      Cr. {safeAccounts.find((a) => a.id === formData.fromAccountId)?.accountName || "From Account"}
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "#991b1b", marginTop: "2px" }}>
                      -₹{Number(formData.amount || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 })} (Internal Outflow)
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="fin-modal-footer">
            <button type="button" className="fin-btn-cancel" onClick={onClose} disabled={isLoading}>
              Cancel
            </button>
            <button
              type="submit"
              className={`fin-btn-submit fin-btn-submit--${txnType.toLowerCase()}`}
              disabled={isLoading}
            >
              {isLoading ? "Recording..." : `Confirm ${txnType}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
