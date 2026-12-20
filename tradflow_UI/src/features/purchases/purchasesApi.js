import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "../../services/api/apiClient";
import { API_ENDPOINTS } from "../../config/api.config";
import { productsApi } from "../products/productsApi";

const unwrapApiEnvelope = (payload) => payload?.responseObj ?? payload?.data ?? payload?.content ?? payload;

const normalizePageData = (payload) => {
  const records = unwrapApiEnvelope(payload);
  const count = Number(payload?.count ?? payload?.total ?? payload?.totalElements ?? (Array.isArray(records) ? records.length : 0));
  return {
    records: Array.isArray(records) ? records : [],
    totalCount: Number.isFinite(count) ? count : 0,
  };
};

export const purchasesApi = createApi({
  reducerPath: "purchasesApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["Import", "Purchase", "Supplier", "Customer", "Party", "MarketRates", "Stock"],
  endpoints: (builder) => ({
    // ==========================================
    // SUPPLIERS / CUSTOMERS / PARTIES
    // ==========================================
    getParties: builder.query({
      query: ({ companyId, type = "SUPPLIER" } = {}) => ({
        url: API_ENDPOINTS.parties,
        params: {
          type,
          ...(companyId ? { companyId } : {}),
        },
      }),
      transformResponse: unwrapApiEnvelope,
      providesTags: (_res, _err, arg) => [
        { type: "Party", id: "LIST" },
        { type: "Supplier", id: "LIST" },
        { type: "Customer", id: "LIST" },
      ],
    }),

    getSuppliers: builder.query({
      query: (companyId) => ({
        url: API_ENDPOINTS.parties,
        params: {
          type: "SUPPLIER",
          ...(companyId ? { companyId } : {}),
        },
      }),
      transformResponse: unwrapApiEnvelope,
      providesTags: [{ type: "Supplier", id: "LIST" }, { type: "Party", id: "LIST" }],
    }),

    createSupplier: builder.mutation({
      query: (body) => ({
        url: API_ENDPOINTS.parties,
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "Supplier", id: "LIST" }, { type: "Party", id: "LIST" }],
    }),

    createParty: builder.mutation({
      query: (body) => ({
        url: API_ENDPOINTS.parties,
        method: "POST",
        body,
      }),
      invalidatesTags: [
        { type: "Party", id: "LIST" },
        { type: "Supplier", id: "LIST" },
        { type: "Customer", id: "LIST" },
      ],
    }),

    updateParty: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `${API_ENDPOINTS.parties}/${id}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: [
        { type: "Party", id: "LIST" },
        { type: "Supplier", id: "LIST" },
        { type: "Customer", id: "LIST" },
      ],
    }),

    deleteParty: builder.mutation({
      query: (id) => ({
        url: `${API_ENDPOINTS.parties}/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: [
        { type: "Party", id: "LIST" },
        { type: "Supplier", id: "LIST" },
        { type: "Customer", id: "LIST" },
      ],
    }),

    togglePartyActive: builder.mutation({
      query: (id) => ({
        url: `${API_ENDPOINTS.parties}/${id}/toggle-active`,
        method: "PATCH",
      }),
      invalidatesTags: [
        { type: "Party", id: "LIST" },
        { type: "Supplier", id: "LIST" },
        { type: "Customer", id: "LIST" },
      ],
    }),

    // ==========================================
    // IMPORT SHIPMENTS (LCL & FCL TRACKING)
    // ==========================================
    getImports: builder.query({
      query: ({ companyId, page = 0, size = 25, search = "", status = "", shipmentMode = "" } = {}) => ({
        url: API_ENDPOINTS.imports,
        params: {
          companyId,
          page,
          size,
          ...(search ? { search } : {}),
          ...(status ? { status } : {}),
          ...(shipmentMode ? { shipmentMode } : {}),
        },
      }),
      transformResponse: normalizePageData,
      providesTags: (result) =>
        result
          ? [
              ...result.records.map(({ id }) => ({ type: "Import", id })),
              { type: "Import", id: "LIST" },
            ]
          : [{ type: "Import", id: "LIST" }],
    }),

    getImport: builder.query({
      query: (id) => `${API_ENDPOINTS.imports}/${id}`,
      transformResponse: unwrapApiEnvelope,
      providesTags: (_result, _error, id) => [{ type: "Import", id }],
    }),

    createImport: builder.mutation({
      query: (body) => ({
        url: API_ENDPOINTS.imports,
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "Import", id: "LIST" }],
    }),

    updateImportStage: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `${API_ENDPOINTS.imports}/${id}/stage`,
        method: "PUT",
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Import", id },
        { type: "Import", id: "LIST" },
      ],
    }),

    deleteImport: builder.mutation({
      query: (id) => ({
        url: `${API_ENDPOINTS.imports}/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: "Import", id },
        { type: "Import", id: "LIST" },
      ],
    }),

    // ==========================================
    // LIVE MARKET & BENCHMARK RATES
    // ==========================================
    getMarketRates: builder.query({
      query: (refresh = false) => ({
        url: `${API_ENDPOINTS.imports}/market-rates`,
        params: refresh ? { refresh: true } : {},
      }),
      transformResponse: unwrapApiEnvelope,
      providesTags: [{ type: "MarketRates", id: "LATEST" }],
    }),

    // ==========================================
    // PURCHASES (INVOICES)
    // ==========================================
    getPurchases: builder.query({
      query: ({ companyId, page = 0, size = 50, supplierId = "", transactionType = "", status = "", search = "" } = {}) => ({
        url: API_ENDPOINTS.purchases,
        params: {
          companyId,
          page,
          size,
          ...(supplierId ? { supplierId } : {}),
          ...(transactionType ? { transactionType } : {}),
          ...(status ? { status } : {}),
          ...(search ? { search } : {}),
        },
      }),
      transformResponse: normalizePageData,
      providesTags: (result) =>
        result
          ? [
              ...result.records.map(({ id }) => ({ type: "Purchase", id })),
              { type: "Purchase", id: "LIST" },
            ]
          : [{ type: "Purchase", id: "LIST" }],
    }),

    getPurchase: builder.query({
      query: (id) => `${API_ENDPOINTS.purchases}/${id}`,
      transformResponse: unwrapApiEnvelope,
      providesTags: (_result, _error, id) => [{ type: "Purchase", id }],
    }),

    createPurchase: builder.mutation({
      query: (body) => ({
        url: API_ENDPOINTS.purchases,
        method: "POST",
        body,
      }),
      invalidatesTags: [
        { type: "Purchase", id: "LIST" },
        { type: "Import", id: "LIST" },
        { type: "Stock", id: "SUMMARY" },
        { type: "Stock", id: "MOVEMENTS" },
      ],
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          dispatch(productsApi.util.invalidateTags([{ type: "Product", id: "LIST" }]));
        } catch {}
      },
    }),

    updatePurchase: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `${API_ENDPOINTS.purchases}/${id}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Purchase", id },
        { type: "Purchase", id: "LIST" },
        { type: "Import", id: "LIST" },
        { type: "Stock", id: "SUMMARY" },
        { type: "Stock", id: "MOVEMENTS" },
      ],
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          dispatch(productsApi.util.invalidateTags([{ type: "Product", id: "LIST" }]));
        } catch {}
      },
    }),

    getSupplierSummaries: builder.query({
      query: (companyId) => ({
        url: `${API_ENDPOINTS.purchases}/supplier-summary`,
        params: { companyId },
      }),
      transformResponse: unwrapApiEnvelope,
      providesTags: [{ type: "Purchase", id: "LIST" }, { type: "Supplier", id: "LIST" }],
    }),

    deletePurchase: builder.mutation({
      query: (id) => ({
        url: `${API_ENDPOINTS.purchases}/${id}`,
        method: "DELETE",
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: "Purchase", id },
        { type: "Purchase", id: "LIST" },
        { type: "Stock", id: "SUMMARY" },
        { type: "Stock", id: "MOVEMENTS" },
      ],
      async onQueryStarted(arg, { dispatch, queryFulfilled }) {
        try {
          await queryFulfilled;
          dispatch(productsApi.util.invalidateTags([{ type: "Product", id: "LIST" }]));
        } catch {}
      },
    }),
  }),
});

export const {
  useGetPartiesQuery,
  useGetSuppliersQuery,
  useCreateSupplierMutation,
  useCreatePartyMutation,
  useUpdatePartyMutation,
  useDeletePartyMutation,
  useTogglePartyActiveMutation,
  useGetImportsQuery,
  useGetImportQuery,
  useCreateImportMutation,
  useUpdateImportStageMutation,
  useDeleteImportMutation,
  useGetMarketRatesQuery,
  useLazyGetMarketRatesQuery,
  useGetPurchasesQuery,
  useGetPurchaseQuery,
  useGetSupplierSummariesQuery,
  useCreatePurchaseMutation,
  useUpdatePurchaseMutation,
  useDeletePurchaseMutation,
} = purchasesApi;

