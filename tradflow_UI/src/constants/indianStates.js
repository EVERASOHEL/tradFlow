/**
 * Official Indian States & Union Territories with GST State Codes
 */
export const INDIAN_STATES = [
  { code: 1, gstCode: "01", name: "Jammu and Kashmir", type: "UT" },
  { code: 2, gstCode: "02", name: "Himachal Pradesh", type: "State" },
  { code: 3, gstCode: "03", name: "Punjab", type: "State" },
  { code: 4, gstCode: "04", name: "Chandigarh", type: "UT" },
  { code: 5, gstCode: "05", name: "Uttarakhand", type: "State" },
  { code: 6, gstCode: "06", name: "Haryana", type: "State" },
  { code: 7, gstCode: "07", name: "Delhi", type: "UT" },
  { code: 8, gstCode: "08", name: "Rajasthan", type: "State" },
  { code: 9, gstCode: "09", name: "Uttar Pradesh", type: "State" },
  { code: 10, gstCode: "10", name: "Bihar", type: "State" },
  { code: 11, gstCode: "11", name: "Sikkim", type: "State" },
  { code: 12, gstCode: "12", name: "Arunachal Pradesh", type: "State" },
  { code: 13, gstCode: "13", name: "Nagaland", type: "State" },
  { code: 14, gstCode: "14", name: "Manipur", type: "State" },
  { code: 15, gstCode: "15", name: "Mizoram", type: "State" },
  { code: 16, gstCode: "16", name: "Tripura", type: "State" },
  { code: 17, gstCode: "17", name: "Meghalaya", type: "State" },
  { code: 18, gstCode: "18", name: "Assam", type: "State" },
  { code: 19, gstCode: "19", name: "West Bengal", type: "State" },
  { code: 20, gstCode: "20", name: "Jharkhand", type: "State" },
  { code: 21, gstCode: "21", name: "Odisha", type: "State" },
  { code: 22, gstCode: "22", name: "Chhattisgarh", type: "State" },
  { code: 23, gstCode: "23", name: "Madhya Pradesh", type: "State" },
  { code: 24, gstCode: "24", name: "Gujarat", type: "State" },
  { code: 26, gstCode: "26", name: "Dadra and Nagar Haveli and Daman and Diu", type: "UT" },
  { code: 27, gstCode: "27", name: "Maharashtra", type: "State" },
  { code: 29, gstCode: "29", name: "Karnataka", type: "State" },
  { code: 30, gstCode: "30", name: "Goa", type: "State" },
  { code: 31, gstCode: "31", name: "Lakshadweep", type: "UT" },
  { code: 32, gstCode: "32", name: "Kerala", type: "State" },
  { code: 33, gstCode: "33", name: "Tamil Nadu", type: "State" },
  { code: 34, gstCode: "34", name: "Puducherry", type: "UT" },
  { code: 35, gstCode: "35", name: "Andaman and Nicobar Islands", type: "UT" },
  { code: 36, gstCode: "36", name: "Telangana", type: "State" },
  { code: 37, gstCode: "37", name: "Andhra Pradesh", type: "State" },
  { code: 38, gstCode: "38", name: "Ladakh", type: "UT" },
  { code: 97, gstCode: "97", name: "Other Territory", type: "Other" },
];

/**
 * Find state by numeric code or 2-digit GST code or name
 */
export function getStateByCode(val) {
  if (val === null || val === undefined || val === "") return null;
  const num = Number(val);
  if (!Number.isNaN(num)) {
    const found = INDIAN_STATES.find((s) => s.code === num);
    if (found) return found;
  }
  const str = String(val).trim().toLowerCase();
  return (
    INDIAN_STATES.find(
      (s) => s.gstCode === str || s.name.toLowerCase() === str
    ) || null
  );
}

/**
 * Detect state from 15-character Indian GSTIN
 */
export function getStateFromGstin(gstin) {
  if (!gstin || typeof gstin !== "string") return null;
  const clean = gstin.trim();
  if (clean.length < 2) return null;
  const prefix = clean.slice(0, 2);
  const num = Number(prefix);
  if (Number.isNaN(num)) return null;
  return INDIAN_STATES.find((s) => s.code === num || s.gstCode === prefix) || null;
}

/**
 * Display format: "Gujarat (24)" or "Delhi (07)"
 */
export function getStateDisplayName(stateOrCode) {
  if (!stateOrCode) return "";
  const st = typeof stateOrCode === "object" ? stateOrCode : getStateByCode(stateOrCode);
  if (!st) return String(stateOrCode);
  return `${st.name} (${st.gstCode})`;
}

