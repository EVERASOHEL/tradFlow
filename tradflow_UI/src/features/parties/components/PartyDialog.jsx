import React, { useState, useEffect } from "react";
import { useCreatePartyMutation, useUpdatePartyMutation } from "../../purchases/purchasesApi";
import { useAuth } from "../../../hooks/useAuth";
import { useSelector } from "react-redux";

export default function PartyDialog({
  open,
  party = null,
  defaultType = "SUPPLIER",
  onClose,
  onSuccess,
}) {
  const { user } = useAuth();
  const activeCompany = useSelector((state) => state.company?.activeCompany);
  const isAdmin = Array.isArray(user?.roles)
    ? user.roles.some((r) => String(r?.code || r?.name || r).toUpperCase().includes("ADMIN"))
    : false;

  const [createParty, { isLoading: isCreating }] = useCreatePartyMutation();
  const [updateParty, { isLoading: isUpdating }] = useUpdatePartyMutation();

  const isEditing = Boolean(party?.id);
  const isSubmitting = isCreating || isUpdating;

  const [preset, setPreset] = useState("CN"); // "CN" | "IN"

  const [formData, setFormData] = useState({
    partyType: defaultType,
    partyName: "",
    country: "China",
    currencyCode: "CNY",
    contactPerson: "",
    phone: "+86",
    email: "",
    gstin: "",
    address: "",
    active: true,
  });

  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (party) {
      const isChina = party.country === "China" || party.currencyCode === "CNY";
      setPreset(isChina ? "CN" : "IN");
      setFormData({
        partyType: party.partyType || defaultType,
        partyName: party.partyName || "",
        country: party.country || (isChina ? "China" : "India"),
        currencyCode: party.currencyCode || (isChina ? "CNY" : "INR"),
        contactPerson: party.contactPerson || "",
        email: party.email || "",
        phone: party.phone || (isChina ? "+86" : "+91"),
        gstin: party.gstin || "",
        address: party.address || "",
        active: party.active !== false,
      });
    } else {
      setPreset("CN");
      setFormData({
        partyType: defaultType,
        partyName: "",
        country: "China",
        currencyCode: "CNY",
        contactPerson: "",
        phone: defaultType === "SUPPLIER" ? "+86" : "+91",
        email: "",
        gstin: "",
        address: "",
        active: true,
      });
    }
    setErrorMsg("");
  }, [party, defaultType, open]);

  if (!open) return null;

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
        prev.phone === "+86" || prev.phone === "+91" || !prev.phone
          ? val === "China"
            ? "+86"
            : val === "India"
            ? "+91"
            : ""
          : prev.phone,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAdmin) {
      setErrorMsg("Unauthorized: Only administrators can create or modify party records.");
      return;
    }

    if (!formData.partyName.trim()) {
      setErrorMsg("Company / Factory Name is required.");
      return;
    }

    try {
      setErrorMsg("");
      const payload = {
        ...formData,
        partyName: formData.partyName.trim(),
        companyId: activeCompany?.id || null,
      };

      if (isEditing) {
        await updateParty({ id: party.id, ...payload }).unwrap();
      } else {
        await createParty(payload).unwrap();
      }

      if (onSuccess) onSuccess();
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
          maxWidth: "760px",
          boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.35)",
          display: "flex",
          flexDirection: "column",
          maxHeight: "92vh",
          overflow: "hidden",
          border: "1px solid #cbd5e1",
          fontFamily: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
        }}
      >
        {/* Top Header - Deep Navy Gradient */}
        <div
          style={{
            padding: "1rem 1.25rem",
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
              <h2 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 700, color: "#ffffff", letterSpacing: "-0.01em" }}>
                {isEditing ? "Edit Trading Partner" : "New Trading Partner"}
              </h2>
              <p style={{ margin: "2px 0 0 0", fontSize: "0.74rem", color: "#94a3b8" }}>
                Add your supplier, factory or customer details to manage your business relationships.
              </p>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "0.85rem" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", fontSize: "0.75rem" }}>
              <span style={{ color: "#cbd5e1", fontWeight: 500 }}>
                {formData.partyType === "SUPPLIER" ? "Factory Vendor" : "Trade Customer"}
              </span>
              <span style={{ color: "#34d399", fontWeight: 600, display: "flex", alignItems: "center", gap: "4px" }}>
                <span style={{ fontSize: "0.75rem" }}>●</span> Admin Verified
              </span>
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
        </div>

        {/* Preset Row Bar */}
        <div
          style={{
            padding: "0.6rem 1.25rem",
            backgroundColor: "#ffffff",
            borderBottom: "1px solid #e2e8f0",
            display: "flex",
            alignItems: "center",
            gap: "0.6rem",
          }}
        >
          <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#334155" }}>Preset:</span>
          <button
            type="button"
            onClick={() => handleApplyPreset("CN")}
            style={{
              padding: "0.3rem 0.85rem",
              borderRadius: "9999px",
              border: preset === "CN" ? "1px solid #2563eb" : "1px solid #cbd5e1",
              backgroundColor: preset === "CN" ? "#2563eb" : "#ffffff",
              color: preset === "CN" ? "#ffffff" : "#475569",
              cursor: "pointer",
              fontSize: "0.74rem",
              fontWeight: 600,
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
              boxShadow: preset === "CN" ? "0 1px 2px rgba(37, 99, 235, 0.2)" : "none",
              transition: "all 0.12s ease",
            }}
          >
            <span>🏢</span>
            <span>CN China Factory (CNY)</span>
          </button>
          <button
            type="button"
            onClick={() => handleApplyPreset("IN")}
            style={{
              padding: "0.3rem 0.85rem",
              borderRadius: "9999px",
              border: preset === "IN" ? "1px solid #2563eb" : "1px solid #cbd5e1",
              backgroundColor: preset === "IN" ? "#2563eb" : "#ffffff",
              color: preset === "IN" ? "#ffffff" : "#475569",
              cursor: "pointer",
              fontSize: "0.74rem",
              fontWeight: 600,
              display: "inline-flex",
              alignItems: "center",
              gap: "0.35rem",
              boxShadow: preset === "IN" ? "0 1px 2px rgba(37, 99, 235, 0.2)" : "none",
              transition: "all 0.12s ease",
            }}
          >
            <span>🏠</span>
            <span>IN Domestic Partner (INR)</span>
          </button>
        </div>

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

        {/* Form Body - Scrollable Container */}
        <form
          onSubmit={handleSubmit}
          style={{
            overflowY: "auto",
            padding: "0.85rem 1.25rem 0.6rem 1.25rem",
            display: "flex",
            flexDirection: "column",
            gap: "0.75rem",
            backgroundColor: "#ffffff",
          }}
        >
          {/* Card 1: Basic Information */}
          <div
            style={{
              border: "1px solid #e2e8f0",
              borderRadius: "8px",
              padding: "0.85rem 1rem",
              backgroundColor: "#ffffff",
            }}
          >
            {/* Card Header with Radio Selectors */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                paddingBottom: "0.75rem",
                marginBottom: "0.75rem",
                borderBottom: "1px solid #f1f5f9",
                flexWrap: "wrap",
                gap: "0.5rem",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                <div
                  style={{
                    width: "28px",
                    height: "28px",
                    borderRadius: "6px",
                    backgroundColor: "#f1f5f9",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "0.95rem",
                  }}
                >
                  🏢
                </div>
                <div>
                  <h4 style={{ margin: 0, fontSize: "0.85rem", fontWeight: 700, color: "#0f172a" }}>
                    Basic Information
                  </h4>
                  <p style={{ margin: 0, fontSize: "0.68rem", color: "#64748b" }}>
                    Company, contact and address details
                  </p>
                </div>
              </div>

              {/* Radio options */}
              <div style={{ display: "flex", alignItems: "center", gap: "1rem" }}>
                <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.76rem", cursor: "pointer" }}>
                  <input
                    type="radio"
                    name="partyType"
                    value="SUPPLIER"
                    checked={formData.partyType === "SUPPLIER"}
                    onChange={(e) => setFormData((p) => ({ ...p, partyType: e.target.value }))}
                    style={{ accentColor: "#2563eb" }}
                  />
                  <span style={{ fontWeight: formData.partyType === "SUPPLIER" ? 700 : 500, color: formData.partyType === "SUPPLIER" ? "#2563eb" : "#475569" }}>
                    👥 Supplier / Factory Vendor
                  </span>
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontSize: "0.76rem", cursor: "pointer" }}>
                  <input
                    type="radio"
                    name="partyType"
                    value="CUSTOMER"
                    checked={formData.partyType === "CUSTOMER"}
                    onChange={(e) => setFormData((p) => ({ ...p, partyType: e.target.value }))}
                    style={{ accentColor: "#2563eb" }}
                  />
                  <span style={{ fontWeight: formData.partyType === "CUSTOMER" ? 700 : 500, color: formData.partyType === "CUSTOMER" ? "#2563eb" : "#475569" }}>
                    👤 Trade Customer / Client
                  </span>
                </label>
              </div>
            </div>

            {/* Basic Info Fields Grid */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem 1rem" }}>
              {/* Row 1: Company Name & Country */}
              <div>
                <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: "#334155", marginBottom: "0.25rem" }}>
                  🏢 Company / Factory Name *
                </label>
                <div style={{ position: "relative" }}>
                  <input
                    type="text"
                    required
                    value={formData.partyName}
                    placeholder="e.g. Zhejiang Chint Electrics Co., Ltd."
                    onChange={(e) => setFormData((p) => ({ ...p, partyName: e.target.value }))}
                    style={{
                      width: "100%",
                      height: "32px",
                      padding: "0 0.65rem 0 1.9rem",
                      borderRadius: "6px",
                      border: "1px solid #cbd5e1",
                      fontSize: "0.78rem",
                      color: "#0f172a",
                      backgroundColor: "#ffffff",
                      outline: "none",
                      boxSizing: "border-box",
                    }}
                  />
                  <span style={{ position: "absolute", left: "0.55rem", top: "50%", transform: "translateY(-50%)", fontSize: "0.8rem", color: "#94a3b8" }}>
                    🏢
                  </span>
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: "#334155", marginBottom: "0.25rem" }}>
                  🌐 Country
                </label>
                <select
                  value={formData.country}
                  onChange={handleCountryChange}
                  style={{
                    width: "100%",
                    height: "32px",
                    padding: "0 0.65rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.78rem",
                    color: "#0f172a",
                    backgroundColor: "#ffffff",
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                >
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

              {/* Row 2: Trading Currency & Contact Person */}
              <div>
                <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: "#334155", marginBottom: "0.25rem" }}>
                  💲 Trading Currency
                </label>
                <select
                  value={formData.currencyCode}
                  onChange={(e) => setFormData((p) => ({ ...p, currencyCode: e.target.value }))}
                  style={{
                    width: "100%",
                    height: "32px",
                    padding: "0 0.65rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.78rem",
                    color: "#0f172a",
                    backgroundColor: "#ffffff",
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                >
                  <option value="CNY">¥ CNY (Chinese Yuan)</option>
                  <option value="INR">₹ INR (Indian Rupee)</option>
                  <option value="USD">$ USD (US Dollar)</option>
                  <option value="EUR">€ EUR (Euro)</option>
                  <option value="HKD">HK$ (Hong Kong Dollar)</option>
                </select>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: "#334155", marginBottom: "0.25rem" }}>
                  👤 Contact Person / Sales Rep
                </label>
                <input
                  type="text"
                  value={formData.contactPerson}
                  placeholder="e.g. Chen Wei / Lin Qi"
                  onChange={(e) => setFormData((p) => ({ ...p, contactPerson: e.target.value }))}
                  style={{
                    width: "100%",
                    height: "32px",
                    padding: "0 0.65rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.78rem",
                    color: "#0f172a",
                    backgroundColor: "#ffffff",
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              {/* Row 3: Phone/WeChat & Email Address */}
              <div>
                <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: "#334155", marginBottom: "0.25rem" }}>
                  📞 Phone / WhatsApp / WeChat
                </label>
                <input
                  type="text"
                  value={formData.phone}
                  placeholder="+86"
                  onChange={(e) => setFormData((p) => ({ ...p, phone: e.target.value }))}
                  style={{
                    width: "100%",
                    height: "32px",
                    padding: "0 0.65rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.78rem",
                    color: "#0f172a",
                    backgroundColor: "#ffffff",
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: "#334155", marginBottom: "0.25rem" }}>
                  ✉️ Email Address
                </label>
                <input
                  type="email"
                  value={formData.email}
                  placeholder="export@supplier.com"
                  onChange={(e) => setFormData((p) => ({ ...p, email: e.target.value }))}
                  style={{
                    width: "100%",
                    height: "32px",
                    padding: "0 0.65rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.78rem",
                    color: "#0f172a",
                    backgroundColor: "#ffffff",
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                />
              </div>

              {/* Row 4: USCI/Tax Code & Address */}
              <div>
                <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: "#334155", marginBottom: "0.25rem" }}>
                  🛡️ {formData.country === "India" ? "GSTIN / Tax Code" : "USCI / Tax Code"}
                </label>
                <input
                  type="text"
                  value={formData.gstin}
                  placeholder={formData.country === "India" ? "24AAAAA0000A1Z5" : "91330382712345678X"}
                  onChange={(e) => setFormData((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))}
                  style={{
                    width: "100%",
                    height: "32px",
                    padding: "0 0.65rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.78rem",
                    color: "#0f172a",
                    backgroundColor: "#ffffff",
                    outline: "none",
                    boxSizing: "border-box",
                    fontFamily: "monospace",
                  }}
                />
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.72rem", fontWeight: 700, color: "#334155", marginBottom: "0.25rem" }}>
                  📍 Factory / Office Address
                </label>
                <input
                  type="text"
                  value={formData.address}
                  placeholder="No. 1 Chint Road, Liushi Industrial Zone, Yueqing, Wenzhou, Zhejiang"
                  onChange={(e) => setFormData((p) => ({ ...p, address: e.target.value }))}
                  style={{
                    width: "100%",
                    height: "32px",
                    padding: "0 0.65rem",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    fontSize: "0.78rem",
                    color: "#0f172a",
                    backgroundColor: "#ffffff",
                    outline: "none",
                    boxSizing: "border-box",
                  }}
                />
              </div>
            </div>
          </div>

          {/* Footer Active Checkbox and Actions */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              paddingTop: "0.5rem",
              borderTop: "1px solid #e2e8f0",
              marginTop: "0.25rem",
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
                Active for Invoicing &amp; Stock Transactions <span style={{ color: "#64748b", fontWeight: 400 }}>ⓘ</span>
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
                  transition: "all 0.1s",
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!isAdmin || isSubmitting}
                style={{
                  height: "34px",
                  padding: "0 18px",
                  borderRadius: "6px",
                  border: "none",
                  backgroundColor: "#2563eb",
                  color: "#ffffff",
                  fontSize: "0.76rem",
                  fontWeight: 700,
                  cursor: !isAdmin || isSubmitting ? "not-allowed" : "pointer",
                  opacity: !isAdmin || isSubmitting ? 0.7 : 1,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.4rem",
                  boxShadow: "0 1px 2px rgba(37, 99, 235, 0.3)",
                  transition: "all 0.12s",
                }}
                title={!isAdmin ? "Admin permissions required to save" : ""}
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
