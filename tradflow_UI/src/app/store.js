import { configureStore } from "@reduxjs/toolkit";
import authReducer from "../features/auth/authSlice";
import companyReducer from "../features/companies/companySlice";
import { authApi } from "../features/auth/authApi";
import { usersApi } from "../features/users/usersApi";
import { accessApi } from "../features/access/accessApi";
import { companiesApi } from "../features/companies/companiesApi";
import { productsApi } from "../features/products/productsApi";
import { purchasesApi } from "../features/purchases/purchasesApi";
import { salesApi } from "../features/sales/salesApi";
import { stockApi } from "../features/stock/stockApi";
import { financeApi } from "../features/finance/financeApi";
import { dashboardApi } from "../features/dashboard/dashboardApi";
import { reportsApi } from "../features/reports/reportsApi";
import { settingsApi } from "../features/settings/settingsApi";

export const store = configureStore({
  reducer: {
    auth: authReducer,
    company: companyReducer,
    [authApi.reducerPath]: authApi.reducer,
    [usersApi.reducerPath]: usersApi.reducer,
    [accessApi.reducerPath]: accessApi.reducer,
    [companiesApi.reducerPath]: companiesApi.reducer,
    [productsApi.reducerPath]: productsApi.reducer,
    [purchasesApi.reducerPath]: purchasesApi.reducer,
    [salesApi.reducerPath]: salesApi.reducer,
    [stockApi.reducerPath]: stockApi.reducer,
    [financeApi.reducerPath]: financeApi.reducer,
    [dashboardApi.reducerPath]: dashboardApi.reducer,
    [reportsApi.reducerPath]: reportsApi.reducer,
    [settingsApi.reducerPath]: settingsApi.reducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware().concat(
      authApi.middleware,
      usersApi.middleware,
      accessApi.middleware,
      companiesApi.middleware,
      productsApi.middleware,
      purchasesApi.middleware,
      salesApi.middleware,
      stockApi.middleware,
      financeApi.middleware,
      dashboardApi.middleware,
      reportsApi.middleware,
      settingsApi.middleware
    ),
});
