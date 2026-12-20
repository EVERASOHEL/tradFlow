import { useState, useMemo, useEffect, useRef } from "react";
import Button from "../../../components/common/Button/Button";
import ErrorMessage from "../../../components/common/ErrorMessage/ErrorMessage";
import SaleProductAutocomplete from "./SaleProductAutocomplete";
import SaleCustomerAutocomplete from "./SaleCustomerAutocomplete";
import PartyDialog from "../../parties/components/PartyDialog";
import "../sales.css";

const GST_RATES = [0, 5, 12, 18, 28];

function CompanyHoverInfo({ company, label, badge = "🏢" }) {
  if (!company) {
    return <span style={{ color: "#94a3b8", fontSize: "0.82rem" }}>No Company Selected</span>;
  }

  return (
    <div className="company-hover-container">
      <span className="company-hover-trigger">
        <span className="company-hover-icon">{badge}</span>
        <strong className="company-hover-name">{company.companyName}</strong>
        {company.companyCode && (
          <span className="company-hover-code">({company.companyCode})</span>
        )}
        <span className="company-hover-badge-wrap">
          <span className="company-hover-info-badge">ℹ️ Details</span>

          {/* Popover Card on Details Hover */}
          <div className="company-hover-popover">
            <div className="popover-header">
              <span className="popover-badge">{label || "Company Information"}</span>
              <h4 className="popover-name">{company.companyName}</h4>
              {company.companyCode && <span className="popover-code">Code: {company.companyCode}</span>}
            </div>

            <div className="popover-body">
              <div className="popover-row">
                <span className="popover-label">GSTIN:</span>
                <span className="popover-val">
                  {company.gstin ? <strong>{company.gstin}</strong> : <em style={{ color: "#94a3b8" }}>Unregistered</em>}
                </span>
              </div>

              {company.pan && (
                <div className="popover-row">
                  <span className="popover-label">PAN:</span>
                  <span className="popover-val"><strong>{company.pan}</strong></span>
                </div>
              )}

              {(company.addressLine1 || company.city) && (
                <div className="popover-row">
                  <span className="popover-label">Address:</span>
                  <span className="popover-val">
                    {[company.addressLine1, company.addressLine2, company.city, company.pincode].filter(Boolean).join(", ")}
                  </span>
                </div>
              )}

              {company.phone && (
                <div className="popover-row">
                  <span className="popover-label">Phone:</span>
                  <span className="popover-val">📞 {company.phone}</span>
                </div>
              )}

              {company.email && (
                <div className="popover-row">
                  <span className="popover-label">Email:</span>
                  <span className="popover-val">✉ {company.email}</span>
                </div>
              )}

              {(company.bankName || company.upiId) && (
                <div className="popover-bank-section">
                  <div className="popover-bank-title">🏦 Bank &amp; Remittance</div>
                  {company.bankName && (
                    <div className="popover-bank-val">
                      {company.bankName}
                      {company.accountNumber && ` · A/C ${company.accountNumber}`}
                      {company.ifscCode && ` · IFSC ${company.ifscCode}`}
                    </div>
                  )}
                  {company.upiId && (
                    <div className="popover-bank-val">📲 UPI: <strong>{company.upiId}</strong></div>
                  )}
                </div>
              )}
            </div>
          </div>
        </span>
      </span>
    </div>
  );
}

