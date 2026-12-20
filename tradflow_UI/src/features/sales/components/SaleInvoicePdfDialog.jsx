import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useActiveCompany } from "../../../hooks/useActiveCompany";
import { amountInWords } from "../../../utils/numberToWords";
import { getStateByCode, getStateFromGstin } from "../../../constants/indianStates";
import "./SaleInvoicePdfDialog.css";

const ITEMS_PER_PAGE = 15;

export default function SaleInvoicePdfDialog({ sale, onClose }) {
  const { activeCompany } = useActiveCompany();
  const [copyType, setCopyType] = useState("Original Copy");
  const overlayRef = useRef(null);

  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (overlayRef.current) {
      overlayRef.current.scrollTop = 0;
    }
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose, sale?.id]);

  if (!sale) return null;

  const formatNum = (val) =>
    Number(val || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });

  const formatRate = (rate) => {
    const num = Number(rate || 0);
    const clean = Number.isInteger(num) ? num : Number(num.toFixed(2));
    return `${clean}%`;
  };

  const formatTallyDate = (val) => {
    if (!val) return "";
    const str = String(val).slice(0, 10);
    const parts = str.split("-");
    if (parts.length === 3 && parts[0].length === 4) {
      return `${parts[2]}-${parts[1]}-${parts[0]}`;
    }
    return str;
  };

  const toInrWords = (val) => {
    const raw = amountInWords(val);
    if (!raw) return "Zero INR Only";
    if (/Rupees/i.test(raw)) {
      return raw.replace(/\s*Rupees\b/i, " INR");
    }
    return raw;
  };

  const isGst = sale.transactionType === "GST";
  const items = Array.isArray(sale.items) ? sale.items : [];

  const invoiceNum = sale.invoiceNumber || sale.saleNumber || "";
  const invoiceDt = formatTallyDate(sale.invoiceDate || sale.saleDate);

  // Merge activeCompany and sale.company* fallbacks so seller fields are always dynamic and complete
  const companyMatchesSale =
    activeCompany && (!sale.companyId || activeCompany.id === sale.companyId);
  const baseCompany = companyMatchesSale ? activeCompany : {};

  const sellerLegalName =
    baseCompany.companyName || sale.companyName || "Active Company";
  const sellerGstin = baseCompany.gstin || sale.companyGstin || "";
  const sellerPan = baseCompany.pan || sale.companyPan || "";
  const sellerPhone = baseCompany.phone || sale.companyPhone || "";
  const sellerEmail = baseCompany.email || sale.companyEmail || "";
  const sellerUrn = baseCompany.urnNo || baseCompany.urn || sale.companyUrn || "";

  const sellerStateId = baseCompany.stateId ?? sale.companyStateId;
  const sellerStateObj =
    getStateByCode(sellerStateId) || getStateFromGstin(sellerGstin);
  const sellerStateName = sellerStateObj?.name
    ? sellerStateObj.name.toUpperCase()
    : "";

  const sellerAddr1 = baseCompany.addressLine1 || sale.companyAddressLine1 || "";
  const sellerAddr2 = baseCompany.addressLine2 || sale.companyAddressLine2 || "";
  const sellerCity = baseCompany.city || sale.companyCity || "";
  const sellerPin = baseCompany.pincode || sale.companyPincode || "";

  const sellerLine1 = [sellerAddr1, sellerAddr2].filter(Boolean).join(", ");
  const sellerLine2 = [
    sellerCity && !sellerLine1.toLowerCase().includes(sellerCity.toLowerCase())
      ? sellerCity
      : "",
    sellerStateObj?.name &&
    !sellerLine1.toLowerCase().includes(sellerStateObj.name.toLowerCase())
      ? sellerStateObj.name
      : "",
    sellerPin && !sellerLine1.includes(String(sellerPin)) ? sellerPin : "",
  ]
    .filter(Boolean)
    .join(", ");
  const sellerAddressText = [sellerLine1, sellerLine2].filter(Boolean).join("\n");

  // Bank Details
  const bankName = baseCompany.bankName || sale.companyBankName || "";
  const accountNumber =
    baseCompany.accountNumber || sale.companyAccountNumber || "";
  const ifscCode = baseCompany.ifscCode || sale.companyIfscCode || "";
  const branchAndIfsc = [sellerCity ? sellerCity.toUpperCase() : "", ifscCode]
    .filter(Boolean)
    .join(" & ");

  // Buyer Details (fully dynamic from Party + GSTIN fallback)
  const buyerName = sale.customerName || "Customer";
  const buyerGstin = sale.customerGstin || "";
  const buyerStateObj =
    getStateByCode(sale.customerStateId) || getStateFromGstin(buyerGstin);
  const buyerStateName = buyerStateObj?.name || "";
  const placeOfSupply =
    sale.placeOfSupply || buyerStateName || sellerStateObj?.name || "";

  const buyerBaseParts = [];
  if (sale.customerAddressLine1) {
    buyerBaseParts.push(sale.customerAddressLine1.trim());
  }
  if (sale.customerAddressLine2) {
    buyerBaseParts.push(sale.customerAddressLine2.trim());
  }
  if (buyerBaseParts.length === 0 && (sale.billingAddress || sale.customerAddress)) {
    buyerBaseParts.push((sale.billingAddress || sale.customerAddress).trim());
  }
  const buyerBaseJoined = buyerBaseParts.join(", ");
  const buyerTailParts = [];
  if (
    sale.customerCity &&
    !buyerBaseJoined.toLowerCase().includes(sale.customerCity.trim().toLowerCase())
  ) {
    buyerTailParts.push(sale.customerCity.trim());
  }
  const buyerStatePin = [
    buyerStateName &&
    !buyerBaseJoined.toLowerCase().includes(buyerStateName.toLowerCase())
      ? buyerStateName
      : "",
    sale.customerPincode &&
    !buyerBaseJoined.includes(String(sale.customerPincode).trim())
      ? String(sale.customerPincode).trim()
      : "",
  ]
    .filter(Boolean)
    .join("-");
  if (buyerStatePin) buyerTailParts.push(buyerStatePin);

  const buyerFullAddress =
    [buyerBaseJoined, ...buyerTailParts].filter(Boolean).join(", ") || "—";

  const buyerContactPerson = sale.customerContactPerson || "";
  const buyerContactPhone = sale.customerPhone || "";

  // Same state => Central Tax (CGST) + State Tax (SGST); different state => Integrated Tax (IGST)
  const isInterstate =
    isGst &&
    (sellerStateObj?.code && buyerStateObj?.code
      ? Number(sellerStateObj.code) !== Number(buyerStateObj.code)
      : Number(sale.igstAmount || 0) > 0);

  // Totals across ALL items
  const totalQuantity = items.reduce(
    (sum, item) => sum + Number(item.quantity || 0),
    0
  );

  // Compute HSN/SAC Summary grouped strictly into a single row per HSN/SAC code
  const hsnGroupsMap = new Map();
  items.forEach((item) => {
    const hsnKey = (item.hsnCode || "—").trim() || "—";
    const taxable = Number(
      item.taxableAmount ??
        Number(item.quantity || 0) * Number(item.unitPrice || 0) -
          Number(item.discountAmount || 0)
    );
    const rate = isGst ? Number(item.taxRate || 0) : 0;
    const savedLineTax =
      Number(item.igstAmount || 0) +
      Number(item.cgstAmount || 0) +
      Number(item.sgstAmount || 0);
    const lineTaxTotal = isGst
      ? savedLineTax > 0
        ? savedLineTax
        : (taxable * rate) / 100
      : 0;
    const itemIgst = isGst && isInterstate ? lineTaxTotal : 0;
    const itemCgst =
      isGst && !isInterstate ? Number((lineTaxTotal / 2).toFixed(2)) : 0;
    const itemSgst =
      isGst && !isInterstate ? Number((lineTaxTotal - itemCgst).toFixed(2)) : 0;

    if (!hsnGroupsMap.has(hsnKey)) {
      hsnGroupsMap.set(hsnKey, {
        hsnCode: hsnKey,
        taxableValue: 0,
        cgstAmount: 0,
        sgstAmount: 0,
        igstAmount: 0,
        totalTax: 0,
        rates: new Set(),
      });
    }
    const group = hsnGroupsMap.get(hsnKey);
    group.taxableValue += taxable;
    group.cgstAmount += itemCgst;
    group.sgstAmount += itemSgst;
    group.igstAmount += itemIgst;
    group.totalTax += isInterstate ? itemIgst : itemCgst + itemSgst;
    group.rates.add(rate);
  });

  const hsnSummaryRows = Array.from(hsnGroupsMap.values()).map((grp) => {
    let cgstRatePct = 0;
    let sgstRatePct = 0;
    let igstRatePct = 0;
    if (grp.rates.size === 1) {
      const singleRate = Array.from(grp.rates)[0];
      cgstRatePct = singleRate / 2;
      sgstRatePct = singleRate / 2;
      igstRatePct = singleRate;
    } else if (grp.taxableValue > 0) {
      cgstRatePct = (grp.cgstAmount / grp.taxableValue) * 100;
      sgstRatePct = (grp.sgstAmount / grp.taxableValue) * 100;
      igstRatePct = (grp.igstAmount / grp.taxableValue) * 100;
    }
    return {
      ...grp,
      cgstRatePct,
      sgstRatePct,
      igstRatePct,
    };
  });

  const hsnTotals = hsnSummaryRows.reduce(
    (acc, r) => ({
      taxableValue: acc.taxableValue + r.taxableValue,
      cgstAmount: acc.cgstAmount + r.cgstAmount,
      sgstAmount: acc.sgstAmount + r.sgstAmount,
      igstAmount: acc.igstAmount + r.igstAmount,
      totalTax: acc.totalTax + r.totalTax,
    }),
    {
      taxableValue: 0,
      cgstAmount: 0,
      sgstAmount: 0,
      igstAmount: 0,
      totalTax: 0,
    }
  );

  const savedTaxSum =
    Number(sale.cgstAmount || 0) +
    Number(sale.sgstAmount || 0) +
    Number(sale.igstAmount || 0);
  const displayCgst = isGst && !isInterstate
    ? Number(sale.cgstAmount || 0) > 0
      ? Number(sale.cgstAmount)
      : savedTaxSum > 0
      ? Number((savedTaxSum / 2).toFixed(2))
      : hsnTotals.cgstAmount
    : 0;
  const displaySgst = isGst && !isInterstate
    ? Number(sale.sgstAmount || 0) > 0
      ? Number(sale.sgstAmount)
      : savedTaxSum > 0
      ? Number((savedTaxSum - displayCgst).toFixed(2))
      : hsnTotals.sgstAmount
    : 0;
  const displayIgst = isGst && isInterstate
    ? Number(sale.igstAmount || 0) > 0
      ? Number(sale.igstAmount)
      : savedTaxSum > 0
      ? savedTaxSum
      : hsnTotals.igstAmount
    : 0;
  const totalTaxAmount = isGst
    ? isInterstate
      ? displayIgst
      : displayCgst + displaySgst
    : 0;
  const savedRoundOff = Number(sale.roundOff || 0);
  const savedGrandTotal = Number(sale.grandTotal || 0);
  const preRoundTotal = Number((savedGrandTotal - savedRoundOff).toFixed(2));
  const roundedTarget = Math.round(preRoundTotal);
  const autoRoundDiff = Number((roundedTarget - preRoundTotal).toFixed(2));

  const displayRoundOff =
    savedRoundOff !== 0 &&
    Math.abs(savedGrandTotal - Math.round(savedGrandTotal)) < 0.001
      ? savedRoundOff
      : autoRoundDiff;

  const displayGrandTotal = Number((preRoundTotal + displayRoundOff).toFixed(2));

  const displayOtherCharges = Number(sale.otherCharges || 0);

  // Paginate strictly 15 products per page; 16+ overflows cleanly to page 2+
  const totalPages = Math.max(1, Math.ceil(items.length / ITEMS_PER_PAGE));
  const pages = Array.from({ length: totalPages }, (_, pageIndex) => ({
    pageIndex,
    startIndex: pageIndex * ITEMS_PER_PAGE,
    pageItems: items.slice(
      pageIndex * ITEMS_PER_PAGE,
      (pageIndex + 1) * ITEMS_PER_PAGE
    ),
  }));

  const documentTitle = sale.isTemporary
    ? "PROFORMA INVOICE"
    : isGst
    ? "TAX INVOICE"
    : "BILL OF SUPPLY";

  const handlePrint = () => {
    window.print();
  };

  const renderHeaderBox = (pageIndex) => (
    <table className="tally-header-table">
      <colgroup>
        <col style={{ width: "50%" }} />
        <col style={{ width: "50%" }} />
      </colgroup>
      <tbody>
        <tr>
          {/* Left Half: Seller + Buyer */}
          <td className="tally-header-left-cell">
            <div className="tally-seller-box">
              <div className="tally-seller-name">{sellerLegalName}</div>
              {sellerAddressText && (
                <div className="tally-seller-addr">{sellerAddressText}</div>
              )}
              <div className="tally-kv-line">M : {sellerPhone || "—"}</div>
              <div className="tally-kv-line">URN NO : {sellerUrn}</div>
              <div className="tally-kv-line">GSTIN/UIN : {sellerGstin || "—"}</div>
              <div className="tally-kv-line">
                State Name : {sellerStateName || "—"}
              </div>
              <div className="tally-kv-line">Email : {sellerEmail}</div>
            </div>

            <div className="tally-buyer-box">
              <div className="tally-buyer-heading">Buyer&apos;s</div>
              <div className="tally-buyer-name">{buyerName}</div>
              <div className="tally-buyer-addr">{buyerFullAddress}</div>
              <div className="tally-kv-line">
                GSTIN/UIN : {buyerGstin || "Unregistered"}
              </div>
              <div className="tally-kv-line">
                State Name : {buyerStateName || "—"}
              </div>
              <div className="tally-kv-line">
                Place of Supply : {placeOfSupply || "—"}
              </div>
              <div className="tally-kv-line">
                Contact Person : {buyerContactPerson}
              </div>
              <div className="tally-kv-line">Contact : {buyerContactPhone}</div>
            </div>
          </td>

          {/* Right Half: 2-Column Metadata Grid */}
          <td className="tally-header-right-cell">
            <table className="tally-meta-table">
              <colgroup>
                <col style={{ width: "50%" }} />
                <col style={{ width: "50%" }} />
              </colgroup>
              <tbody>
                <tr className="tally-meta-tall">
                  <td>
                    <div className="tally-meta-label">Invoice No.</div>
                    <div className="tally-meta-val">{invoiceNum}</div>
                  </td>
                  <td>
                    <div className="tally-meta-label">Dated</div>
                    <div className="tally-meta-val">{invoiceDt}</div>
                  </td>
                </tr>
                <tr className="tally-meta-tall">
                  <td>
                    <div className="tally-meta-label">Delivery Note</div>
                    <div className="tally-meta-val">{sale.deliveryNote || ""}</div>
                  </td>
                  <td>
                    <div className="tally-meta-label">Mode/Term Of Payment</div>
                    <div className="tally-meta-val"></div>
                  </td>
                </tr>
                <tr className="tally-meta-tall">
                  <td>
                    <div className="tally-meta-label">Supplier-Ref</div>
                    <div className="tally-meta-val">{sale.supplierRef || ""}</div>
                  </td>
                  <td>
                    <div className="tally-meta-label">Other Reference(s)</div>
                    <div className="tally-meta-val">
                      {totalPages > 1
                        ? `Page ${pageIndex + 1} of ${totalPages}`
                        : sale.otherReference || ""}
                    </div>
                  </td>
                </tr>
                <tr className="tally-meta-compact">
                  <td>
                    <div className="tally-meta-label">Buyer&apos;s Order No.</div>
                  </td>
                  <td>
                    <div className="tally-meta-label">Dated</div>
                  </td>
                </tr>
                <tr className="tally-meta-compact">
                  <td>
                    <div className="tally-meta-label">Despatch Document No</div>
                  </td>
                  <td>
                    <div className="tally-meta-label">Delivery Note Date.</div>
                  </td>
                </tr>
                <tr className="tally-meta-compact">
                  <td>
                    <div className="tally-meta-label">Despatched through</div>
                  </td>
                  <td>
                    <div className="tally-meta-label">
                      Destination{sale.customerCity ? `: ${sale.customerCity}` : ""}
                    </div>
                  </td>
                </tr>
                <tr className="tally-meta-compact">
                  <td>
                    <div className="tally-meta-label">Bill of Lading/LR-RR No.</div>
                  </td>
                  <td>
                    <div className="tally-meta-label">Motor Vehicle No.</div>
                  </td>
                </tr>
                <tr className="tally-meta-open">
                  <td colSpan={2}>
                    <div className="tally-meta-label">Term of Delivery.</div>
                    {sale.remarks && (
                      <div className="tally-meta-val">{sale.remarks}</div>
                    )}
                  </td>
                </tr>
              </tbody>
            </table>
          </td>
        </tr>
      </tbody>
    </table>
  );

  const modalContent = (
    <div ref={overlayRef} className="invoice-pdf-overlay">
      <div className="invoice-pdf-workspace">
        {/* Left Sticky Control Sidebar */}
        <aside className="invoice-pdf-toolbar">
          <div className="invoice-sidebar-header">
            <div className="invoice-sidebar-header-top">
              <div className="invoice-sidebar-title">
                <span>📄</span>
                <span>Invoice Preview</span>
              </div>
              <button
                type="button"
                className="invoice-round-close-btn"
                onClick={onClose}
                title="Close Preview"
                aria-label="Close Preview"
              >
                ✕
              </button>
            </div>
            <div className="invoice-sidebar-meta">
              <span>#{invoiceNum}</span>
              <span>
                {totalPages} {totalPages === 1 ? "Page" : "Pages"}
              </span>
            </div>
          </div>

          <div className="invoice-sidebar-section">
            <div className="invoice-sidebar-label">Copy Type</div>
            <div className="invoice-copy-stack">
              {[
                { id: "Original Copy", label: "Original Copy" },
                { id: "Duplicate Copy", label: "Duplicate Copy" },
                { id: "Triplicate Copy", label: "Triplicate Copy" },
              ].map((copy) => (
                <button
                  key={copy.id}
                  type="button"
                  className="invoice-copy-btn"
                  style={{
                    background: copyType === copy.id ? "#0284c7" : "transparent",
                    color: copyType === copy.id ? "#ffffff" : "#cbd5e1",
                  }}
                  onClick={() => setCopyType(copy.id)}
                >
                  {copy.label}
                </button>
              ))}
            </div>
          </div>

          <div className="invoice-sidebar-actions">
            <button
              type="button"
              className="invoice-action-btn"
              onClick={handlePrint}
              style={{
                background: "#0284c7",
                color: "#ffffff",
                border: "1px solid #0369a1",
              }}
              title="Print or Save as PDF (Ctrl + P)"
            >
              <span>🖨️</span>
              <span>Print / Save as PDF</span>
            </button>
          </div>
        </aside>

        {/* Rendered A4 Pages (15 Products Per Page) */}
        <div
          id="sale-invoice-printable-area"
          className="invoice-pdf-pages-wrap"
        >
        {pages.map(({ pageIndex, startIndex, pageItems }) => {
          const isLastPage = pageIndex === totalPages - 1;
          const pageQtySubtotal = pageItems.reduce(
            (sum, it) => sum + Number(it.quantity || 0),
            0
          );
          const pageTaxableSubtotal = pageItems.reduce(
            (sum, it) =>
              sum +
              Number(
                it.taxableAmount ??
                  Number(it.quantity || 0) * Number(it.unitPrice || 0) -
                    Number(it.discountAmount || 0)
              ),
            0
          );

          return (
            <div
              key={pageIndex}
              className={`invoice-pdf-page${!isLastPage ? " has-next-page" : ""}`}
            >
              {/* Top Document Title & Copy Label */}
              <div className="tally-top-title-row">
                <h1 className="tally-top-title">{documentTitle}</h1>
                <span className="tally-copy-label">{copyType}</span>
              </div>

              {/* Outer Border Frame */}
              <div className="tally-outer-frame">
                {renderHeaderBox(pageIndex)}

                {/* 7-Column Items Table */}
                <div className="tally-items-wrap">
                  <table className="tally-items-table">
                    <colgroup>
                      <col style={{ width: "4%" }} />
                      <col style={{ width: "46%" }} />
                      <col style={{ width: "12%" }} />
                      <col style={{ width: "10%" }} />
                      <col style={{ width: "10%" }} />
                      <col style={{ width: "6%" }} />
                      <col style={{ width: "12%" }} />
                    </colgroup>
                    <thead>
                      <tr>
                        <th className="tally-col-sno">
                          S.
                          <br />
                          No
                        </th>
                        <th className="tally-col-desc">
                          Description of
                          <br />
                          Goods
                        </th>
                        <th className="tally-col-hsn">HSN/SAC</th>
                        <th className="tally-col-qty">Quantity</th>
                        <th className="tally-col-rate">Rate</th>
                        <th className="tally-col-per">Per</th>
                        <th className="tally-col-amt">Amount</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pageItems.map((item, idx) => {
                        const taxable = Number(
                          item.taxableAmount ??
                            Number(item.quantity || 0) *
                              Number(item.unitPrice || 0) -
                              Number(item.discountAmount || 0)
                        );
                        return (
                          <tr key={item.id || idx} className="tally-item-row">
                            <td className="tally-col-sno col-sno-cell">
                              {startIndex + idx + 1}
                            </td>
                            <td className="tally-col-desc">
                              {item.productName || "Product Item"}
                            </td>
                            <td className="tally-col-hsn col-hsn-cell">
                              {item.hsnCode || "—"}
                            </td>
                            <td className="tally-col-qty">
                              {formatNum(item.quantity)}
                            </td>
                            <td className="tally-col-rate">
                              {formatNum(item.unitPrice)}
                            </td>
                            <td className="tally-col-per col-per-cell">
                              {item.unitShortCode || "PCS"}
                            </td>
                            <td className="tally-col-amt">
                              {formatNum(taxable)}
                            </td>
                          </tr>
                        );
                      })}

                      {/* Small Gap Above Tax Lines (right below products) */}
                      {isLastPage && (
                        <tr className="tally-gap-row">
                          <td className="tally-col-sno">&nbsp;</td>
                          <td className="tally-col-desc">&nbsp;</td>
                          <td className="tally-col-hsn">&nbsp;</td>
                          <td className="tally-col-qty">&nbsp;</td>
                          <td className="tally-col-rate">&nbsp;</td>
                          <td className="tally-col-per">&nbsp;</td>
                          <td className="tally-col-amt">&nbsp;</td>
                        </tr>
                      )}

                      {/* Tax & Round Off directly below the Product Rows on the Last Page */}
                      {isLastPage && isGst && !isInterstate && (
                        <>
                          <tr className="tally-tax-row">
                            <td className="tally-col-sno" />
                            <td className="tally-col-desc tally-tax-name">
                              <div className="tally-tax-label-inner">CGST</div>
                            </td>
                            <td className="tally-col-hsn" />
                            <td className="tally-col-qty" />
                            <td className="tally-col-rate" />
                            <td className="tally-col-per" />
                            <td className="tally-col-amt">
                              {formatNum(displayCgst)}
                            </td>
                          </tr>
                          <tr className="tally-tax-row">
                            <td className="tally-col-sno" />
                            <td className="tally-col-desc tally-tax-name">
                              <div className="tally-tax-label-inner">SGST</div>
                            </td>
                            <td className="tally-col-hsn" />
                            <td className="tally-col-qty" />
                            <td className="tally-col-rate" />
                            <td className="tally-col-per" />
                            <td className="tally-col-amt">
                              {formatNum(displaySgst)}
                            </td>
                          </tr>
                        </>
                      )}

                      {isLastPage && isGst && isInterstate && (
                        <tr className="tally-tax-row">
                          <td className="tally-col-sno" />
                          <td className="tally-col-desc tally-tax-name">
                            <div className="tally-tax-label-inner">
                              Integrated Tax
                            </div>
                          </td>
                          <td className="tally-col-hsn" />
                          <td className="tally-col-qty" />
                          <td className="tally-col-rate" />
                          <td className="tally-col-per" />
                          <td className="tally-col-amt">
                            {formatNum(displayIgst)}
                          </td>
                        </tr>
                      )}

                      {isLastPage && displayOtherCharges !== 0 && (
                        <tr className="tally-tax-row">
                          <td className="tally-col-sno" />
                          <td className="tally-col-desc tally-tax-name">
                            <div className="tally-tax-label-inner">
                              OTHER CHARGES
                            </div>
                          </td>
                          <td className="tally-col-hsn" />
                          <td className="tally-col-qty" />
                          <td className="tally-col-rate" />
                          <td className="tally-col-per" />
                          <td className="tally-col-amt">
                            {formatNum(displayOtherCharges)}
                          </td>
                        </tr>
                      )}

                      {isLastPage && (
                        <tr className="tally-tax-row">
                          <td className="tally-col-sno" />
                          <td className="tally-col-desc tally-tax-name">
                            <div className="tally-tax-label-inner">
                              ROUND OFF
                            </div>
                          </td>
                          <td className="tally-col-hsn" />
                          <td className="tally-col-qty" />
                          <td className="tally-col-rate" />
                          <td className="tally-col-per" />
                          <td className="tally-col-amt">
                            {formatNum(displayRoundOff)}
                          </td>
                        </tr>
                      )}

                      {/* Expanding Vertical Column Filler below GST / ROUND OFF down to Total */}
                      <tr className="tally-spacer-row">
                        <td className="tally-col-sno">&nbsp;</td>
                        <td className="tally-col-desc">&nbsp;</td>
                        <td className="tally-col-hsn">&nbsp;</td>
                        <td className="tally-col-qty">&nbsp;</td>
                        <td className="tally-col-rate">&nbsp;</td>
                        <td className="tally-col-per">&nbsp;</td>
                        <td className="tally-col-amt">&nbsp;</td>
                      </tr>

                      {/* Continuation or Final Total Row */}
                      {isLastPage ? (
                        <tr className="tally-total-row">
                          <td className="tally-col-sno" />
                          <td
                            className="tally-col-desc"
                            style={{ textAlign: "right" }}
                          >
                            Total
                          </td>
                          <td className="tally-col-hsn" />
                          <td className="tally-col-qty">
                            {formatNum(totalQuantity)}
                          </td>
                          <td className="tally-col-rate" />
                          <td className="tally-col-per" />
                          <td className="tally-col-amt">
                            {formatNum(displayGrandTotal)}
                          </td>
                        </tr>
                      ) : (
                        <tr className="tally-total-row">
                          <td className="tally-col-sno" />
                          <td
                            className="tally-col-desc"
                            style={{ textAlign: "right", fontStyle: "italic" }}
                          >
                            Continued on Page {pageIndex + 2} (Page Subtotal)
                          </td>
                          <td className="tally-col-hsn" />
                          <td className="tally-col-qty">
                            {formatNum(pageQtySubtotal)}
                          </td>
                          <td className="tally-col-rate" />
                          <td className="tally-col-per" />
                          <td className="tally-col-amt">
                            {formatNum(pageTaxableSubtotal)}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Final Page Summary Blocks (Words, Grouped HSN Table, Bank Details, Signatory) */}
                {isLastPage && (
                  <>
                    <div
                      className="tally-words-block"
                      style={!isGst ? { borderBottom: "1px solid #000000", paddingBottom: "5px" } : undefined}
                    >
                      <div className="tally-words-label">
                        Amount Chargeable (in word)
                      </div>
                      <div className="tally-words-value">
                        {toInrWords(displayGrandTotal)}
                      </div>
                    </div>

                    {/* Grouped HSN/SAC Tax Summary Table & Tax Words apply only to GST Tax Invoices */}
                    {isGst && (
                      <>
                        <table className="tally-hsn-table">
                      <thead>
                        {isInterstate ? (
                          <>
                            <tr>
                              <th rowSpan={2} style={{ width: "26%" }}>
                                HSN/SAC
                              </th>
                              <th rowSpan={2} style={{ width: "16%" }}>
                                Taxable
                                <br />
                                Value
                              </th>
                              <th colSpan={2} style={{ width: "36%" }}>
                                Integrated Tax
                              </th>
                              <th rowSpan={2} className="hsn-last-col" style={{ width: "22%" }}>
                                Total
                                <br />
                                Tax Amount
                              </th>
                            </tr>
                            <tr>
                              <th style={{ width: "14%" }}>Rate</th>
                              <th style={{ width: "22%" }}>Amount</th>
                            </tr>
                          </>
                        ) : (
                          <>
                            <tr>
                              <th rowSpan={2} style={{ width: "31%" }}>
                                HSN/SAC
                              </th>
                              <th rowSpan={2} style={{ width: "11%" }}>
                                Taxable
                                <br />
                                Value
                              </th>
                              <th colSpan={2} style={{ width: "21%" }}>
                                Central Tax
                              </th>
                              <th colSpan={2} style={{ width: "21%" }}>
                                State Tax
                              </th>
                              <th rowSpan={2} className="hsn-last-col" style={{ width: "16%" }}>
                                Total
                                <br />
                                Tax Amount
                              </th>
                            </tr>
                            <tr>
                              <th style={{ width: "7.5%" }}>Rate</th>
                              <th style={{ width: "13.5%" }}>Amount</th>
                              <th style={{ width: "7.5%" }}>Rate</th>
                              <th style={{ width: "13.5%" }}>Amount</th>
                            </tr>
                          </>
                        )}
                      </thead>
                      <tbody>
                        {hsnSummaryRows.map((row) => (
                          <tr key={row.hsnCode}>
                            <td>{row.hsnCode}</td>
                            <td className="num">{formatNum(row.taxableValue)}</td>
                            {isInterstate ? (
                              <>
                                <td className="center">
                                  {formatRate(row.igstRatePct)}
                                </td>
                                <td className="num">
                                  {formatNum(row.igstAmount)}
                                </td>
                              </>
                            ) : (
                              <>
                                <td className="center">
                                  {formatRate(row.cgstRatePct)}
                                </td>
                                <td className="num">
                                  {formatNum(row.cgstAmount)}
                                </td>
                                <td className="center">
                                  {formatRate(row.sgstRatePct)}
                                </td>
                                <td className="num">
                                  {formatNum(row.sgstAmount)}
                                </td>
                              </>
                            )}
                            <td className="num">{formatNum(row.totalTax)}</td>
                          </tr>
                        ))}

                        {/* HSN Summary Bottom Total Row */}
                        <tr>
                          <td>Total</td>
                          <td className="num">
                            {formatNum(hsnTotals.taxableValue)}
                          </td>
                          {isInterstate ? (
                            <>
                              <td />
                              <td className="num">
                                {formatNum(hsnTotals.igstAmount)}
                              </td>
                            </>
                          ) : (
                            <>
                              <td />
                              <td className="num">
                                {formatNum(hsnTotals.cgstAmount)}
                              </td>
                              <td />
                              <td className="num">
                                {formatNum(hsnTotals.sgstAmount)}
                              </td>
                            </>
                          )}
                          <td className="num">
                            {formatNum(hsnTotals.totalTax)}
                          </td>
                        </tr>
                      </tbody>
                    </table>

                    {/* Tax Amount in Words */}
                    <div className="tally-tax-words-row">
                      <span>Tax Amount (in word) </span>
                      <strong>{toInrWords(totalTaxAmount)}</strong>
                    </div>
                      </>
                    )}

                    {/* Bank Details */}
                    <div className="tally-bank-wrap">
                      <div className="tally-bank-box">
                        <div className="tally-bank-title">
                          Company Bank Details
                        </div>
                        <div className="tally-bank-grid">
                          <span className="lbl">Bank Name</span>
                          <span>:</span>
                          <span>{bankName || "—"}</span>
                          <span className="lbl">A/C No</span>
                          <span>:</span>
                          <span>{accountNumber || "—"}</span>
                          <span className="lbl">Branch &amp; IFC Code</span>
                          <span>:</span>
                          <span>{branchAndIfsc || "—"}</span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom PAN / Declaration / Authorised Signatory */}
                    <div className="tally-bottom-split">
                      <div className="tally-decl-box">
                        <div className="tally-pan-line">
                          Company&apos;s PAN : &nbsp;{sellerPan}
                        </div>
                        <div className="tally-decl-heading">Declaration</div>
                        <div className="tally-decl-text">
                          We declare that this invoice shows the actual price of
                          the goods described and that all particulars are true
                          and correct
                        </div>
                      </div>

                      <div className="tally-sign-box">
                        <div className="tally-sign-company">
                          for {sellerLegalName}
                        </div>
                        <div className="tally-sign-label">
                          Authorised Signatory
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}
        </div>
      </div>
    </div>
  );

  return createPortal(modalContent, document.body);
}
