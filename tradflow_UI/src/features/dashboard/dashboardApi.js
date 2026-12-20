import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "../../services/api/apiClient";
import { API_ENDPOINTS } from "../../config/api.config";

const unwrapApiEnvelope = (payload) =>
  payload?.responseObj ?? payload?.data ?? payload?.content ?? payload;

export const dashboardApi = createApi({
  reducerPath: "dashboardApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["Dashboard"],
  endpoints: (builder) => ({
    getDashboardOverview: builder.query({
      query: ({ companyId, months = 12, customerId = "", transactionType = "ALL" }) => ({
        url: `${API_ENDPOINTS.dashboard}/overview`,
        params: {
          companyId,
          months,
          ...(customerId ? { customerId } : {}),
          ...(transactionType && transactionType !== "ALL" ? { transactionType } : {}),
        },
      }),
      transformResponse: unwrapApiEnvelope,
      providesTags: ["Dashboard"],
    }),
  }),
});

export const { useGetDashboardOverviewQuery } = dashboardApi;

