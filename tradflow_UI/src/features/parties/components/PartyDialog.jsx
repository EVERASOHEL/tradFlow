import React, { useState, useEffect } from "react";
import { useDispatch } from "react-redux";
import { useCreatePartyMutation, useUpdatePartyMutation } from "../../purchases/purchasesApi";
import { salesApi } from "../../sales/salesApi";
import { usePermissions } from "../../../hooks/usePermissions";
import { useActiveCompany } from "../../../hooks/useActiveCompany";
import StateAutocomplete from "../../../components/common/StateAutocomplete/StateAutocomplete";
import { getStateFromGstin } from "../../../constants/indianStates";
import "../pages/parties.css";

const INPUT_STYLE = {
  width: "100%",
  height: "33px",
  padding: "0 0.65rem",
  borderRadius: "6px",
  border: "1px solid #cbd5e1",
  fontSize: "0.78rem",
  color: "#0f172a",
  backgroundColor: "#ffffff",
  outline: "none",
  boxSizing: "border-box",
};

const LABEL_STYLE = {
  display: "block",
  fontSize: "0.72rem",
  fontWeight: 700,
  color: "#334155",
  marginBottom: "0.25rem",
};

export default function PartyDialog({
  open,
  party = null,
  defaultType = "SUPPLIER",
  defaultPreset = null,
  onClose,
  onSuccess,
}) {
  const { isAdmin, hasPermission } = usePermissions();
  const canManageParties = isAdmin || hasPermission("PARTY_MANAGE");
  const { activeCompany } = useActiveCompany();
  const dispatch = useDispatch();

  const [createParty, { isLoading: isCreating }] = useCreatePartyMutation();
  const [updateParty, { isLoading: isUpdating }] = useUpdatePartyMutation();

  const isEditing = Boolean(party?.id);
  const isSubmitting = isCreating || isUpdating;

  const [preset, setPreset] = useState("CN"); // "CN" | "IN"

  const [formData, setFormData] = useState({
    partyType: defaultType,
    companyCode: "",
    partyName: "",
    tradeName: "",
    country: defaultType === "CUSTOMER" ? "India" : "China",
    currencyCode: defaultType === "CUSTOMER" ? "INR" : "CNY",
    contactPerson: "",
    phone: defaultType === "CUSTOMER" ? "+91" : "+86",
    email: "",
    gstin: "",
    pan: "",
    city: "",
    stateId: "",
    pincode: "",
    addressLine1: "",
    addressLine2: "",
    address: "",
    financialYearStart: "",
    bankName: "",
    accountNumber: "",
    ifscCode: "",
    upiId: "",
    active: true,
  });

  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!open) return;
    if (party) {
      const pType = party.partyType || defaultType;
      const isChina = party.country === "China" || party.currencyCode === "CNY";
      setPreset(isChina ? "CN" : "IN");
      setFormData({
        partyType: pType,
        companyCode: party.companyCode || "",
        partyName: party.partyName || "",
        tradeName: party.tradeName || "",
        country: party.country || (pType === "CUSTOMER" ? "India" : isChina ? "China" : "India"),
        currencyCode: party.currencyCode || (pType === "CUSTOMER" ? "INR" : isChina ? "CNY" : "INR"),
        contactPerson: party.contactPerson || "",
        email: party.email || "",
        phone: party.phone || (pType === "CUSTOMER" ? "+91" : isChina ? "+86" : "+91"),
        gstin: party.gstin || "",
        pan: party.pan || "",
        city: party.city || "",
        stateId: party.stateId ? String(party.stateId) : "",
        pincode: party.pincode || "",
        addressLine1: party.addressLine1 || "",
        addressLine2: party.addressLine2 || "",
        address: party.address || "",
        financialYearStart: party.financialYearStart || "",
        bankName: party.bankName || "",
        accountNumber: party.accountNumber || "",
        ifscCode: party.ifscCode || "",
        upiId: party.upiId || "",
        active: party.active !== false,
      });
    } else {
      const isCust = defaultType === "CUSTOMER";
      const initPreset = isCust ? "IN" : (defaultPreset || "CN");
      const isChinaInit = !isCust && initPreset === "CN";
      setPreset(initPreset);
      setFormData({
        partyType: defaultType,
        companyCode: "",
        partyName: "",
        tradeName: "",
        country: isCust ? "India" : isChinaInit ? "China" : "India",
        currencyCode: isCust ? "INR" : isChinaInit ? "CNY" : "INR",
        contactPerson: "",
        phone: isCust ? "+91-" : isChinaInit ? "+86" : "+91-",
        email: "",
        gstin: "",
        pan: "",
        city: "",
        stateId: "",
        pincode: "",
        addressLine1: "",
        addressLine2: "",
        address: "",
        financialYearStart: "",
        bankName: "",
        accountNumber: "",
        ifscCode: "",
        upiId: "",
        active: true,
      });
    }
    setErrorMsg("");
  }, [party, defaultType, defaultPreset, open]);

  if (!open) return null;

  const isCustomer = formData.partyType === "CUSTOMER";

  const handlePartyTypeChange = (nextType) => {
    const switchingToCust = nextType === "CUSTOMER";
    setPreset(switchingToCust ? "IN" : "CN");
    setFormData((prev) => ({
      ...prev,
      partyType: nextType,
      country: switchingToCust ? "India" : prev.country || "China",
      currencyCode: switchingToCust ? "INR" : prev.currencyCode || "CNY",
      phone:
        !prev.phone || prev.phone === "+86" || prev.phone === "+91" || prev.phone === "+91-"
          ? switchingToCust
            ? "+91-"
            : "+86"
          : prev.phone,
    }));
  };

  const handleApplyPreset = (type) => {
    setPreset(type);
    if (type === "CN") {
      setFormData((prev) => ({
        ...prev,
        country: "China",
        currencyCode: "CNY",
        phone: prev.phone && prev.phone.startsWith("+86") ? prev.phone : "+86",
        address: prev.address || "No. 1 Chint Road, Liushi Industrial Zone, Yueqing, Wenzhou, Zhejiang",
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        country: "India",
        currencyCode: "INR",
        phone: prev.phone && prev.phone.startsWith("+91") ? prev.phone : "+91",
        address: prev.address || "Industrial Area, Phase II, New Delhi, India",
      }));
    }
  };

  const handleCountryChange = (e) => {
    const val = e.target.value;
    setPreset(val === "China" ? "CN" : val === "India" ? "IN" : "");
    setFormData((prev) => ({
      ...prev,
      country: val,
      currencyCode: val === "China" ? "CNY" : val === "India" ? "INR" : prev.currencyCode,
      phone:
        prev.phone === "+86" || prev.phone === "+91" || prev.phone === "+91-" || !prev.phone
          ? val === "China"
            ? "+86"
            : val === "India"
            ? "+91"
            : ""
          : prev.phone,
    }));
  };

  const handleCustomerGstinChange = (e) => {
    const val = e.target.value.toUpperCase();
    const detected = getStateFromGstin(val);
    setFormData((prev) => ({
      ...prev,
      gstin: val,
      stateId: detected ? String(detected.code) : prev.stateId,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!canManageParties) {
      setErrorMsg("Unauthorized: You need PARTY_MANAGE permission to create or modify party records.");
      return;
    }

    if (!activeCompany?.id) {
      setErrorMsg("Please select an Active Company before registering a trading partner.");
      return;
    }

    if (!formData.partyName.trim()) {
      setErrorMsg(isCustomer ? "Company Name is required." : "Company / Factory Name is required.");
      return;
    }

    if (isCustomer) {
      if (!formData.companyCode.trim()) {
        setErrorMsg("Company Code is required for Customer (e.g. COMP001).");
        return;
      }
      if (!formData.stateId || Number.isNaN(Number(formData.stateId))) {
        setErrorMsg("State (India) is required for Customer.");
        return;
      }
    }

    try {
      setErrorMsg("");
      const payload = {
        companyId: activeCompany.id,
        partyType: formData.partyType,
        companyCode: isCustomer ? formData.companyCode.trim().toUpperCase() : null,
        partyName: formData.partyName.trim(),
        tradeName: isCustomer ? formData.tradeName.trim() || null : null,
        country: formData.country || (isCustomer ? "India" : "China"),
        currencyCode: formData.currencyCode || (isCustomer ? "INR" : "CNY"),
        contactPerson: isCustomer ? (formData.tradeName.trim() || null) : (formData.contactPerson.trim() || null),
        phone: formData.phone.trim() || null,
        email: formData.email.trim() || null,
        gstin: formData.gstin.trim() || null,
        pan: isCustomer ? (formData.pan.trim().toUpperCase() || null) : null,
        city: isCustomer ? (formData.city.trim() || null) : null,
        stateId: isCustomer && formData.stateId ? Number(formData.stateId) : null,
        pincode: isCustomer ? (formData.pincode.trim() || null) : null,
        addressLine1: isCustomer ? (formData.addressLine1.trim() || null) : null,
        addressLine2: isCustomer ? (formData.addressLine2.trim() || null) : null,
        address: isCustomer
          ? [formData.addressLine1, formData.addressLine2, formData.city, formData.pincode]
              .map((s) => s?.trim())
              .filter(Boolean)
              .join(", ") || null
          : formData.address.trim() || null,
        financialYearStart: isCustomer && formData.financialYearStart ? formData.financialYearStart : null,
        bankName: isCustomer ? (formData.bankName.trim() || null) : null,
        accountNumber: isCustomer ? (formData.accountNumber.trim() || null) : null,
        ifscCode: isCustomer ? (formData.ifscCode.trim().toUpperCase() || null) : null,
        upiId: isCustomer ? (formData.upiId.trim() || null) : null,
        active: formData.active,
      };

      let saved;
      if (isEditing) {
        saved = await updateParty({ id: party.id, ...payload }).unwrap();
      } else {
        saved = await createParty(payload).unwrap();
      }

      const savedEntity = saved?.responseObj ?? saved?.data ?? saved;
      if (isCustomer) {
        dispatch(
          salesApi.util.invalidateTags([
            { type: "Customer", id: "LIST" },
            { type: "Sale", id: "LIST" },
          ])
        );
      }
      if (onSuccess) onSuccess(savedEntity);
      onClose();
    } catch (err) {
      setErrorMsg(
        err?.data?.message || err?.data?.description || err?.error || "Failed to save party. Please try again."
      );
    }
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1050,
        backgroundColor: "rgba(15, 23, 42, 0.65)",
        backdropFilter: "blur(4px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "0.75rem",
      }}
    >
      <div
        style={{
          backgroundColor: "#ffffff",
          borderRadius: "0.75rem",
          width: "100%",
          maxWidth: isCustomer ? "820px" : "760px",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.35)",
          display: "flex",
          flexDirection: "column",
          maxHeight: "92vh",
          overflow: "hidden",
          border: "1px solid #cbd5e1",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        }}
      >
        {/* Top Header */}
        <div
          style={{
            padding: "0.9rem 1.25rem",
            background: "linear-gradient(90deg, #0d1b3e 0%, #102652 100%)",
            color: "#ffffff",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
            <div
              style={{
                width: "36px",
                height: "36px",
                borderRadius: "8px",
                backgroundColor: "rgba(255, 255, 255, 0.12)",
                border: "1px solid rgba(255, 255, 255, 0.18)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "1.2rem",
                lineHeight: 1,
              }}
            >
              🤝
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: "1.08rem", fontWeight: 700, color: "#ffffff" }}>
                {isEditing ? "Edit Party Ledger" : "New Trading Partner"}
              </h2>
              <p style={{ margin: "2px 0 0 0", fontSize: "0.74rem", color: "#94a3b8" }}>
                {isCustomer
                  ? `Customer (Sales Buyer) under ${activeCompany?.companyName || "Active Company"}`
                  : `Supplier (Purchase Vendor) under ${activeCompany?.companyName || "Active Company"}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            style={{
              background: "none",
              border: "none",
              fontSize: "1.2rem",
              color: "#94a3b8",
              cursor: "pointer",
              padding: "2px 4px",
              lineHeight: 1,
            }}
          >
            ✕
          </button>
        </div>

        {/* Supplier Quick Preset Bar */}
        {!isCustomer && (
          <div
            style={{
              padding: "0.55rem 1.25rem",
              backgroundColor: "#ffffff",
              borderBottom: "1px solid #e2e8f0",
              display: "flex",
              alignItems: "center",
              gap: "0.6rem",
            }}
          >
            <span style={{ fontSize: "0.74rem", fontWeight: 700, color: "#334155" }}>Preset:</span>
            <button
              type="button"
              onClick={() => handleApplyPreset("CN")}
              style={{
                padding: "0.28rem 0.8rem",
                borderRadius: "9999px",
                border: preset === "CN" ? "1px solid #2563eb" : "1px solid #cbd5e1",
                backgroundColor: preset === "CN" ? "#2563eb" : "#ffffff",
                color: preset === "CN" ? "#ffffff" : "#475569",
                cursor: "pointer",
                fontSize: "0.73rem",
                fontWeight: 600,
              }}
            >
              🏢 CN China Factory (CNY)
            </button>
            <button
              type="button"
              onClick={() => handleApplyPreset("IN")}
              style={{
                padding: "0.28rem 0.8rem",
                borderRadius: "9999px",
                border: preset === "IN" ? "1px solid #2563eb" : "1px solid #cbd5e1",
                backgroundColor: preset === "IN" ? "#2563eb" : "#ffffff",
                color: preset === "IN" ? "#ffffff" : "#475569",
                cursor: "pointer",
                fontSize: "0.73rem",
                fontWeight: 600,
              }}
            >
              🏠 IN Domestic Partner (INR)
            </button>
          </div>
        )}

        {errorMsg && (
          <div
            style={{
              padding: "0.45rem 1.25rem",
              backgroundColor: "#fef2f2",
              borderBottom: "1px solid #fecaca",
              color: "#991b1b",
              fontSize: "0.76rem",
              fontWeight: 500,
            }}
          >
            ⚠️ {errorMsg}
          </div>
        )}

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          style={{
            overflowY: "auto",
            padding: "0.85rem 1.25rem 0.75rem 1.25rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.75rem",
            backgroundColor: "#ffffff",
          }}
        >
          {/* Party Type Selector */}
          <div
            style={{
              border: "1px solid #e2e8f0",
              borderRadius: "8px",
              padding: "0.7rem 1rem",
              backgroundColor: "#f8fafc",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: "0.5rem",
            }}
          >
            <strong style={{ fontSize: "0.82rem", color: "#0f172a" }}>Party Role:</strong>
            <div style={{ display: "flex", alignItems: "center", gap: "1.2rem" }}>
              <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.78rem", cursor: "pointer" }}>
                <input
                  type="radio"
                  name="partyType"
                  value="SUPPLIER"
                  checked={formData.partyType === "SUPPLIER"}
                  onChange={(e) => handlePartyTypeChange(e.target.value)}
                  style={{ accentColor: "#2563eb" }}
                />
                <span style={{ fontWeight: !isCustomer ? 700 : 500, color: !isCustomer ? "#2563eb" : "#475569" }}>
                  👥 Supplier (Purchase)
                </span>
              </label>
              <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.78rem", cursor: "pointer" }}>
                <input
                  type="radio"
                  name="partyType"
                  value="CUSTOMER"
                  checked={formData.partyType === "CUSTOMER"}
                  onChange={(e) => handlePartyTypeChange(e.target.value)}
                  style={{ accentColor: "#2563eb" }}
                />
                <span style={{ fontWeight: isCustomer ? 700 : 500, color: isCustomer ? "#2563eb" : "#475569" }}>
                  👤 Customer (Sales)
                </span>
              </label>
            </div>
          </div>

          {!isCustomer ? (
            /* SUPPLIER (PURCHASE) FORM */
            <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", padding: "0.85rem 1rem", backgroundColor: "#ffffff" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem 1rem" }}>
                <div>
                  <label style={LABEL_STYLE}>🏢 Company / Factory Name *</label>
                  <input
                    type="text"
                    required
                    value={formData.partyName}
                    placeholder="e.g. Zhejiang Chint Electrics Co., Ltd."
                    onChange={(e) => setFormData((p) => ({ ...p, partyName: e.target.value }))}
                    style={INPUT_STYLE}
                  />
                </div>

                <div>
                  <label style={LABEL_STYLE}>🌐 Country</label>
                  <select value={formData.country} onChange={handleCountryChange} style={INPUT_STYLE}>
                    <option value="China">CN China</option>
                    <option value="India">IN India</option>
                    <option value="Hong Kong">HK Hong Kong</option>
                    <option value="Taiwan">TW Taiwan</option>
                    <option value="Vietnam">VN Vietnam</option>
                    <option value="Germany">DE Germany</option>
                    <option value="United States">US United States</option>
                    <option value="Other">🌐 Other</option>
                  </select>
                </div>

                <div>
                  <label style={LABEL_STYLE}>💲 Trading Currency</label>
                  <select
                    value={formData.currencyCode}
                    onChange={(e) => setFormData((p) => ({ ...p, currencyCode: e.target.value }))}
                    style={INPUT_STYLE}
                  >
                    <option value="CNY">¥ CNY (Chinese Yuan)</option>
                    <option value="INR">₹ INR (Indian Rupee)</option>
                    <option value="USD">$ USD (US Dollar)</option>
                    <option value="EUR">€ EUR (Euro)</option>
                    <option value="HKD">HK$ (Hong Kong Dollar)</option>
                  </select>
                </div>

                <div>
                  <label style={LABEL_STYLE}>👤 Contact Person / Sales Rep</label>
                  <input
                    type="text"
                    value={formData.contactPerson}
                    placeholder="e.g. Chen Wei / Lin Qi"
                    onChange={(e) => setFormData((p) => ({ ...p, contactPerson: e.target.value }))}
                    style={INPUT_STYLE}
                  />
                </div>

                <div>
                  <label style={LABEL_STYLE}>📞 Phone / WhatsApp / WeChat</label>
                  <input
                    type="text"
                    value={formData.phone}
                    placeholder="+86"
                    onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
                    style={INPUT_STYLE}
                  />
                </div>

                <div>
                  <label style={LABEL_STYLE}>✉️ Send Email Address (Invoice / PO)</label>
                  <input
                    type="email"
                    value={formData.email}
                    placeholder="export@supplier.com"
                    onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                    style={INPUT_STYLE}
                  />
                </div>

                <div>
                  <label style={LABEL_STYLE}>🛡️ USCI / Tax Code</label>
                  <input
                    type="text"
                    value={formData.gstin}
                    placeholder={formData.country === "India" ? "24AAAAA0000A1Z5" : "91330382712345678X"}
                    onChange={(e) => setFormData((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))}
                    style={{ ...INPUT_STYLE, fontFamily: "monospace" }}
                  />
                </div>

                <div>
                  <label style={LABEL_STYLE}>📍 Factory / Office Address</label>
                  <input
                    type="text"
                    value={formData.address}
                    placeholder="No. 1 Chint Road, Liushi Industrial Zone, Wenzhou"
                    onChange={(e) => setFormData((p) => ({ ...p, address: e.target.value }))}
                    style={INPUT_STYLE}
                  />
                </div>
              </div>
            </div>
          ) : (
            /* CUSTOMER (SALES) FORM */
            <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
              <div style={{ border: "1px solid #e2e8f0", borderRadius: "8px", padding: "0.85rem 1rem", backgroundColor: "#ffffff" }}>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.7rem 1rem" }}>
                  <div>
                    <label style={LABEL_STYLE}>Company Code *</label>
                    <input
                      type="text"
                      required
                      maxLength={30}
                      value={formData.companyCode}
                      placeholder="e.g. COMP001"
                      onChange={(e) => setFormData((p) => ({ ...p, companyCode: e.target.value.toUpperCase() }))}
                      style={{ ...INPUT_STYLE, fontFamily: "monospace" }}
                    />
                  </div>

                  <div>
                    <label style={LABEL_STYLE}>Company Name *</label>
                    <input
                      type="text"
                      required
                      maxLength={200}
                      value={formData.partyName}
                      placeholder="Full Legal Name"
                      onChange={(e) => setFormData((p) => ({ ...p, partyName: e.target.value }))}
                      style={INPUT_STYLE}
                    />
                  </div>

                  <div>
                    <label style={LABEL_STYLE}>Trade Name</label>
                    <input
                      type="text"
                      maxLength={200}
                      value={formData.tradeName}
                      placeholder="Operating/Brand Name"
                      onChange={(e) => setFormData((p) => ({ ...p, tradeName: e.target.value }))}
                      style={INPUT_STYLE}
                    />
                  </div>

                  <div>
                    <label style={LABEL_STYLE}>
                      ✉️ Send Email Address{" "}
                      <span style={{ fontWeight: 500, color: "#0284c7", fontSize: "0.66rem" }}>
                        (Auto-used in Sales)
                      </span>
                    </label>
                    <input
                      type="email"
                      maxLength={150}
                      value={formData.email}
                      placeholder="accounts@example.com"
                      onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                      style={INPUT_STYLE}
                    />
                  </div>

                  <div>
                    <label style={LABEL_STYLE}>Phone</label>
                    <input
                      type="text"
                      maxLength={50}
                      value={formData.phone}
                      placeholder="+91-..."
                      onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
                      style={INPUT_STYLE}
                    />
                  </div>

                  <div>
                    <label style={LABEL_STYLE}>GSTIN</label>
                    <input
                      type="text"
                      maxLength={15}
                      value={formData.gstin}
                      placeholder="15-digit GSTIN (e.g. 24AABCT1234F1Z9)"
                      onChange={handleCustomerGstinChange}
                      style={{ ...INPUT_STYLE, fontFamily: "monospace" }}
                    />
                  </div>

                  <div>
                    <label style={LABEL_STYLE}>PAN</label>
                    <input
                      type="text"
                      maxLength={10}
                      value={formData.pan}
                      placeholder="10-digit PAN"
                      onChange={(e) => setFormData((p) => ({ ...p, pan: e.target.value.toUpperCase() }))}
                      style={{ ...INPUT_STYLE, fontFamily: "monospace" }}
                    />
                  </div>

                  <div>
                    <label style={LABEL_STYLE}>City</label>
                    <input
                      type="text"
                      maxLength={100}
                      value={formData.city}
                      placeholder="City"
                      onChange={(e) => setFormData((p) => ({ ...p, city: e.target.value }))}
                      style={INPUT_STYLE}
                    />
                  </div>

                  <div>
                    <label style={LABEL_STYLE}>State (India) *</label>
                    <StateAutocomplete
                      id="partyStateId"
                      name="stateId"
                      value={formData.stateId}
                      onChange={(stateObj) =>
                        setFormData((p) => ({
                          ...p,
                          stateId: stateObj ? String(stateObj.code ?? stateObj.id ?? stateObj) : "",
                        }))
                      }
                      placeholder="Search Indian State (e.g. Gujarat, 24, Delhi)..."
                    />
                  </div>

                  <div>
                    <label style={LABEL_STYLE}>Pincode</label>
                    <input
                      type="text"
                      maxLength={10}
                      value={formData.pincode}
                      placeholder="Postal Pincode"
                      onChange={(e) => setFormData((p) => ({ ...p, pincode: e.target.value }))}
                      style={INPUT_STYLE}
                    />
                  </div>

                  <div style={{ gridColumn: "1 / -1" }}>
                    <label style={LABEL_STYLE}>Address Line 1</label>
                    <input
                      type="text"
                      maxLength={255}
                      value={formData.addressLine1}
                      placeholder="Street address"
                      onChange={(e) => setFormData((p) => ({ ...p, addressLine1: e.target.value }))}
                      style={INPUT_STYLE}
                    />
                  </div>

                  <div style={{ gridColumn: "1 / -1" }}>
                    <label style={LABEL_STYLE}>Address Line 2</label>
                    <input
                      type="text"
                      maxLength={255}
                      value={formData.addressLine2}
                      placeholder="Suite, floor, etc."
                      onChange={(e) => setFormData((p) => ({ ...p, addressLine2: e.target.value }))}
                      style={INPUT_STYLE}
                    />
                  </div>

                  <div>
                    <label style={LABEL_STYLE}>Country</label>
                    <input
                      type="text"
                      maxLength={100}
                      value={formData.country}
                      placeholder="India"
                      onChange={(e) => setFormData((p) => ({ ...p, country: e.target.value }))}
                      style={INPUT_STYLE}
                    />
                  </div>

                  <div>
                    <label style={LABEL_STYLE}>Currency</label>
                    <input
                      type="text"
                      maxLength={10}
                      value={formData.currencyCode}
                      placeholder="INR"
                      onChange={(e) => setFormData((p) => ({ ...p, currencyCode: e.target.value.toUpperCase() }))}
                      style={INPUT_STYLE}
                    />
                  </div>

                  <div>
                    <label style={LABEL_STYLE}>Financial Year Start</label>
                    <input
                      type="date"
                      value={formData.financialYearStart}
                      onChange={(e) => setFormData((p) => ({ ...p, financialYearStart: e.target.value }))}
                      style={INPUT_STYLE}
                    />
                  </div>
                </div>
              </div>

              {/* Bank & Payment Details Section */}
              <div style={{ border: "1px solid #bae6fd", borderRadius: "8px", padding: "0.85rem 1rem", backgroundColor: "#f8fafc" }}>
                <div
                  style={{
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    color: "#0284c7",
                    marginBottom: "0.65rem",
                    paddingBottom: "4px",
                    borderBottom: "1px solid #bae6fd",
                  }}
                >
                  🏦 Bank &amp; Payment Details (Printed on Sales Invoices)
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.7rem 1rem" }}>
                  <div>
                    <label style={LABEL_STYLE}>Bank Name</label>
                    <input
                      type="text"
                      maxLength={100}
                      value={formData.bankName}
                      placeholder="e.g. State Bank of India"
                      onChange={(e) => setFormData((p) => ({ ...p, bankName: e.target.value }))}
                      style={INPUT_STYLE}
                    />
                  </div>

                  <div>
                    <label style={LABEL_STYLE}>Account Number</label>
                    <input
                      type="text"
                      maxLength={30}
                      value={formData.accountNumber}
                      placeholder="e.g. 123456789012"
                      onChange={(e) => setFormData((p) => ({ ...p, accountNumber: e.target.value }))}
                      style={INPUT_STYLE}
                    />
                  </div>

                  <div>
                    <label style={LABEL_STYLE}>IFSC Code</label>
                    <input
                      type="text"
                      maxLength={15}
                      value={formData.ifscCode}
                      placeholder="e.g. SBIN0001234"
                      onChange={(e) => setFormData((p) => ({ ...p, ifscCode: e.target.value.toUpperCase() }))}
                      style={{ ...INPUT_STYLE, fontFamily: "monospace" }}
                    />
                  </div>

                  <div>
                    <label style={LABEL_STYLE}>UPI ID / VPA</label>
                    <input
                      type="text"
                      maxLength={100}
                      value={formData.upiId}
                      placeholder="e.g. company@ybl"
                      onChange={(e) => setFormData((p) => ({ ...p, upiId: e.target.value }))}
                      style={INPUT_STYLE}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Footer Active Checkbox & Actions */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              paddingTop: "0.55rem",
              borderTop: "1px solid #e2e8f0",
              marginTop: "0.2rem",
            }}
          >
            <label style={{ display: "flex", alignItems: "center", gap: "0.45rem", cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={formData.active}
                onChange={(e) => setFormData((p) => ({ ...p, active: e.target.checked }))}
                style={{ width: "16px", height: "16px", accentColor: "#2563eb", cursor: "pointer" }}
              />
              <span style={{ fontSize: "0.75rem", color: "#1e293b", fontWeight: 600 }}>
                Active status
              </span>
            </label>

            <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                style={{
                  height: "34px",
                  padding: "0 18px",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#ffffff",
                  color: "#334155",
                  fontSize: "0.76rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!canManageParties || isSubmitting}
                style={{
                  height: "34px",
                  padding: "0 18px",
                  borderRadius: "6px",
                  border: "none",
                  backgroundColor: "#2563eb",
                  color: "#ffffff",
                  fontSize: "0.76rem",
                  fontWeight: 700,
                  cursor: !canManageParties || isSubmitting ? "not-allowed" : "pointer",
                  opacity: !canManageParties || isSubmitting ? 0.7 : 1,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.4rem",
                }}
                title={!canManageParties ? "PARTY_MANAGE permission required to save" : ""}
              >
                <span>💾</span>
                <span>{isSubmitting ? "Saving..." : isEditing ? "Save Changes" : "Save Partner"}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
