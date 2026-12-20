import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "../../services/api/apiClient";
import { API_BASE_URL, API_ENDPOINTS } from "../../config/api.config";
import { APP_CONFIG } from "../../config/app.config";
import storageService from "../../services/storage/storageService";

const unwrapApiEnvelope = (payload) =>
  payload?.responseObj ?? payload?.data ?? payload?.content ?? payload;

function buildCleanParams(filters = {}) {
  const params = {};
  Object.entries(filters).forEach(([k, v]) => {
    if (v === undefined || v === null || v === "" || v === "ALL") return;
    if (typeof v === "boolean" && !v) return;
    params[k] = v;
  });
  return params;
}

export const reportsApi = createApi({
  reducerPath: "reportsApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["Report"],
  endpoints: (builder) => ({
    getReportFilters: builder.query({
      query: (companyId) => ({
        url: `${API_ENDPOINTS.reports}/filters`,
        params: { companyId },
      }),
      transformResponse: unwrapApiEnvelope,
      providesTags: ["Report"],
    }),
    getReportPreview: builder.query({
      query: (filters) => ({
        url: `${API_ENDPOINTS.reports}/preview`,
        params: buildCleanParams(filters),
      }),
      transformResponse: unwrapApiEnvelope,
    }),
  }),
});

export async function downloadReportExport({ format = "PDF", ...filters }) {
  const cleanParams = buildCleanParams({ ...filters, format });
  const qs = new URLSearchParams(cleanParams).toString();
  const token = storageService.get(APP_CONFIG.tokenStorageKey);

  const response = await fetch(`${API_BASE_URL}${API_ENDPOINTS.reports}/export?${qs}`, {
    method: "GET",
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });

  if (!response.ok) {
    let errMsg = `Export failed (${response.status})`;
    try {
      const json = await response.json();
      errMsg = json?.message || json?.error || errMsg;
    } catch {
      // keep default status error
    }
    throw new Error(errMsg);
  }

  const blob = await response.blob();
  const disp = response.headers.get("Content-Disposition") || "";
  const match = disp.match(/filename="?([^"]+)"?/i);
  const ext = String(format || "pdf").toLowerCase();
  const fallbackName = `${String(filters.reportType || "report").toLowerCase()}.${ext}`;
  const filename = match ? match[1] : fallbackName;

  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
  return filename;
}

export const { useGetReportFiltersQuery, useGetReportPreviewQuery } = reportsApi;

