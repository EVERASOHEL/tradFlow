import { createApi } from "@reduxjs/toolkit/query/react";
import { baseQueryWithReauth } from "../../services/api/apiClient";
import { API_ENDPOINTS } from "../../config/api.config";

const unwrapApiEnvelope = (payload) => payload?.responseObj ?? payload?.data ?? payload?.content ?? payload;

const normalizePageData = (payload) => {
  const records = unwrapApiEnvelope(payload);
  const count = Number(payload?.count ?? payload?.total ?? payload?.totalElements ?? (Array.isArray(records) ? records.length : 0));
  return {
    records: Array.isArray(records) ? records : [],
    totalCount: Number.isFinite(count) ? count : 0,
  };
};

export const financeApi = createApi({
  reducerPath: "financeApi",
  baseQuery: baseQueryWithReauth,
  tagTypes: ["BankAccount", "ExpenseCategory", "FinancialTransaction", "FinanceSummary", "ProfitLoss", "CashBook", "PartyStatement"],
  endpoints: (builder) => ({
    // Bank Accounts
    getBankAccounts: builder.query({
      query: (companyId) => ({
        url: API_ENDPOINTS.finance.accounts,
        params: { companyId },
      }),
      transformResponse: unwrapApiEnvelope,
      providesTags: (result) =>
        result
          ? [
              ...result.map(({ id }) => ({ type: "BankAccount", id })),
              { type: "BankAccount", id: "LIST" },
            ]
          : [{ type: "BankAccount", id: "LIST" }],
    }),

    createBankAccount: builder.mutation({
      query: (body) => ({
        url: API_ENDPOINTS.finance.accounts,
        method: "POST",
        body,
      }),
      invalidatesTags: [
        { type: "BankAccount", id: "LIST" },
        { type: "FinanceSummary", id: "DETAIL" },
      ],
    }),

    updateBankAccount: builder.mutation({
      query: ({ id, ...body }) => ({
        url: `${API_ENDPOINTS.finance.accounts}/${id}`,
        method: "PUT",
        body,
      }),
      invalidatesTags: (result, error, { id }) => [
        { type: "BankAccount", id },
        { type: "BankAccount", id: "LIST" },
        { type: "FinanceSummary", id: "DETAIL" },
        { type: "CashBook", id: "LIST" },
      ],
    }),

    // Expense Categories
    getExpenseCategories: builder.query({
      query: (companyId) => ({
        url: API_ENDPOINTS.finance.expenseCategories,
        params: companyId ? { companyId } : {},
      }),
      transformResponse: unwrapApiEnvelope,
      providesTags: [{ type: "ExpenseCategory", id: "LIST" }],
    }),

    createExpenseCategory: builder.mutation({
      query: (body) => ({
        url: API_ENDPOINTS.finance.expenseCategories,
        method: "POST",
        body,
      }),
      invalidatesTags: [{ type: "ExpenseCategory", id: "LIST" }],
    }),

    // Transactions
    getTransactions: builder.query({
      query: ({
        companyId,
        transactionType,
        paymentMode,
        status,
        accountId,
        partyId,
        startDate,
        endDate,
        search,
        page = 0,
        size = 25,
      } = {}) => ({
        url: API_ENDPOINTS.finance.transactions,
        params: {
          ...(companyId ? { companyId } : {}),
          ...(transactionType ? { transactionType } : {}),
          ...(paymentMode ? { paymentMode } : {}),
          ...(status ? { status } : {}),
          ...(accountId ? { accountId } : {}),
          ...(partyId ? { partyId } : {}),
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {}),
          ...(search ? { search } : {}),
          page,
          size,
        },
      }),
      transformResponse: normalizePageData,
      providesTags: [{ type: "FinancialTransaction", id: "LIST" }],
    }),

    getTransactionById: builder.query({
      query: (id) => ({
        url: `${API_ENDPOINTS.finance.transactions}/${id}`,
      }),
      transformResponse: unwrapApiEnvelope,
      providesTags: (result, error, id) => [{ type: "FinancialTransaction", id }],
    }),

    recordTransaction: builder.mutation({
      query: (body) => ({
        url: API_ENDPOINTS.finance.transactions,
        method: "POST",
        body,
      }),
      invalidatesTags: [
        { type: "FinancialTransaction", id: "LIST" },
        { type: "BankAccount", id: "LIST" },
        { type: "FinanceSummary", id: "DETAIL" },
        { type: "ProfitLoss", id: "DETAIL" },
        { type: "CashBook", id: "LIST" },
        { type: "PartyStatement", id: "DETAIL" },
      ],
    }),

    cancelTransaction: builder.mutation({
      query: (id) => ({
        url: `${API_ENDPOINTS.finance.transactions}/${id}/cancel`,
        method: "POST",
      }),
      invalidatesTags: [
        { type: "FinancialTransaction", id: "LIST" },
        { type: "BankAccount", id: "LIST" },
        { type: "FinanceSummary", id: "DETAIL" },
        { type: "ProfitLoss", id: "DETAIL" },
        { type: "CashBook", id: "LIST" },
        { type: "PartyStatement", id: "DETAIL" },
      ],
    }),

    // Financial Reports & Ledgers
    getFinanceSummary: builder.query({
      query: ({ companyId, startDate, endDate } = {}) => ({
        url: API_ENDPOINTS.finance.summary,
        params: {
          companyId,
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {}),
        },
      }),
      transformResponse: unwrapApiEnvelope,
      providesTags: [{ type: "FinanceSummary", id: "DETAIL" }],
    }),

    getProfitLoss: builder.query({
      query: ({ companyId, startDate, endDate } = {}) => ({
        url: API_ENDPOINTS.finance.profitLoss,
        params: {
          companyId,
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {}),
        },
      }),
      transformResponse: unwrapApiEnvelope,
      providesTags: [{ type: "ProfitLoss", id: "DETAIL" }],
    }),

    getCashBankBook: builder.query({
      query: ({ companyId, accountId, startDate, endDate } = {}) => ({
        url: API_ENDPOINTS.finance.cashBook,
        params: {
          companyId,
          accountId,
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {}),
        },
      }),
      transformResponse: unwrapApiEnvelope,
      providesTags: [{ type: "CashBook", id: "LIST" }],
    }),

    getPartyStatement: builder.query({
      query: ({ companyId, partyId, startDate, endDate } = {}) => ({
        url: API_ENDPOINTS.finance.partyStatement,
        params: {
          companyId,
          partyId,
          ...(startDate ? { startDate } : {}),
          ...(endDate ? { endDate } : {}),
        },
      }),
      transformResponse: unwrapApiEnvelope,
      providesTags: [{ type: "PartyStatement", id: "DETAIL" }],
    }),

    getYearlyAnalytics: builder.query({
      query: ({ companyId, year } = {}) => ({
        url: API_ENDPOINTS.finance.yearlyAnalytics,
        params: {
          companyId,
          ...(year ? { year } : {}),
        },
      }),
      transformResponse: unwrapApiEnvelope,
      providesTags: [{ type: "ProfitLoss", id: "ANALYTICS" }],
    }),
  }),
});

export const {
  useGetBankAccountsQuery,
  useCreateBankAccountMutation,
  useUpdateBankAccountMutation,
  useGetExpenseCategoriesQuery,
  useCreateExpenseCategoryMutation,
  useGetTransactionsQuery,
  useGetTransactionByIdQuery,
  useRecordTransactionMutation,
  useCancelTransactionMutation,
  useGetFinanceSummaryQuery,
  useGetProfitLossQuery,
  useGetCashBankBookQuery,
  useGetPartyStatementQuery,
  useGetYearlyAnalyticsQuery,
} = financeApi;
