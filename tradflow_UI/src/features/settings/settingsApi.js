import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "../../services/api/apiClient";
import { API_ENDPOINTS } from "../../config/api.config";

const unwrapApiEnvelope = (payload) => payload?.responseObj ?? payload?.data ?? payload;

export const settingsApi = createApi({
  reducerPath: "settingsApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["GlobalConfig", "GlobalEmailConfig"],
  endpoints: (builder) => ({
    getGlobalConfig: builder.query({
      query: () => API_ENDPOINTS.settingsGlobal,
      transformResponse: unwrapApiEnvelope,
      providesTags: ["GlobalConfig", "GlobalEmailConfig"],
    }),
    updateGlobalConfig: builder.mutation({
      query: (body) => ({
        url: API_ENDPOINTS.settingsGlobal,
        method: "PUT",
        body,
      }),
      transformResponse: unwrapApiEnvelope,
      invalidatesTags: ["GlobalConfig", "GlobalEmailConfig"],
    }),
    getGlobalEmailStatus: builder.query({
      query: () => `${API_ENDPOINTS.settingsGlobal}/email/status`,
      transformResponse: unwrapApiEnvelope,
      providesTags: ["GlobalEmailConfig"],
    }),
    getGlobalEmailConfig: builder.query({
      query: () => `${API_ENDPOINTS.settingsGlobal}/email`,
      transformResponse: unwrapApiEnvelope,
      providesTags: ["GlobalEmailConfig"],
    }),
    updateGlobalEmailConfig: builder.mutation({
      query: (body) => ({
        url: `${API_ENDPOINTS.settingsGlobal}/email`,
        method: "PUT",
        body,
      }),
      transformResponse: unwrapApiEnvelope,
      invalidatesTags: ["GlobalConfig", "GlobalEmailConfig"],
    }),
    sendTestGlobalEmail: builder.mutation({
      query: (body) => ({
        url: `${API_ENDPOINTS.settingsGlobal}/email/test`,
        method: "POST",
        body,
      }),
      transformResponse: unwrapApiEnvelope,
    }),
  }),
});

export const {
  useGetGlobalConfigQuery,
  useUpdateGlobalConfigMutation,
  useGetGlobalEmailStatusQuery,
  useGetGlobalEmailConfigQuery,
  useUpdateGlobalEmailConfigMutation,
  useSendTestGlobalEmailMutation,
} = settingsApi;