export default function SaleDialog({
  onClose,
  onSave,
  isLoading,
  error,
  customers = [],
  products = [],
  company,
  editSale = null,
  defaultTransactionType = null,
  defaultIsTemporary = false,
  onRefreshData,
}) {
  useEffect(() => {
    if (onRefreshData) {
      onRefreshData();
    }
  }, [onRefreshData]);
  const isEditing = Boolean(editSale);
  const [saleNumber, setSaleNumber] = useState(
    editSale?.invoiceNumber || editSale?.saleNumber || `INV-${Date.now().toString().slice(-6)}`
  );
  const [saleDate, setSaleDate] = useState(
    editSale?.invoiceDate ? editSale.invoiceDate.slice(0, 10) : new Date().toISOString().slice(0, 10)
  );

  // Tax Channel: User can freely issue either GST Tax Invoice or Non-GST Commercial Bill
  // Defaults cleanly from editSale -> explicit caller default -> company GST/PAN setup
  const [transactionType, setTransactionType] = useState(() => {
    if (editSale?.transactionType) {
      return editSale.transactionType.toUpperCase() === "NON_GST" ? "NON_GST" : "GST";
    }
    if (defaultTransactionType) {
      return defaultTransactionType.toUpperCase() === "NON_GST" ? "NON_GST" : "GST";
    }
    const hasGst = Boolean(company?.gstin && company.gstin.trim().length > 0);
    const hasPan = Boolean(company?.pan && company.pan.trim().length > 0);
    return hasGst || hasPan ? "GST" : "NON_GST";
  });

  const isGstInvoice = transactionType === "GST";
  const [gstRate, setGstRate] = useState(() => {
    if (editSale?.items?.[0]?.taxRate != null && Number(editSale.items[0].taxRate) > 0) {
      return Number(editSale.items[0].taxRate);
    }
    return 18;
  });

  // Customer is chosen from customer party ledgers (Sundry Debtors)
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);
  const [customerId, setCustomerId] = useState(
    editSale?.customerId || (customers.length > 0 ? customers[0].id : "")
  );
  const hasAutoSelectedCustomer = useRef(
    Boolean(editSale?.customerId || customers.length > 0)
  );

  useEffect(() => {
    if (
      !hasAutoSelectedCustomer.current &&
      !isEditing &&
      customers.length > 0 &&
      !customerId
    ) {
      hasAutoSelectedCustomer.current = true;
      setCustomerId(customers[0].id);
    }
  }, [customers, isEditing, customerId]);

  const selectedCustomer = useMemo(() => {
    const found = customers.find((c) => c.id === customerId);
    if (found) {
      return {
        id: found.id,
        name: found.partyName || found.name,
        partyName: found.partyName || found.name,
        companyCode: found.companyCode || found.partyCode || found.code,
        gstin: found.gstin,
        pan: found.pan,
        city: found.city,
        stateId: found.stateId,
        state: found.state || found.stateName,
        address: found.address || [found.addressLine1, found.addressLine2, found.city, found.state].filter(Boolean).join(", "),
        phone: found.phone,
        email: found.email,
      };
    }
    return {
      id: editSale?.customerId || "",
      name: editSale?.customerName || "",
      partyName: editSale?.customerName || "",
      gstin: editSale?.customerGstin || "",
      address: editSale?.customerAddress || "",
      phone: editSale?.customerPhone || "",
      email: editSale?.customerEmail || "",
    };
  }, [customerId, customers, editSale]);

  const [isTemporary, setIsTemporary] = useState(
    editSale ? Boolean(editSale.isTemporary) : Boolean(defaultIsTemporary)
  );
  const [remarks] = useState(editSale?.remarks || "");
  const [otherCharges, setOtherCharges] = useState(editSale?.otherCharges || 0);
  const [paidAmount, setPaidAmount] = useState(editSale?.paidAmount || 0);
  const [paymentMode, setPaymentMode] = useState(editSale?.paymentMode || "CREDIT"); // CASH | BANK | UPI | CREDIT

  const [items, setItems] = useState(() => {
    if (editSale?.items && editSale.items.length > 0) {
      return editSale.items.map((it) => ({
        productId: it.productId,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        discountPercent: it.discountPercent || 0,
      }));
    }
    return [
      {
        productId: products[0]?.id || "",
        quantity: 1,
        unitPrice: products[0]?.sellingPrice || products[0]?.purchasePrice || 0,
        discountPercent: 0,
      },
    ];
  });

  // Sync products if products load after mount
  useEffect(() => {
    if (!isEditing && products.length > 0 && items.length === 1 && !items[0].productId) {
      setItems([
        {
          productId: products[0].id,
          quantity: 1,
          unitPrice: products[0].sellingPrice || products[0].purchasePrice || 0,
          discountPercent: 0,
        },
      ]);
    }
  }, [products, isEditing]);

  // Determine if Inter-State (IGST) or Intra-State (CGST+SGST)
  // Prioritizes explicit stateId on company & buyer, then numeric 2-digit GSTIN state prefix
  const isInterState = useMemo(() => {
    if (transactionType !== "GST") return false;
    const resolveNumericStateCode = (stateId, gstin) => {
      if (stateId !== null && stateId !== undefined && stateId !== "") {
        const num = Number(stateId);
        if (!Number.isNaN(num) && num > 0) return num;
      }
      const cleanGstin = (gstin || "").trim();
      if (/^\d{2}/.test(cleanGstin)) {
        return Number(cleanGstin.slice(0, 2));
      }
      return null;
    };

    const sellerState = resolveNumericStateCode(company?.stateId, company?.gstin);
    const buyerState = resolveNumericStateCode(
      selectedCustomer?.stateId,
      selectedCustomer?.gstin
    );
    if (sellerState !== null && buyerState !== null) {
      return sellerState !== buyerState;
    }
    if (selectedCustomer?.state || selectedCustomer?.city) {
      const buyerLoc = (selectedCustomer.state || selectedCustomer.city || "").toLowerCase();
      const sellerLoc = (company?.state || company?.city || "").toLowerCase();
      if (sellerLoc && buyerLoc) {
        return !sellerLoc.includes(buyerLoc) && !buyerLoc.includes(sellerLoc);
      }
    }
    return false;
  }, [transactionType, company, selectedCustomer]);

  const handleAddItem = () => {
    const defaultProd = products[0];
    setItems((prev) => [
      ...prev,
      {
        productId: defaultProd?.id || "",
        quantity: 1,
        unitPrice: defaultProd?.sellingPrice || defaultProd?.purchasePrice || 0,
        discountPercent: 0,
      },
    ]);
  };

  const handleRemoveItem = (index) => {
    if (items.length <= 1) return;
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  const handleItemChange = (index, field, value) => {
    setItems((prev) => {
      const next = [...prev];
      const item = { ...next[index], [field]: value };

      if (field === "productId") {
        const prod = products.find((p) => p.id === value);
        if (prod) {
          item.unitPrice = prod.sellingPrice || prod.purchasePrice || 0;
        }
      }
      next[index] = item;
      return next;
    });
  };

  // Calculations using uniform invoice-level gstRate
  const calculatedItems = useMemo(() => {
    const effectiveTaxRate = transactionType === "GST" ? Number(gstRate || 0) : 0;

    return items.map((item) => {
      const qty = Number(item.quantity || 0);
      const price = Number(item.unitPrice || 0);
      const gross = qty * price;
      const discPct = Number(item.discountPercent || 0);
      const discAmt = (gross * discPct) / 100;
      const taxable = Math.max(gross - discAmt, 0);

      let cgstAmt = 0;
      let sgstAmt = 0;
      let igstAmt = 0;
      let totalTax = 0;

      if (transactionType === "GST") {
        totalTax = (taxable * effectiveTaxRate) / 100;
        if (isInterState) {
          igstAmt = totalTax;
        } else {
          cgstAmt = totalTax / 2;
          sgstAmt = totalTax / 2;
        }
      }

      const lineTotal = taxable + totalTax;

      return {
        ...item,
        taxRate: effectiveTaxRate,
        grossAmount: gross,
        discountAmount: discAmt,
        taxableAmount: taxable,
        cgstAmount: cgstAmt,
        sgstAmount: sgstAmt,
        igstAmount: igstAmt,
        totalTax,
        lineTotal,
      };
    });
  }, [items, transactionType, gstRate, isInterState]);

  const subtotal = calculatedItems.reduce((s, it) => s + it.grossAmount, 0);
  const totalDiscount = calculatedItems.reduce((s, it) => s + it.discountAmount, 0);
  const totalTaxable = calculatedItems.reduce((s, it) => s + it.taxableAmount, 0);
  const totalCgst = calculatedItems.reduce((s, it) => s + it.cgstAmount, 0);
  const totalSgst = calculatedItems.reduce((s, it) => s + it.sgstAmount, 0);
  const totalIgst = calculatedItems.reduce((s, it) => s + it.igstAmount, 0);
  const totalTaxAmount = totalCgst + totalSgst + totalIgst;

  const preRoundTotal = totalTaxable + totalTaxAmount + Number(otherCharges || 0);
  const effectiveRoundOff = Number(
    (Math.round(preRoundTotal) - preRoundTotal).toFixed(2)
  );

  const rawGrandTotal = preRoundTotal + effectiveRoundOff;
  const grandTotal = Math.max(rawGrandTotal, 0);
  const effectivePaidAmount = paymentMode === "CREDIT" ? 0 : Number(paidAmount || 0);
  const balanceAmount = Math.max(grandTotal - effectivePaidAmount, 0);

  // Check if any selected line exceeds current warehouse stock (for real Non-GST / GST invoices)
  const lowStockLineCount = useMemo(() => {
    if (isTemporary) return 0;
    const qtyByProduct = new Map();
    items.forEach((it) => {
      if (!it.productId) return;
      qtyByProduct.set(it.productId, (qtyByProduct.get(it.productId) || 0) + Number(it.quantity || 0));
    });
    let count = 0;
    qtyByProduct.forEach((requestedQty, prodId) => {
      const prod = products.find((p) => p.id === prodId);
      if (prod && requestedQty > Number(prod.currentStock || 0)) {
        count += 1;
      }
    });
    return count;
  }, [items, products, isTemporary]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!customerId) {
      alert("Please select an active customer party");
      return;
    }
    if (items.some((it) => !it.productId || Number(it.quantity) <= 0)) {
      alert("Please ensure each line item has a valid product and quantity > 0");
      return;
    }
    if (items.some((it) => Number(it.unitPrice) < 0 || Number(it.discountPercent || 0) < 0 || Number(it.discountPercent || 0) > 100)) {
      alert("Please verify unit price (>= 0) and discount % (0 to 100)");
      return;
    }
    if (effectivePaidAmount < 0 || effectivePaidAmount > grandTotal) {
      alert("Paid amount must be between ₹0.00 and the Invoice Grand Total");
      return;
    }

    const effectiveTaxRate = transactionType === "GST" ? Number(gstRate || 0) : 0;

    const payload = {
      invoiceNumber: saleNumber,
      saleNumber,
      invoiceDate: saleDate,
      saleDate,
      customerId,
      customerName: selectedCustomer?.partyName || selectedCustomer?.name,
      customerGstin: selectedCustomer?.gstin,
      transactionType,
      paymentMode,
      isTemporary,
      otherCharges: Number(otherCharges || 0),
      roundOff: Number(effectiveRoundOff || 0),
      paidAmount: Number(effectivePaidAmount || 0),
      remarks: remarks.trim() || null,
      items: items.map((it) => ({
        productId: it.productId,
        quantity: Number(it.quantity),
        unitPrice: Number(it.unitPrice),
        discountPercent: Number(it.discountPercent || 0),
        taxRate: effectiveTaxRate,
      })),
    };

    onSave(payload, editSale?.id);
  };

  const formatINR = (val) =>
    `₹${Number(val || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <div className="sale-modal-overlay">
      <div className="sale-modal sale-modal--create">
        <header className="sale-modal__header">
          <div className="sale-modal__header-left">
            <span className="sale-modal__icon">🧾</span>
            <div>
              <h2 className="sale-modal__title">
                {isEditing ? "Edit Sales Invoice" : "Create Sales Invoice"}
              </h2>
              <div className="sale-header-company-inline">
                <span className="sale-header-label">Company:</span>
                <CompanyHoverInfo company={company} label="Master Company (Issuer)" badge="🏢" />
              </div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            {/* Full Segmented Toggle Button (Standard Real <-> Proforma / Temp) */}
            <div className="sale-mode-segmented" role="group" aria-label="Invoice Mode">
              <button
                type="button"
                aria-pressed={!isTemporary}
                className={`sale-mode-seg-btn ${!isTemporary ? "is-active-real" : ""}`}
                onClick={() => setIsTemporary(false)}
                title="Official sales invoice with live stock deduction and ledger posting"
              >
                <span>📦</span>
                <span>Standard Real</span>
              </button>

              <button
                type="button"
                aria-pressed={isTemporary}
                className={`sale-mode-seg-btn ${isTemporary ? "is-active-temp" : ""}`}
                onClick={() => setIsTemporary(true)}
                title="Temporary / Proforma invoice with zero stock reduction and off-record ledger"
              >
                <span>⏳</span>
                <span>Proforma / Temp</span>
                <span className="sale-mode-seg-pill">0 STOCK</span>
              </button>
            </div>

            <button type="button" className="sale-modal__close" onClick={onClose} aria-label="Close">
              ✕
            </button>
          </div>
        </header>

        {error && <ErrorMessage message={error?.data?.message || error?.error || "Failed to save sales invoice"} />}

        <form onSubmit={handleSubmit} className="sale-modal__form">
          {/* Top Single Compact Card: Customer Name + Invoice Details */}
          <div className="sale-card">
            <div className="sale-card__header">
              <h3>Invoice Details</h3>
              <div className="sale-type-segmented" role="group" aria-label="Tax Channel">
                <button
                  type="button"
                  aria-pressed={isGstInvoice}
                  className={`sale-type-seg-btn ${isGstInvoice ? "is-active-gst" : ""}`}
                  onClick={() => setTransactionType("GST")}
                  title="Standard GST Tax Invoice (CGST+SGST or IGST)"
                >
                  <span>🇮🇳</span>
                  <span>GST Tax Invoice</span>
                </button>
                <button
                  type="button"
                  aria-pressed={!isGstInvoice}
                  className={`sale-type-seg-btn ${!isGstInvoice ? "is-active-nongst" : ""}`}
                  onClick={() => setTransactionType("NON_GST")}
                  title="Non-GST Commercial Bill of Supply (0% Tax, stock still deducted on Standard Real)"
                >
                  <span>📄</span>
                  <span>Non-GST Bill (0% Tax)</span>
                </button>
              </div>
            </div>

            <div className="sale-top-single-grid">
              <div className="sale-form-group">
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
                  <label htmlFor="customerSelect" style={{ margin: 0 }}>
                    Customer Name <strong style={{ color: "#dc2626" }}>*</strong>
                  </label>
                  <button
                    type="button"
                    className="btn-add-customer-compact"
                    onClick={() => setIsCustomerModalOpen(true)}
                    title="Register a new customer party ledger"
                  >
                    + Add Customer
                  </button>
                </div>
                <SaleCustomerAutocomplete
                  inputId="customerSelect"
                  customers={customers}
                  value={customerId}
                  onChange={(id) => setCustomerId(id)}
                  placeholder="Type to search customer name..."
                />
              </div>

              <div className="sale-form-group">
                <label>Invoice Number *</label>
                <input
                  type="text"
                  className="sale-input"
                  value={saleNumber}
                  onChange={(e) => setSaleNumber(e.target.value)}
                  required
                />
              </div>

              <div className="sale-form-group">
                <label>Invoice Date *</label>
                <input
                  type="date"
                  className="sale-input"
                  value={saleDate}
                  onChange={(e) => setSaleDate(e.target.value)}
                  required
                />
              </div>

              {isGstInvoice ? (
                <>
                  <div className="sale-form-group">
                    <label>GST Rate *</label>
                    <select
                      className="sale-select"
                      value={gstRate}
                      onChange={(e) => setGstRate(Number(e.target.value))}
                    >
                      {GST_RATES.map((r) => (
                        <option key={r} value={r}>
                          {r}% GST Rate
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sale-form-group">
                    <label>Tax Jurisdiction</label>
                    <div className="sale-badge-display">
                      {isInterState ? (
                        <span className="badge-pill badge-pill--purple" title="Inter-State IGST applies">
                          🌐 Inter-State IGST ({gstRate}%)
                        </span>
                      ) : (
                        <span className="badge-pill badge-pill--blue" title="Intra-State CGST + SGST applies">
                          🏢 CGST ({gstRate / 2}%) + SGST ({gstRate / 2}%)
                        </span>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <div className="sale-form-group" style={{ gridColumn: "span 2" }}>
                  <label>Tax Treatment</label>
                  <div className="sale-badge-display">
                    <span className="badge-pill badge-pill--teal">
                      🚫 Non-GST Bill (0% Tax)
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Section 3: Items Table */}
          <div className="sale-card">
            <div className="sale-card__header">
              <h3>
                Sold Products ({items.length})
                {isTemporary ? (
                  <span className="sale-card__stock-note" style={{ color: "#0284c7" }}>
                    ⏳ Proforma Mode: Zero stock deduction (Mock estimate)
                  </span>
                ) : (
                  <span className="sale-card__stock-note">
                    📦 Stock will be automatically deducted from inventory
                  </span>
                )}
                {!isTemporary && lowStockLineCount > 0 && (
                  <span
                    className="sale-card__stock-note"
                    style={{ color: "#b45309", background: "#fef3c7", padding: "2px 8px", borderRadius: "999px" }}
                    title="Requested quantity exceeds current warehouse stock on some item(s); stock will deduct below zero."
                  >
                    ⚠ {lowStockLineCount} item{lowStockLineCount > 1 ? "s" : ""} exceed available stock
                  </span>
                )}
              </h3>
              <Button type="button" variant="outline" size="sm" onClick={handleAddItem}>
                + Add Product
              </Button>
            </div>

            <div className="sale-table-container">
              <table className="sale-items-table">
                <thead>
                  <tr>
                    <th style={{ width: "38px", textAlign: "center" }}>#</th>
                    <th style={{ minWidth: "300px" }}>Product</th>
                    <th style={{ width: "95px", textAlign: "center" }}>Qty (PCS)</th>
                    <th style={{ width: "120px", textAlign: "right" }}>Unit Price (₹)</th>
                    <th style={{ width: "108px", textAlign: "center" }}>Discount (%)</th>
                    <th style={{ width: "120px", textAlign: "right" }}>
                      {isGstInvoice ? "Taxable (₹)" : "Net Amount (₹)"}
                    </th>
                    <th style={{ width: "130px", textAlign: "right" }}>Total (₹)</th>
                    <th style={{ width: "36px" }}></th>
                  </tr>
                </thead>
                <tbody>
                  {calculatedItems.map((item, index) => {
                    return (
                      <tr key={index}>
                        <td style={{ textAlign: "center", color: "#64748b" }}>{index + 1}</td>

                        <td>
                          <SaleProductAutocomplete
                            products={products}
                            value={item.productId}
                            onChange={(prodId) => handleItemChange(index, "productId", prodId)}
                            placeholder="Type to search product code, name, category..."
                          />
                        </td>

                        <td>
                          <input
                            type="number"
                            min="0.01"
                            step="any"
                            className="sale-input"
                            style={{ textAlign: "center" }}
                            value={item.quantity}
                            onChange={(e) => handleItemChange(index, "quantity", e.target.value)}
                            required
                          />
                        </td>

                        <td>
                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            className="sale-input"
                            style={{ textAlign: "right" }}
                            value={item.unitPrice}
                            onChange={(e) => handleItemChange(index, "unitPrice", e.target.value)}
                            required
                          />
                        </td>

                        <td>
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="0.1"
                            className="sale-input"
                            style={{ textAlign: "center" }}
                            value={item.discountPercent}
                            onChange={(e) =>
                              handleItemChange(index, "discountPercent", e.target.value)
                            }
                          />
                        </td>

                        <td className="cell-num">{formatINR(item.taxableAmount)}</td>

                        <td className="cell-num font-bold">{formatINR(item.lineTotal)}</td>

                        <td style={{ textAlign: "center" }}>
                          {items.length > 1 && (
                            <button
                              type="button"
                              className="btn-remove-line"
                              title="Remove item"
                              onClick={() => handleRemoveItem(index)}
                            >
                              ✕
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 4: Settlement & Financial Summary Side-by-Side */}
          <div className="sale-bottom-pair">
            {/* Left: Payment & Additional Charges */}
            <div className="sale-card sale-summary-card">
              <div className="sale-card__header">
                <h3>Payment &amp; Charges</h3>
              </div>

              <div className="summary-row">
                <span>Payment Mode:</span>
                <select
                  className="sale-summary-select"
                  value={paymentMode}
                  onChange={(e) => {
                    const nextMode = e.target.value;
                    setPaymentMode(nextMode);
                    if (nextMode === "CREDIT") {
                      setPaidAmount(0);
                    }
                  }}
                >
                  <option value="CASH">💵 Cash</option>
                  <option value="BANK">🏦 Bank Transfer (NEFT/IMPS)</option>
                  <option value="UPI">📲 UPI</option>
                  <option value="CREDIT">📋 30-Day Credit</option>
                </select>
              </div>

              {paymentMode !== "CREDIT" ? (
                <div className="summary-row">
                  <span>Paid Now (₹):</span>
                  <input
                    type="number"
                    step="0.01"
                    className="sale-summary-input"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    placeholder="0.00"
                  />
                </div>
              ) : (
                <div className="summary-row" style={{ fontSize: "0.75rem", color: "#6b7280" }}>
                  <span>Paid Now (₹):</span>
                  <span style={{ fontStyle: "italic" }}>Full balance on credit (30 days)</span>
                </div>
              )}

              <div className="summary-row">
                <span>Freight / Delivery Charges (₹):</span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="sale-summary-input"
                  value={otherCharges}
                  onChange={(e) => setOtherCharges(e.target.value)}
                  placeholder="0.00"
                />
              </div>

              <div className="summary-divider" style={{ marginTop: "auto" }} />

              <div className="summary-row due-row">
                <span>Balance Due:</span>
                <strong className={balanceAmount > 0 ? "text-danger" : "text-success"}>
                  {formatINR(balanceAmount)}
                </strong>
              </div>
            </div>

            {/* Right: Tax & Grand Total Summary */}
            <div className="sale-card sale-summary-card">
              <div className="sale-card__header">
                <h3>Financial Summary</h3>
              </div>

              <div className="summary-row">
                <span>Gross Total:</span>
                <span>{formatINR(subtotal)}</span>
              </div>

              {totalDiscount > 0 && (
                <div className="summary-row text-success">
                  <span>Product Discounts:</span>
                  <span>- {formatINR(totalDiscount)}</span>
                </div>
              )}

              <div className="summary-row font-medium">
                <span>{isGstInvoice ? "Taxable Supply Value:" : "Goods Net Subtotal:"}</span>
                <span>{formatINR(totalTaxable)}</span>
              </div>

              {transactionType === "GST" && (
                <>
                  {isInterState ? (
                    <div className="summary-row text-purple font-medium">
                      <span>IGST ({gstRate}%):</span>
                      <span>{formatINR(totalIgst)}</span>
                    </div>
                  ) : (
                    <>
                      <div className="summary-row text-primary">
                        <span>CGST ({gstRate / 2}%):</span>
                        <span>{formatINR(totalCgst)}</span>
                      </div>
                      <div className="summary-row text-primary">
                        <span>SGST ({gstRate / 2}%):</span>
                        <span>{formatINR(totalSgst)}</span>
                      </div>
                    </>
                  )}
                </>
              )}

              {Number(otherCharges) > 0 && (
                <div className="summary-row">
                  <span>Freight &amp; Charges:</span>
                  <span>{formatINR(otherCharges)}</span>
                </div>
              )}

              {Number(effectiveRoundOff) !== 0 && (
                <div className="summary-row">
                  <span>Round Off:</span>
                  <span>{formatINR(effectiveRoundOff)}</span>
                </div>
              )}

              <div className="summary-divider" style={{ marginTop: "auto" }} />

              <div className="summary-row grand-total-row">
                <span>Invoice Grand Total:</span>
                <span className="grand-total-amount">{formatINR(grandTotal)}</span>
              </div>
            </div>
          </div>

          <footer className="sale-modal__footer">
            <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isLoading}>
              {isEditing
                ? (isTemporary ? "Update Proforma / Temporary Invoice" : "Update Sales Invoice")
                : (isTemporary ? "Generate Proforma / Temporary Invoice" : (transactionType === "GST" ? "Generate GST Tax Invoice" : "Generate Non-GST Invoice"))}
            </Button>
          </footer>
        </form>

        {/* Modal to Register a New Customer Party */}
        {isCustomerModalOpen && (
          <PartyDialog
            open={isCustomerModalOpen}
            defaultType="CUSTOMER"
            onClose={() => setIsCustomerModalOpen(false)}
            onSuccess={(saved) => {
              setIsCustomerModalOpen(false);
              if (onRefreshData) {
                onRefreshData();
              }
              if (saved?.id) {
                setCustomerId(saved.id);
              }
            }}
          />
        )}
      </div>
    </div>
  );
}
