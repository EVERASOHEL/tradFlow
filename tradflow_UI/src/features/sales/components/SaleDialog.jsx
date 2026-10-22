import { useState, useMemo, useEffect } from "react";
import Button from "../../../components/common/Button/Button";
import ErrorMessage from "../../../components/common/ErrorMessage/ErrorMessage";
import SaleProductAutocomplete from "./SaleProductAutocomplete";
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
        <span className="company-hover-info-badge">ℹ️ Details</span>
      </span>

      {/* Popover Card on Hover */}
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
    </div>
  );
}

export default function SaleDialog({
  onClose,
  onSave,
  isLoading,
  error,
  products = [],
  company,
}) {
  const [saleNumber, setSaleNumber] = useState(`INV-${Date.now().toString().slice(-6)}`);
  const [saleDate, setSaleDate] = useState(new Date().toISOString().slice(0, 10));

  // Automatic GST Detection:
  // If either GSTIN or PAN is entered -> GST Tax Invoice
  // If neither (both are blank) -> Non-GST Bill (Zero Tax)
  // Not selectable manually from the sales dialog.
  const isGstInvoice = useMemo(() => {
    const hasGst = Boolean(company?.gstin && company.gstin.trim().length > 0);
    const hasPan = Boolean(company?.pan && company.pan.trim().length > 0);
    return hasGst || hasPan;
  }, [company?.gstin, company?.pan]);

  const transactionType = isGstInvoice ? "GST" : "NON_GST";
  const [gstRate, setGstRate] = useState(18); // Invoice-level uniform GST rate

  // Customer is directly the company selected outside in the top header
  const customerId = company?.id || "";

  const selectedCustomer = useMemo(() => {
    return {
      id: company?.id,
      name: company?.companyName,
      partyName: company?.companyName,
      companyCode: company?.companyCode,
      gstin: company?.gstin,
      pan: company?.pan,
      city: company?.city,
      state: company?.state || company?.stateName,
      address: [company?.addressLine1, company?.addressLine2, company?.city, company?.pincode].filter(Boolean).join(", "),
      phone: company?.phone,
      email: company?.email,
    };
  }, [company]);

  const [remarks, setRemarks] = useState("");
  const [otherCharges, setOtherCharges] = useState(0);
  const [roundOff, setRoundOff] = useState(0);
  const [paidAmount, setPaidAmount] = useState(0);
  const [paymentMode, setPaymentMode] = useState("CREDIT"); // CASH | BANK | UPI | CREDIT


  const [items, setItems] = useState([
    {
      productId: products[0]?.id || "",
      quantity: 1,
      unitPrice: products[0]?.sellingPrice || products[0]?.purchasePrice || 0,
      discountPercent: 0,
    },
  ]);

  // Sync products if products load after mount
  useEffect(() => {
    if (products.length > 0 && items.length === 1 && !items[0].productId) {
      setItems([
        {
          productId: products[0].id,
          quantity: 1,
          unitPrice: products[0].sellingPrice || products[0].purchasePrice || 0,
          discountPercent: 0,
        },
      ]);
    }
  }, [products]);

  // Determine if Inter-State (IGST) or Intra-State (CGST+SGST)
  // Seller State: Gujarat (24)
  const isInterState = useMemo(() => {
    if (transactionType !== "GST") return false;
    const sellerStateCode = "24";
    const customerGstin = company?.gstin || "";
    if (customerGstin.length >= 2) {
      return customerGstin.substring(0, 2) !== sellerStateCode;
    }
    if (company?.state || company?.city) {
      const stateOrCity = (company.state || company.city || "").toLowerCase();
      return !stateOrCity.includes("gujarat") && !stateOrCity.includes("ahmedabad") && !stateOrCity.includes("surat") && !stateOrCity.includes("rajkot");
    }
    return false;
  }, [transactionType, company]);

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

  const rawGrandTotal = totalTaxable + totalTaxAmount + Number(otherCharges || 0) + Number(roundOff || 0);
  const grandTotal = Math.max(rawGrandTotal, 0);
  const balanceAmount = Math.max(grandTotal - Number(paidAmount || 0), 0);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!customerId) {
      alert("Please select an active customer");
      return;
    }
    if (items.some((it) => !it.productId || Number(it.quantity) <= 0)) {
      alert("Please ensure each line item has a valid product and quantity > 0");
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
      otherCharges: Number(otherCharges || 0),
      roundOff: Number(roundOff || 0),
      paidAmount: Number(paidAmount || 0),
      remarks: remarks.trim() || null,
      items: items.map((it) => ({
        productId: it.productId,
        quantity: Number(it.quantity),
        unitPrice: Number(it.unitPrice),
        discountPercent: Number(it.discountPercent || 0),
        taxRate: effectiveTaxRate,
      })),
    };

    onSave(payload);
  };

  const formatINR = (val) =>
    `₹${Number(val || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <div className="sale-modal-overlay" onClick={onClose}>
      <div className="sale-modal" onClick={(e) => e.stopPropagation()}>
        <header className="sale-modal__header">
          <div className="sale-modal__header-left">
            <span className="sale-modal__icon">🧾</span>
            <div>
              <h2 className="sale-modal__title">Create Sales Invoice</h2>
              <div className="sale-header-company-inline">
                <span className="sale-header-label">Company:</span>
                <CompanyHoverInfo company={company} label="Company Details" badge="🏢" />
              </div>
            </div>
          </div>
          <button type="button" className="sale-modal__close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </header>

        {error && <ErrorMessage message={error?.data?.message || "Failed to create sales invoice"} />}

        <form onSubmit={handleSubmit} className="sale-modal__form">
          {/* Section 1: Invoice Header Info */}
          <div className="sale-card">
            <div className="sale-card__header">
              <h3>Invoice Details</h3>
              <div className="sale-auto-badge">
                {isGstInvoice ? (
                  <span className="badge-pill badge-pill--blue" title="Auto-detected: GSTIN or PAN registered on company">
                    🇮🇳 GST Tax Invoice {company?.gstin ? `(${company.gstin})` : `(PAN: ${company?.pan})`}
                  </span>
                ) : (
                  <span className="badge-pill badge-pill--teal" title="Auto-detected: Neither GSTIN nor PAN entered on company">
                    📄 Non-GST Bill (Zero Tax)
                  </span>
                )}
              </div>
            </div>

            <div className="sale-grid-4">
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
                    <label>GST Rate (Applied to all items) *</label>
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
                          🏢 Intra-State CGST ({gstRate / 2}%) + SGST ({gstRate / 2}%)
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
                      🚫 Non-GST Bill (0% Tax · No GSTIN / PAN configured)
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Section 2: Items Table */}
          <div className="sale-card">
            <div className="sale-card__header">
              <h3>
                Sold Products ({items.length})
                <span className="sale-card__stock-note">
                  📦 Stock will be automatically deducted from inventory
                </span>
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
                    <th style={{ minWidth: "300px" }}>Product &amp; Available Stock</th>
                    <th style={{ width: "95px", textAlign: "center" }}>Qty (PCS)</th>
                    <th style={{ width: "120px", textAlign: "right" }}>Unit Price (₹)</th>
                    <th style={{ width: "95px", textAlign: "center" }}>Discount (%)</th>
                    <th style={{ width: "120px", textAlign: "right" }}>Taxable (₹)</th>
                    <th style={{ width: "130px", textAlign: "right" }}>Total (₹)</th>
                    <th style={{ width: "36px" }}></th>
                  </tr>
                </thead>
                <tbody>
                  {calculatedItems.map((item, index) => {
                    const prod = products.find((p) => p.id === item.productId);
                    const currentStock = Number(prod?.currentStock || 0);
                    const isLowStock = Number(item.quantity) > currentStock;

                    return (
                      <tr key={index}>
                        <td style={{ textAlign: "center", color: "#64748b", fontWeight: 700, verticalAlign: "middle" }}>
                          {index + 1}
                        </td>
                        <td>
                          <SaleProductAutocomplete
                            products={products}
                            value={item.productId}
                            onChange={(productId) => handleItemChange(index, "productId", productId)}
                            placeholder="Type to search product or SKU..."
                          />
                          {prod && (
                            <div className="sale-item-stock-info">
                              <span
                                className={`stock-indicator ${
                                  currentStock <= 0
                                    ? "stock-out"
                                    : isLowStock
                                    ? "stock-warning"
                                    : "stock-ok"
                                }`}
                              >
                                Current Stock: {currentStock} PCS
                              </span>
                              {isLowStock && (
                                <span className="stock-alert-pill">⚠️ Exceeds Available</span>
                              )}
                            </div>
                          )}
                        </td>

                        <td>
                          <input
                            type="number"
                            min="1"
                            step="1"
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
            <div className="sale-table-footer-actions">
              <Button type="button" variant="outline" size="sm" onClick={handleAddItem}>
                + Add Another Product Line (Row #{items.length + 1})
              </Button>
              <span className="sale-items-count-badge">Total Products: {items.length} Lines</span>
            </div>
          </div>

          {/* Section 3: Totals & Summary */}
          <div className="sale-bottom-layout">
            <div className="sale-remarks-panel">
              <label>Remarks / Payment Notes</label>
              <textarea
                className="sale-textarea"
                rows="4"
                placeholder="e.g., Payment terms 30 days, dispatch via transport, vehicle number..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </div>

            <div className="sale-summary-card">
              <div className="summary-row">
                <span>Subtotal (Gross Value):</span>
                <strong>{formatINR(subtotal)}</strong>
              </div>

              {totalDiscount > 0 && (
                <div className="summary-row text-success">
                  <span>Product Discounts:</span>
                  <span>- {formatINR(totalDiscount)}</span>
                </div>
              )}

              <div className="summary-row highlight">
                <span>Taxable Goods Value:</span>
                <strong>{formatINR(totalTaxable)}</strong>
              </div>

              {transactionType === "GST" && (
                <>
                  {!isInterState ? (
                    <>
                      <div className="summary-row">
                        <span>CGST ({gstRate / 2}%):</span>
                        <span>{formatINR(totalCgst)}</span>
                      </div>
                      <div className="summary-row">
                        <span>SGST ({gstRate / 2}%):</span>
                        <span>{formatINR(totalSgst)}</span>
                      </div>
                    </>
                  ) : (
                    <div className="summary-row">
                      <span>IGST ({gstRate}%):</span>
                      <span>{formatINR(totalIgst)}</span>
                    </div>
                  )}
                  <div className="summary-row">
                    <span>Total GST Amount ({gstRate}%):</span>
                    <strong>{formatINR(totalTaxAmount)}</strong>
                  </div>
                </>
              )}

              <div className="summary-row">
                <span>Freight / Extra Charges (₹):</span>
                <input
                  type="number"
                  step="0.01"
                  className="sale-summary-input"
                  value={otherCharges}
                  onChange={(e) => setOtherCharges(e.target.value)}
                />
              </div>

              <div className="summary-row">
                <span>Round Off (₹):</span>
                <input
                  type="number"
                  step="0.01"
                  className="sale-summary-input"
                  value={roundOff}
                  onChange={(e) => setRoundOff(e.target.value)}
                />
              </div>

              <div className="summary-divider" />

              <div className="summary-row grand-total-row">
                <span>Grand Total (INR):</span>
                <span className="grand-total-amount">{formatINR(grandTotal)}</span>
              </div>

              <div className="summary-row">
                <span>Payment Mode:</span>
                <select
                  className="sale-summary-select"
                  value={paymentMode}
                  onChange={(e) => setPaymentMode(e.target.value)}
                >
                  <option value="CASH">💵 Cash</option>
                  <option value="BANK">🏦 Bank Transfer (NEFT/IMPS)</option>
                  <option value="UPI">📲 UPI</option>
                  <option value="CREDIT">📋 30-Day Credit</option>
                </select>
              </div>

              {paymentMode !== "CREDIT" && (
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
              )}

              {paymentMode === "CREDIT" && (
                <div className="summary-row" style={{ fontSize: "0.75rem", color: "#6b7280" }}>
                  <span>Paid Now (₹):</span>
                  <span style={{ fontStyle: "italic" }}>Full balance on credit (due in 30 days)</span>
                </div>
              )}

              <div className="summary-divider" />

              <div className="summary-row due-row">
                <span>Balance Due:</span>
                <strong className={balanceAmount > 0 ? "text-danger" : "text-success"}>
                  {formatINR(balanceAmount)}
                </strong>
              </div>
            </div>
          </div>


          <footer className="sale-modal__footer">
            <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" isLoading={isLoading}>
              {transactionType === "GST" ? "Generate GST Tax Invoice" : "Generate Non-GST Invoice"}
            </Button>
          </footer>
        </form>
      </div>
    </div>
  );
}

