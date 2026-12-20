import React, { useState, useEffect } from "react";
import { useCreateBankAccountMutation, useUpdateBankAccountMutation } from "../financeApi";
import "../finance.css";

export default function BankAccountDialog({ isOpen, onClose, companyId, accountToEdit }) {
  const [createAccount, { isLoading: isCreating }] = useCreateBankAccountMutation();
  const [updateAccount, { isLoading: isUpdating }] = useUpdateBankAccountMutation();

  const [formData, setFormData] = useState({
    accountName: "",
    accountType: "BANK",
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    branchName: "",
    openingBalance: "0",
    currencyCode: "INR",
    isDefault: false,
    active: true,
  });

  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (accountToEdit) {
      setFormData({
        accountName: accountToEdit.accountName || "",
        accountType: accountToEdit.accountType || "BANK",
        bankName: accountToEdit.bankName || "",
        accountNumber: accountToEdit.accountNumber || "",
        ifscCode: accountToEdit.ifscCode || "",
        branchName: accountToEdit.branchName || "",
        openingBalance: accountToEdit.openingBalance ? String(accountToEdit.openingBalance) : "0",
        currencyCode: accountToEdit.currencyCode || "INR",
        isDefault: Boolean(accountToEdit.isDefault),
        active: accountToEdit.active !== undefined ? Boolean(accountToEdit.active) : true,
      });
    } else {
      setFormData({
        accountName: "",
        accountType: "BANK",
        bankName: "",
        accountNumber: "",
        ifscCode: "",
        branchName: "",
        openingBalance: "0",
        currencyCode: "INR",
        isDefault: false,
        active: true,
      });
    }
    setErrorMsg("");
  }, [accountToEdit, isOpen]);

  if (!isOpen) return null;

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg("");

    if (!formData.accountName.trim()) {
      setErrorMsg("Account name is required");
      return;
    }

    try {
      if (accountToEdit) {
        await updateAccount({
          id: accountToEdit.id,
          companyId,
          ...formData,
          openingBalance: Number(formData.openingBalance || 0),
        }).unwrap();
      } else {
        await createAccount({
          companyId,
          ...formData,
          openingBalance: Number(formData.openingBalance || 0),
        }).unwrap();
      }
      onClose();
    } catch (err) {
      setErrorMsg(err?.data?.message || err?.error || "Failed to save bank account");
    }
  };

  const isSubmitting = isCreating || isUpdating;

  return (
    <div className="finance-modal-backdrop">
      <div className="finance-modal">
        <div className="fin-modal-header">
          <div className="fin-modal-header-left">
            <span className="fin-modal-header-icon">🏦</span>
            <div>
              <h3 className="fin-modal-title">
                {accountToEdit ? `Edit Account: ${accountToEdit.accountName}` : "Add Bank or Cash Account"}
              </h3>
              <p className="fin-modal-subtitle">
                Configure bank account, cash till, UPI wallet, or credit card for treasury tracking
              </p>
            </div>
          </div>
          <button type="button" className="fin-modal-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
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
                  Account Name <span className="fin-required">*</span>
                </label>
                <input
                  type="text"
                  name="accountName"
                  className="fin-form-control"
                  placeholder="e.g. HDFC Main Current or Petty Cash"
                  value={formData.accountName}
                  onChange={handleChange}
                  required
                />
              </div>

              <div className="fin-form-group">
                <label className="fin-form-label">
                  Account Type <span className="fin-required">*</span>
                </label>
                <select
                  name="accountType"
                  className="fin-form-control"
                  value={formData.accountType}
                  onChange={handleChange}
                >
                  <option value="BANK">Bank Account</option>
                  <option value="CASH">Cash on Hand</option>
                  <option value="UPI">UPI / Digital Wallet</option>
                  <option value="CREDIT_CARD">Credit Card</option>
                </select>
              </div>

              {formData.accountType !== "CASH" && (
                <>
                  <div className="fin-form-group">
                    <label className="fin-form-label">Bank Name</label>
                    <input
                      type="text"
                      name="bankName"
                      className="fin-form-control"
                      placeholder="e.g. HDFC Bank, ICICI, SBI"
                      value={formData.bankName}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="fin-form-group">
                    <label className="fin-form-label">Account / Card Number</label>
                    <input
                      type="text"
                      name="accountNumber"
                      className="fin-form-control"
                      placeholder="Account / Card Number"
                      value={formData.accountNumber}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="fin-form-group">
                    <label className="fin-form-label">IFSC Code</label>
                    <input
                      type="text"
                      name="ifscCode"
                      className="fin-form-control"
                      placeholder="e.g. HDFC0001234"
                      value={formData.ifscCode}
                      onChange={handleChange}
                    />
                  </div>

                  <div className="fin-form-group">
                    <label className="fin-form-label">Branch Name</label>
                    <input
                      type="text"
                      name="branchName"
                      className="fin-form-control"
                      placeholder="Branch location"
                      value={formData.branchName}
                      onChange={handleChange}
                    />
                  </div>
                </>
              )}

              <div className="fin-form-group">
                <label className="fin-form-label">
                  Opening Balance (₹)
                  {accountToEdit && <span style={{ fontSize: "0.68rem", color: "#64748b", fontWeight: 400 }}> (Initial ledger balance)</span>}
                </label>
                <input
                  type="number"
                  step="0.01"
                  name="openingBalance"
                  className="fin-form-control"
                  placeholder="0.00"
                  value={formData.openingBalance}
                  onChange={handleChange}
                />
              </div>

              <div className="fin-form-group">
                <label className="fin-form-label">Currency</label>
                <select
                  name="currencyCode"
                  className="fin-form-control"
                  value={formData.currencyCode}
                  onChange={handleChange}
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="CNY">CNY (¥)</option>
                </select>
              </div>

              <div className="fin-form-group fin-form-group--full" style={{ display: "flex", gap: "2rem", marginTop: "0.25rem", padding: "6px 0" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.78rem", fontWeight: 600, color: "#334155", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    name="isDefault"
                    checked={formData.isDefault}
                    onChange={handleChange}
                  />
                  <span>Set as Primary / Default Account</span>
                </label>

                <label style={{ display: "flex", alignItems: "center", gap: "6px", fontSize: "0.78rem", fontWeight: 600, color: "#334155", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    name="active"
                    checked={formData.active}
                    onChange={handleChange}
                  />
                  <span>Active</span>
                </label>
              </div>
            </div>
          </div>

          <div className="fin-modal-footer">
            <button type="button" className="fin-btn-cancel" onClick={onClose} disabled={isSubmitting}>
              Cancel
            </button>
            <button type="submit" className="fin-btn-submit fin-btn-submit--payment" disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : accountToEdit ? "Update Account" : "Create Account"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
