import React, { useState } from "react";
import { useActiveCompany } from "../../../hooks/useActiveCompany";
import {
  useGetFinanceSummaryQuery,
  useGetBankAccountsQuery,
  useGetTransactionsQuery,
  useCancelTransactionMutation,
  useGetCashBankBookQuery,
  useGetPartyStatementQuery,
  useGetProfitLossQuery,
  useGetYearlyAnalyticsQuery,
} from "../financeApi";
import { useGetPartiesQuery } from "../../purchases/purchasesApi";
import BankAccountDialog from "../components/BankAccountDialog";
import TransactionDialog from "../components/TransactionDialog";
import TransactionViewDialog from "../components/TransactionViewDialog";
import FinancePagination from "../components/FinancePagination";
import "../finance.css";

const toLocalYMD = (d) => {
  const yr = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${yr}-${mo}-${day}`;
};

export default function FinancePage() {
  const { activeCompany } = useActiveCompany();
  const companyId = activeCompany?.id;
  const now = new Date();
  const monthStartYMD = toLocalYMD(new Date(now.getFullYear(), now.getMonth(), 1));
  const monthEndYMD = toLocalYMD(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  const threeMonthsAgoYMD = toLocalYMD(new Date(now.getFullYear(), now.getMonth() - 2, 1));

  // Active Tab
  const [activeTab, setActiveTab] = useState("TRANSACTIONS"); // TRANSACTIONS, ACCOUNTS, CASH_BOOK, PARTY_STATEMENTS, PROFIT_LOSS

  // Dialog states
  const [isRecordModalOpen, setIsRecordModalOpen] = useState(false);
  const [recordInitialType, setRecordInitialType] = useState("RECEIPT");
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [accountToEdit, setAccountToEdit] = useState(null);
  const [viewTransaction, setViewTransaction] = useState(null);

  // Filters for Transactions Tab
  const [txnTypeFilter, setTxnTypeFilter] = useState("");
  const [txnSearch, setTxnSearch] = useState("");
  const [txnPage, setTxnPage] = useState(1);
  const [txnPageSize, setTxnPageSize] = useState(25);

  // Filters for Bank & Cash Accounts Tab
  const [accountsPage, setAccountsPage] = useState(1);
  const [accountsPageSize, setAccountsPageSize] = useState(25);

  // Filters for Cash/Bank Book Tab
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [cashBookStartDate, setCashBookStartDate] = useState(monthStartYMD);
  const [cashBookEndDate, setCashBookEndDate] = useState(monthEndYMD);
  const [cashBookPage, setCashBookPage] = useState(1);
  const [cashBookPageSize, setCashBookPageSize] = useState(25);

  // Filters for Party Statement Tab
  const [statementPartyType, setStatementPartyType] = useState("CUSTOMER");
  const [statementPartyId, setStatementPartyId] = useState("");
  const [statementStartDate, setStatementStartDate] = useState(threeMonthsAgoYMD);
  const [statementEndDate, setStatementEndDate] = useState(monthEndYMD);
  const [statementPage, setStatementPage] = useState(1);
  const [statementPageSize, setStatementPageSize] = useState(25);

  // Filters for P&L Tab
  const [plViewMode, setPlViewMode] = useState("YEARLY"); // "YEARLY" or "CUSTOM_PERIOD"
  const [analyticsYear, setAnalyticsYear] = useState(now.getFullYear());
  const [plStartDate, setPlStartDate] = useState(monthStartYMD);
  const [plEndDate, setPlEndDate] = useState(monthEndYMD);
  const [plPage, setPlPage] = useState(1);
  const [plPageSize, setPlPageSize] = useState(25);

  // Queries
  const { data: summary } = useGetFinanceSummaryQuery({ companyId }, { skip: !companyId });
  const { data: rawAccounts = [] } = useGetBankAccountsQuery(companyId, { skip: !companyId });
  const accounts = Array.isArray(rawAccounts) ? rawAccounts : Array.isArray(rawAccounts?.records) ? rawAccounts.records : [];

  const { data: transactionsData, isLoading: isTxnLoading } = useGetTransactionsQuery(
    {
      companyId,
      transactionType: txnTypeFilter,
      search: txnSearch.trim(),
      page: txnPage - 1,
      size: txnPageSize,
    },
    { skip: !companyId || activeTab !== "TRANSACTIONS" }
  );

  const [cancelTransaction] = useCancelTransactionMutation();

  // Queries for Cash Book
  const defaultAccount = accounts.find((a) => a.isDefault) || accounts[0];
  const effectiveAccountId = selectedAccountId || (defaultAccount ? defaultAccount.id : "");
  const { data: cashBook, isLoading: isCashBookLoading, error: cashBookError } = useGetCashBankBookQuery(
    {
      companyId,
      accountId: effectiveAccountId,
      startDate: cashBookStartDate,
      endDate: cashBookEndDate,
    },
    { skip: !companyId || activeTab !== "CASH_BOOK" || !effectiveAccountId }
  );

  // Queries for Party Statements
  const { data: partiesList = [] } = useGetPartiesQuery(
    { companyId, type: statementPartyType },
    { skip: !companyId || activeTab !== "PARTY_STATEMENTS" }
  );

  const effectivePartyId = statementPartyId || (partiesList.length > 0 ? partiesList[0].id : "");
  const { data: partyStatement, isLoading: isStatementLoading } = useGetPartyStatementQuery(
    {
      companyId,
      partyId: effectivePartyId,
      startDate: statementStartDate,
      endDate: statementEndDate,
    },
    { skip: !companyId || activeTab !== "PARTY_STATEMENTS" || !effectivePartyId }
  );

  // Queries for Profit & Loss
  const { data: plReport, isLoading: isPlLoading } = useGetProfitLossQuery(
    {
      companyId,
      startDate: plStartDate,
      endDate: plEndDate,
    },
    { skip: !companyId || activeTab !== "PROFIT_LOSS" || plViewMode !== "CUSTOM_PERIOD" }
  );

  const { data: yearlyAnalytics, isLoading: isYearlyLoading } = useGetYearlyAnalyticsQuery(
    {
      companyId,
      year: analyticsYear,
    },
    { skip: !companyId || activeTab !== "PROFIT_LOSS" || plViewMode !== "YEARLY" }
  );

  // Client-side paginated slices matching Stock & Inventory defaults
  const paginateList = (list, page, pageSize) => {
    const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
    const safePage = Math.min(page, totalPages);
    const start = (safePage - 1) * pageSize;
    return list.slice(start, start + pageSize);
  };

  const paginatedAccounts = paginateList(accounts, accountsPage, accountsPageSize);
  const cashBookEntries = cashBook?.entries || [];
  const paginatedCashBookEntries = paginateList(cashBookEntries, cashBookPage, cashBookPageSize);
  const statementEntries = partyStatement?.entries || [];
  const paginatedStatementEntries = paginateList(statementEntries, statementPage, statementPageSize);
  const plExpenses = plReport?.expenseBreakdown || [];
  const paginatedPlExpenses = paginateList(plExpenses, plPage, plPageSize);

  const handleOpenRecord = (type = "RECEIPT") => {
    setRecordInitialType(type);
    setIsRecordModalOpen(true);
  };

  const handleCancelTxn = async (txn) => {
    if (window.confirm(`Cancel voucher ${txn.voucherNumber}? This will reverse the balances.`)) {
      try {
        await cancelTransaction(txn.id).unwrap();
      } catch (err) {
        alert(err?.data?.message || err?.error || "Failed to cancel transaction");
      }
    }
  };

  const formatCurrency = (val) => {
    const num = Number(val || 0);
    return `₹${num.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  if (!companyId) {
    return (
      <div style={{ padding: "1.5rem", textAlign: "center", color: "#64748b", fontSize: "0.85rem" }}>
        Please select a company to view Finance &amp; Accounts.
      </div>
    );
  }

  return (
    <div className="finance-page">
      {/* 1. Executive Header Banner (38px Compact Height) */}
      <div className="finance-header-banner">
        <div className="finance-header-banner__left">
          <div className="finance-header-title-row">
            <span className="finance-header-chip">
              <span className="live-dot" />
              <span>TREASURY &amp; LEDGER</span>
            </span>
            <h1 className="finance-header-banner__title">Finance &amp; Accounts Management</h1>
          </div>
        </div>

        <div className="finance-header-banner__actions">
          <button
            type="button"
            className="btn-fin-action btn-fin-action--receipt"
            onClick={() => handleOpenRecord("RECEIPT")}
            title="Receive money from customer"
          >
            <span>📥</span>
            <span>+ Receive Payment</span>
          </button>
          <button
            type="button"
            className="btn-fin-action btn-fin-action--payment"
            onClick={() => handleOpenRecord("PAYMENT")}
            title="Pay supplier or vendor"
          >
            <span>📤</span>
            <span>- Pay Supplier</span>
          </button>
          <button
            type="button"
            className="btn-fin-action btn-fin-action--expense"
            onClick={() => handleOpenRecord("EXPENSE")}
            title="Record direct operating expense"
          >
            <span>💸</span>
            <span>Record Expense</span>
          </button>
          <button
            type="button"
            className="btn-fin-action btn-fin-action--contra"
            onClick={() => handleOpenRecord("CONTRA")}
            title="Transfer between own accounts"
          >
            <span>🔄</span>
            <span>Contra Transfer</span>
          </button>
        </div>
      </div>

      {/* 2. Compact 38px KPI Ribbon Grid */}
      <div className="finance-kpi-grid">
        <div className="finance-kpi-card finance-kpi-card--blue">
          <div className="kpi-top">
            <span className="kpi-title">Liquid Funds</span>
            <span className="kpi-badge kpi-badge--blue">{accounts.length} A/Cs</span>
          </div>
          <div className="kpi-bottom-row">
            <span className="kpi-value">{formatCurrency(summary?.totalLiquidBalance)}</span>
            <span className="kpi-meta-inline">Bank &amp; Cash</span>
          </div>
        </div>

        <div className="finance-kpi-card finance-kpi-card--emerald">
          <div className="kpi-top">
            <span className="kpi-title">Receivables</span>
            <span className="kpi-badge kpi-badge--emerald">Customers</span>
          </div>
          <div className="kpi-bottom-row">
            <span className="kpi-value text-emerald" style={{ color: "#059669" }}>
              {formatCurrency(summary?.totalReceivables)}
            </span>
            <span className="kpi-meta-inline">Due In</span>
          </div>
        </div>

        <div className="finance-kpi-card finance-kpi-card--amber">
          <div className="kpi-top">
            <span className="kpi-title">Payables</span>
            <span className="kpi-badge kpi-badge--amber">Suppliers</span>
          </div>
          <div className="kpi-bottom-row">
            <span className="kpi-value text-amber" style={{ color: "#ea580c" }}>
              {formatCurrency(summary?.totalPayables)}
            </span>
            <span className="kpi-meta-inline">Due Out</span>
          </div>
        </div>

        <div className="finance-kpi-card finance-kpi-card--rose">
          <div className="kpi-top">
            <span className="kpi-title">Operating Expenses</span>
            <span className="kpi-badge kpi-badge--rose">This Month</span>
          </div>
          <div className="kpi-bottom-row">
            <span className="kpi-value text-rose" style={{ color: "#dc2626" }}>
              {formatCurrency(summary?.totalPeriodExpenses)}
            </span>
            <span className="kpi-meta-inline">Expenses</span>
          </div>
        </div>

        <div className="finance-kpi-card finance-kpi-card--purple">
          <div className="kpi-top">
            <span className="kpi-title">Net Cash Flow</span>
            <span className="kpi-badge kpi-badge--purple">In vs Out</span>
          </div>
          <div className="kpi-bottom-row">
            <span
              className="kpi-value"
              style={{
                color: Number(summary?.netPeriodCashFlow || 0) >= 0 ? "#059669" : "#dc2626",
              }}
            >
              {formatCurrency(summary?.netPeriodCashFlow)}
            </span>
            <span className="kpi-meta-inline">Net Inflow</span>
          </div>
        </div>
      </div>

      {/* 3. Compact Segmented Toolbar & Tabs (32px Height) */}
      <div className="finance-toolbar-box">
        <div className="finance-tabs-segmented">
          <button
            type="button"
            className={`finance-tab-segment ${activeTab === "TRANSACTIONS" ? "active" : ""}`}
            onClick={() => setActiveTab("TRANSACTIONS")}
          >
            📑 Vouchers ({transactionsData?.totalCount || 0})
          </button>
          <button
            type="button"
            className={`finance-tab-segment ${activeTab === "ACCOUNTS" ? "active" : ""}`}
            onClick={() => setActiveTab("ACCOUNTS")}
          >
            🏦 Accounts ({accounts.length})
          </button>
          <button
            type="button"
            className={`finance-tab-segment ${activeTab === "CASH_BOOK" ? "active" : ""}`}
            onClick={() => setActiveTab("CASH_BOOK")}
          >
            📖 Cash / Bank Book
          </button>
          <button
            type="button"
            className={`finance-tab-segment ${activeTab === "PARTY_STATEMENTS" ? "active" : ""}`}
            onClick={() => setActiveTab("PARTY_STATEMENTS")}
          >
            👥 Party Ledgers (Customers &amp; Suppliers)
          </button>
          <button
            type="button"
            className={`finance-tab-segment ${activeTab === "PROFIT_LOSS" ? "active" : ""}`}
            onClick={() => setActiveTab("PROFIT_LOSS")}
          >
            📊 Profit &amp; Loss &amp; Analytics
          </button>
        </div>

        {/* Tab specific inline controls */}
        {activeTab === "TRANSACTIONS" && (
          <div className="finance-filters-row">
            <input
              type="text"
              className="finance-input"
              placeholder="Search voucher, party, notes..."
              value={txnSearch}
              onChange={(e) => {
                setTxnSearch(e.target.value);
                setTxnPage(1);
              }}
              style={{ width: "190px" }}
            />
            <select
              className="finance-select"
              value={txnTypeFilter}
              onChange={(e) => {
                setTxnTypeFilter(e.target.value);
                setTxnPage(1);
              }}
            >
              <option value="">All Types</option>
              <option value="RECEIPT">Customer Receipt</option>
              <option value="PAYMENT">Supplier Payment</option>
              <option value="EXPENSE">Direct Expense</option>
              <option value="CONTRA">Contra Transfer</option>
            </select>
          </div>
        )}

        {activeTab === "ACCOUNTS" && (
          <button
            type="button"
            className="finance-btn finance-btn--primary finance-btn--sm"
            onClick={() => {
              setAccountToEdit(null);
              setIsAccountModalOpen(true);
            }}
          >
            + Add Bank / Cash Account
          </button>
        )}

        {activeTab === "CASH_BOOK" && (
          <div className="finance-filters-row">
            <select
              className="finance-select"
              value={effectiveAccountId}
              onChange={(e) => {
                setSelectedAccountId(e.target.value);
                setCashBookPage(1);
              }}
              style={{ maxWidth: "160px" }}
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.accountName} ({a.accountType})
                </option>
              ))}
            </select>
            <input
              type="date"
              className="finance-input"
              value={cashBookStartDate}
              onChange={(e) => {
                setCashBookStartDate(e.target.value);
                setCashBookPage(1);
              }}
            />
            <input
              type="date"
              className="finance-input"
              value={cashBookEndDate}
              onChange={(e) => {
                setCashBookEndDate(e.target.value);
                setCashBookPage(1);
              }}
            />
            <button
              type="button"
              className="finance-btn finance-btn--secondary finance-btn--sm"
              onClick={() => window.print()}
            >
              🖨️ Print
            </button>
          </div>
        )}

        {activeTab === "PARTY_STATEMENTS" && (
          <div className="finance-filters-row">
            <select
              className="finance-select"
              value={statementPartyType}
              onChange={(e) => {
                setStatementPartyType(e.target.value);
                setStatementPartyId("");
                setStatementPage(1);
              }}
              style={{ fontWeight: 700 }}
            >
              <option value="CUSTOMER">👤 Customer Ledgers (Debtors)</option>
              <option value="SUPPLIER">🏭 Supplier Ledgers (Creditors)</option>
            </select>
            <select
              className="finance-select"
              value={effectivePartyId}
              onChange={(e) => {
                setStatementPartyId(e.target.value);
                setStatementPage(1);
              }}
              style={{ maxWidth: "220px", fontWeight: 600 }}
            >
              {partiesList.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.partyName} {p.gstin ? `(${p.gstin})` : ""}
                </option>
              ))}
            </select>
            <input
              type="date"
              className="finance-input"
              value={statementStartDate}
              onChange={(e) => {
                setStatementStartDate(e.target.value);
                setStatementPage(1);
              }}
            />
            <input
              type="date"
              className="finance-input"
              value={statementEndDate}
              onChange={(e) => {
                setStatementEndDate(e.target.value);
                setStatementPage(1);
              }}
            />
            <button
              type="button"
              className="finance-btn finance-btn--secondary finance-btn--sm"
              onClick={() => window.print()}
            >
              🖨️ Print Ledger
            </button>
          </div>
        )}

        {activeTab === "PROFIT_LOSS" && (
          <div className="finance-filters-row">
            <input
              type="date"
              className="finance-input"
              value={plStartDate}
              onChange={(e) => {
                setPlStartDate(e.target.value);
                setPlPage(1);
              }}
            />
            <input
              type="date"
              className="finance-input"
              value={plEndDate}
              onChange={(e) => {
                setPlEndDate(e.target.value);
                setPlPage(1);
              }}
            />
            <button
              type="button"
              className="finance-btn finance-btn--secondary finance-btn--sm"
              onClick={() => window.print()}
            >
              🖨️ Print P&amp;L
            </button>
          </div>
        )}
      </div>

      {/* 4. Main Height-Filling Content Table Cards (Zero Whitespace) */}

      {/* TAB 1: TRANSACTIONS TABLE */}
      {activeTab === "TRANSACTIONS" && (
        <div className="finance-table-card">
          <div className="table-responsive">
            <table className="finance-grid-table">
              <thead>
                <tr>
                  <th style={{ width: "85px" }}>Date</th>
                  <th style={{ width: "115px" }}>Voucher #</th>
                  <th style={{ width: "80px" }}>Type</th>
                  <th>Particulars / Party / Category</th>
                  <th>Account / Method</th>
                  <th style={{ width: "120px" }}>Linked Invoice</th>
                  <th className="finance-text-right" style={{ width: "105px" }}>Amount (₹)</th>
                  <th className="finance-text-center" style={{ width: "80px" }}>Status</th>
                  <th className="finance-text-center" style={{ width: "110px" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {isTxnLoading ? (
                  <tr>
                    <td colSpan="9" style={{ textAlign: "center", padding: "1.5rem" }}>
                      Loading transactions...
                    </td>
                  </tr>
                ) : (transactionsData?.records || []).length === 0 ? (
                  <tr>
                    <td colSpan="9" style={{ textAlign: "center", padding: "1.5rem", color: "#64748b" }}>
                      No financial transactions found. Click above to record a payment or receipt.
                    </td>
                  </tr>
                ) : (
                  transactionsData.records.map((txn) => (
                    <tr key={txn.id}>
                      <td style={{ whiteSpace: "nowrap" }}>{txn.transactionDate}</td>
                      <td style={{ fontWeight: 700, color: "#1e293b" }}>{txn.voucherNumber}</td>
                      <td>
                        <span className={`badge-txn badge-txn--${txn.transactionType.toLowerCase()}`}>
                          {txn.transactionType}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600 }}>
                          {txn.partyName || txn.expenseCategoryName || (txn.transactionType === "CONTRA" ? "Internal Transfer" : "-")}
                        </div>
                        {txn.notes && (
                          <div style={{ fontSize: "0.66rem", color: "#64748b" }}>{txn.notes}</div>
                        )}
                      </td>
                      <td>
                        <div>
                          {txn.transactionType === "RECEIPT"
                            ? `→ ${txn.toAccountName || "Bank"}`
                            : txn.transactionType === "PAYMENT" || txn.transactionType === "EXPENSE"
                            ? `← ${txn.fromAccountName || "Bank"}`
                            : `${txn.fromAccountName} → ${txn.toAccountName}`}
                        </div>
                        <div style={{ fontSize: "0.66rem", color: "#64748b" }}>
                          {txn.paymentMode?.replace("_", " ")} {txn.referenceNumber ? `(${txn.referenceNumber})` : ""}
                        </div>
                      </td>
                      <td>
                        {txn.referenceInvoiceNumber ? (
                          <span style={{ fontSize: "0.7rem", background: "#f1f5f9", padding: "0.1rem 0.35rem", borderRadius: "3px" }}>
                            {txn.referenceInvoiceType} #{txn.referenceInvoiceNumber}
                          </span>
                        ) : (
                          <span style={{ color: "#94a3b8" }}>—</span>
                        )}
                      </td>
                      <td className="finance-text-right" style={{ fontWeight: 800 }}>
                        {formatCurrency(txn.amount)}
                      </td>
                      <td className="finance-text-center">
                        <span className={`badge-status--${txn.status.toLowerCase()}`}>{txn.status}</span>
                      </td>
                      <td className="finance-text-center" style={{ whiteSpace: "nowrap" }}>
                        <button
                          type="button"
                          className="finance-btn finance-btn--secondary finance-btn--sm"
                          style={{ marginRight: "0.25rem" }}
                          onClick={() => setViewTransaction(txn)}
                        >
                          👁️ View
                        </button>
                        {txn.status === "COMPLETED" && (
                          <button
                            type="button"
                            className="finance-btn finance-btn--danger finance-btn--sm"
                            onClick={() => handleCancelTxn(txn)}
                          >
                            ✕ Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Integrated Stock-Style Pagination Footer */}
          <FinancePagination
            currentPage={txnPage}
            totalCount={transactionsData?.totalCount || 0}
            pageSize={txnPageSize}
            onPageChange={setTxnPage}
            onPageSizeChange={setTxnPageSize}
            itemLabel="transactions"
          />
        </div>
      )}

      {/* TAB 2: BANK & CASH ACCOUNTS */}
      {activeTab === "ACCOUNTS" && (
        <div className="finance-table-card">
          <div className="finance-accounts-scroll">
            <div className="finance-accounts-grid">
              {paginatedAccounts.map((acc) => (
                <div key={acc.id} className={`account-card ${acc.isDefault ? "account-card--default" : ""}`}>
                  <div>
                    <div className="account-card-header">
                      <div>
                        <div className="account-card-name">{acc.accountName}</div>
                        {acc.bankName && (
                          <div style={{ fontSize: "0.68rem", color: "#64748b" }}>{acc.bankName}</div>
                        )}
                      </div>
                      <div style={{ display: "flex", gap: "0.25rem", alignItems: "center" }}>
                        <span className="account-card-type">{acc.accountType}</span>
                        {acc.isDefault && (
                          <span style={{ fontSize: "0.6rem", background: "#dbeafe", color: "#1d4ed8", padding: "0.08rem 0.3rem", borderRadius: "3px", fontWeight: 700 }}>
                            DEFAULT
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="account-card-balance">
                      <div className="account-card-balance-lbl">Current Balance</div>
                      <div className="account-card-balance-amt">{formatCurrency(acc.currentBalance)}</div>
                    </div>

                    {acc.accountType !== "CASH" && (
                      <div className="account-card-details">
                        {acc.accountNumber && (
                          <div>
                            <strong>A/C:</strong> {acc.accountNumber}
                          </div>
                        )}
                        {acc.ifscCode && (
                          <div>
                            <strong>IFSC:</strong> {acc.ifscCode}
                          </div>
                        )}
                        {acc.branchName && (
                          <div>
                            <strong>Branch:</strong> {acc.branchName}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderTop: "1px solid #f1f5f9", paddingTop: "0.35rem", gap: "6px" }}>
                    <div style={{ fontSize: "0.66rem", color: "#94a3b8" }}>
                      Opening: {formatCurrency(acc.openingBalance)}
                    </div>
                    <div style={{ display: "flex", gap: "4px" }}>
                      <button
                        type="button"
                        className="finance-btn finance-btn--secondary finance-btn--sm"
                        onClick={() => {
                          setSelectedAccountId(acc.id);
                          setCashBookPage(1);
                          setActiveTab("CASH_BOOK");
                        }}
                        title="View complete transaction history & ledger for this account"
                      >
                        📖 History
                      </button>
                      <button
                        type="button"
                        className="finance-btn finance-btn--secondary finance-btn--sm"
                        onClick={() => {
                          setAccountToEdit(acc);
                          setIsAccountModalOpen(true);
                        }}
                        title="Edit account details or opening balance"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <FinancePagination
            currentPage={accountsPage}
            totalCount={accounts.length}
            pageSize={accountsPageSize}
            onPageChange={setAccountsPage}
            onPageSizeChange={setAccountsPageSize}
            itemLabel="accounts"
          />
        </div>
      )}

      {/* TAB 3: CASH / BANK BOOK LEDGER */}
      {activeTab === "CASH_BOOK" && (
        <div className="finance-table-card">
          {/* Micro Stat Header */}
          <div className="pl-card-summary">
            <div className="pl-stat-box">
              <span className="pl-stat-lbl">Opening Balance</span>
              <span className="pl-stat-val">{formatCurrency(cashBook?.openingBalance)}</span>
            </div>
            <div className="pl-stat-box">
              <span className="pl-stat-lbl">Total Inflow (Debits)</span>
              <span className="pl-stat-val pl-stat-val--positive">{formatCurrency(cashBook?.totalDebits)}</span>
            </div>
            <div className="pl-stat-box">
              <span className="pl-stat-lbl">Total Outflow (Credits)</span>
              <span className="pl-stat-val pl-stat-val--negative">{formatCurrency(cashBook?.totalCredits)}</span>
            </div>
            <div className="pl-stat-box" style={{ background: "#f0fdf4", borderColor: "#bbf7d0" }}>
              <span className="pl-stat-lbl" style={{ color: "#166534" }}>Closing Balance</span>
              <span className="pl-stat-val" style={{ color: "#166534" }}>{formatCurrency(cashBook?.closingBalance)}</span>
            </div>
            <div className="pl-stat-box">
              <span className="pl-stat-lbl">Account Selected</span>
              <span className="pl-stat-val" style={{ fontSize: "0.78rem" }}>{cashBook?.accountName || "Bank"}</span>
            </div>
          </div>

          <div className="table-responsive">
            <table className="finance-grid-table">
              <thead>
                <tr>
                  <th style={{ width: "85px" }}>Date</th>
                  <th style={{ width: "115px" }}>Voucher #</th>
                  <th style={{ width: "80px" }}>Type</th>
                  <th>Particulars / Details</th>
                  <th>Ref # / Mode</th>
                  <th className="finance-text-right" style={{ width: "105px", color: "#059669" }}>Debit (Inflow)</th>
                  <th className="finance-text-right" style={{ width: "105px", color: "#dc2626" }}>Credit (Outflow)</th>
                  <th className="finance-text-right" style={{ width: "110px" }}>Running Balance</th>
                </tr>
              </thead>
              <tbody>
                {cashBookError ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: "center", padding: "1.5rem", color: "#dc2626" }}>
                      {cashBookError?.data?.message || cashBookError?.error || "Failed to load Cash / Bank Book."}
                    </td>
                  </tr>
                ) : isCashBookLoading ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: "center", padding: "1.5rem" }}>
                      Loading ledger entries...
                    </td>
                  </tr>
                ) : cashBookEntries.length === 0 ? (
                  <tr>
                    <td colSpan="8" style={{ textAlign: "center", padding: "1.5rem", color: "#64748b" }}>
                      No ledger entries found for this account in the selected date period.
                    </td>
                  </tr>
                ) : (
                  paginatedCashBookEntries.map((entry, idx) => (
                    <tr key={idx}>
                      <td style={{ whiteSpace: "nowrap" }}>{entry.date}</td>
                      <td style={{ fontWeight: 700 }}>{entry.voucherNumber}</td>
                      <td>
                        <span className={`badge-txn badge-txn--${entry.transactionType.toLowerCase()}`}>
                          {entry.transactionType}
                        </span>
                      </td>
                      <td style={{ fontWeight: 500 }}>{entry.particulars}</td>
                      <td style={{ fontSize: "0.68rem", color: "#64748b" }}>
                        {entry.paymentMode?.replace("_", " ")} {entry.referenceNumber ? `• ${entry.referenceNumber}` : ""}
                      </td>
                      <td className="finance-text-right" style={{ color: Number(entry.debit) > 0 ? "#059669" : "#94a3b8", fontWeight: Number(entry.debit) > 0 ? 700 : 400 }}>
                        {Number(entry.debit) > 0 ? formatCurrency(entry.debit) : "—"}
                      </td>
                      <td className="finance-text-right" style={{ color: Number(entry.credit) > 0 ? "#dc2626" : "#94a3b8", fontWeight: Number(entry.credit) > 0 ? 700 : 400 }}>
                        {Number(entry.credit) > 0 ? formatCurrency(entry.credit) : "—"}
                      </td>
                      <td className="finance-text-right" style={{ fontWeight: 800 }}>
                        {formatCurrency(entry.runningBalance)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <FinancePagination
            currentPage={cashBookPage}
            totalCount={cashBookEntries.length}
            pageSize={cashBookPageSize}
            onPageChange={setCashBookPage}
            onPageSizeChange={setCashBookPageSize}
            itemLabel="entries"
          />
        </div>
      )}

      {/* TAB 4: PARTY LEDGER STATEMENTS */}
      {activeTab === "PARTY_STATEMENTS" && (
        <div className="finance-table-card">
          {/* Dual Category Segmented Selector */}
          <div className="party-ledger-type-selector">
            <button
              type="button"
              className={`party-ledger-type-btn ${statementPartyType === "CUSTOMER" ? "party-ledger-type-btn--active" : ""}`}
              onClick={() => {
                setStatementPartyType("CUSTOMER");
                setStatementPartyId("");
                setStatementPage(1);
              }}
            >
              <span>👤 Customer Ledgers (Sundry Debtors)</span>
            </button>
            <button
              type="button"
              className={`party-ledger-type-btn ${statementPartyType === "SUPPLIER" ? "party-ledger-type-btn--active" : ""}`}
              onClick={() => {
                setStatementPartyType("SUPPLIER");
                setStatementPartyId("");
                setStatementPage(1);
              }}
            >
              <span>🏭 Supplier Ledgers (Sundry Creditors)</span>
            </button>
          </div>

          <div className="party-stat-bar">
            <div>
              <span style={{ fontWeight: 800, fontSize: "0.88rem", color: "#0f172a" }}>
                {partyStatement?.partyName || (statementPartyType === "CUSTOMER" ? "Customer Ledger" : "Supplier Ledger")}
              </span>
              <span className={`party-type-badge party-type-badge--${statementPartyType.toLowerCase()}`}>
                {statementPartyType === "CUSTOMER" ? "Customer (Debtor)" : "Supplier (Creditor)"}
              </span>
              <span style={{ fontSize: "0.7rem", color: "#64748b", marginLeft: "0.5rem" }}>
                {partyStatement?.phone ? `Tel: ${partyStatement.phone} • ` : ""}
                {partyStatement?.gstin ? `GSTIN: ${partyStatement.gstin}` : ""}
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <span style={{ fontSize: "0.68rem", color: "#64748b", textTransform: "uppercase", fontWeight: 700 }}>
                {statementPartyType === "CUSTOMER"
                  ? (Number(partyStatement?.netBalance || 0) >= 0 ? "Net Due (Receivable):" : "Advance Received:")
                  : (Number(partyStatement?.netBalance || 0) <= 0 ? "Net Due (Payable):" : "Advance Paid:")}
              </span>
              <span style={{ fontSize: "0.98rem", fontWeight: 800, color: (statementPartyType === "CUSTOMER" ? Number(partyStatement?.netBalance || 0) >= 0 : Number(partyStatement?.netBalance || 0) <= 0) ? "#dc2626" : "#059669" }}>
                {formatCurrency(Math.abs(Number(partyStatement?.netBalance || 0)))}
              </span>
            </div>
          </div>

          <div className="table-responsive">
            <table className="finance-grid-table">
              <thead>
                <tr>
                  <th style={{ width: "85px" }}>Date</th>
                  <th style={{ width: "90px" }}>Entry Type</th>
                  <th style={{ width: "120px" }}>Reference #</th>
                  <th>Description</th>
                  <th className="finance-text-right" style={{ width: "105px" }}>Debit (+)</th>
                  <th className="finance-text-right" style={{ width: "105px" }}>Credit (-)</th>
                  <th className="finance-text-right" style={{ width: "110px" }}>Running Balance</th>
                </tr>
              </thead>
              <tbody>
                {isStatementLoading ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: "center", padding: "1.5rem" }}>
                      Generating party statement...
                    </td>
                  </tr>
                ) : statementEntries.length === 0 ? (
                  <tr>
                    <td colSpan="7" style={{ textAlign: "center", padding: "1.5rem", color: "#64748b" }}>
                      No transactions or invoices found for this party in the specified date range.
                    </td>
                  </tr>
                ) : (
                  paginatedStatementEntries.map((e, idx) => (
                    <tr key={idx}>
                      <td style={{ whiteSpace: "nowrap" }}>{e.date}</td>
                      <td>
                        <span className={`badge-txn badge-txn--${e.entryType.toLowerCase()}`}>
                          {e.entryType}
                        </span>
                      </td>
                      <td style={{ fontWeight: 700 }}>{e.referenceNumber}</td>
                      <td>{e.description}</td>
                      <td className="finance-text-right" style={{ color: Number(e.debit) > 0 ? "#059669" : "#94a3b8", fontWeight: Number(e.debit) > 0 ? 600 : 400 }}>
                        {Number(e.debit) > 0 ? formatCurrency(e.debit) : "—"}
                      </td>
                      <td className="finance-text-right" style={{ color: Number(e.credit) > 0 ? "#dc2626" : "#94a3b8", fontWeight: Number(e.credit) > 0 ? 600 : 400 }}>
                        {Number(e.credit) > 0 ? formatCurrency(e.credit) : "—"}
                      </td>
                      <td className="finance-text-right" style={{ fontWeight: 800 }}>
                        {formatCurrency(e.runningBalance)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <FinancePagination
            currentPage={statementPage}
            totalCount={statementEntries.length}
            pageSize={statementPageSize}
            onPageChange={setStatementPage}
            onPageSizeChange={setStatementPageSize}
            itemLabel="entries"
          />
        </div>
      )}

      {/* TAB 5: PROFIT AND LOSS & YEARLY ANALYTICS */}
      {activeTab === "PROFIT_LOSS" && (
        <div className="finance-table-card">
          {/* Sub-view toggle: Annual Analytics vs Custom Date Range */}
          <div className="pl-subview-toggle">
            <div className="pl-subview-buttons">
              <button
                type="button"
                className={`pl-subview-btn ${plViewMode === "YEARLY" ? "pl-subview-btn--active" : ""}`}
                onClick={() => setPlViewMode("YEARLY")}
              >
                <span>📅 Annual Analytics &amp; Peak Months</span>
              </button>
              <button
                type="button"
                className={`pl-subview-btn ${plViewMode === "CUSTOM_PERIOD" ? "pl-subview-btn--active" : ""}`}
                onClick={() => setPlViewMode("CUSTOM_PERIOD")}
              >
                <span>📆 Custom Period P&amp;L</span>
              </button>
            </div>

            {plViewMode === "YEARLY" ? (
              <div className="pl-year-selector-wrap">
                <span style={{ fontSize: "0.75rem", fontWeight: 700, color: "#475569" }}>Financial Year:</span>
                <select
                  className="finance-select"
                  value={analyticsYear}
                  onChange={(e) => setAnalyticsYear(Number(e.target.value))}
                  style={{ width: "115px", fontWeight: 700 }}
                >
                  {[2027, 2026, 2025, 2024].map((y) => (
                    <option key={y} value={y}>FY {y}</option>
                  ))}
                </select>
                <button
                  type="button"
                  className="finance-btn finance-btn--secondary finance-btn--sm"
                  onClick={() => window.print()}
                >
                  🖨️ Print Report
                </button>
              </div>
            ) : (
              <div className="finance-filters-row">
                <input
                  type="date"
                  className="finance-input"
                  value={plStartDate}
                  onChange={(e) => setPlStartDate(e.target.value)}
                />
                <input
                  type="date"
                  className="finance-input"
                  value={plEndDate}
                  onChange={(e) => setPlEndDate(e.target.value)}
                />
                <button
                  type="button"
                  className="finance-btn finance-btn--secondary finance-btn--sm"
                  onClick={() => window.print()}
                >
                  🖨️ Print
                </button>
              </div>
            )}
          </div>

          {plViewMode === "YEARLY" ? (
            <div>
              {/* Top 4 Peak Analytics KPI Highlight Cards */}
              <div className="peak-metrics-grid">
                {/* 1. Peak Sales Month */}
                <div className="peak-card peak-card--sales">
                  <div className="peak-card-header">
                    <span className="peak-card-badge peak-card-badge--sales">🔥 HIGHEST SELLING MONTH</span>
                    <span className="peak-card-icon">📈</span>
                  </div>
                  <div className="peak-card-month">
                    {yearlyAnalytics?.peakSalesMonth && yearlyAnalytics.peakSalesMonth !== "None"
                      ? `${yearlyAnalytics.peakSalesMonth} ${yearlyAnalytics.year}`
                      : "No Sales Data"}
                  </div>
                  <div className="peak-card-amount">
                    {formatCurrency(yearlyAnalytics?.peakSalesAmount)}
                  </div>
                  <div className="peak-card-sub">
                    Peak outward customer sales turnover in FY {yearlyAnalytics?.year || analyticsYear}
                  </div>
                </div>

                {/* 2. Peak Purchase Month */}
                <div className="peak-card peak-card--purchase">
                  <div className="peak-card-header">
                    <span className="peak-card-badge peak-card-badge--purchase">📦 HIGHEST PURCHASE MONTH</span>
                    <span className="peak-card-icon">🛒</span>
                  </div>
                  <div className="peak-card-month">
                    {yearlyAnalytics?.peakPurchaseMonth && yearlyAnalytics.peakPurchaseMonth !== "None"
                      ? `${yearlyAnalytics.peakPurchaseMonth} ${yearlyAnalytics.year}`
                      : "No Purchase Data"}
                  </div>
                  <div className="peak-card-amount">
                    {formatCurrency(yearlyAnalytics?.peakPurchaseAmount)}
                  </div>
                  <div className="peak-card-sub">
                    Peak inward vendor procurement in FY {yearlyAnalytics?.year || analyticsYear}
                  </div>
                </div>

                {/* 3. Peak Net Profit Month */}
                <div className="peak-card peak-card--profit">
                  <div className="peak-card-header">
                    <span className="peak-card-badge peak-card-badge--profit">💎 BEST PROFIT MONTH</span>
                    <span className="peak-card-icon">💰</span>
                  </div>
                  <div className="peak-card-month">
                    {yearlyAnalytics?.peakProfitMonth && yearlyAnalytics.peakProfitMonth !== "None"
                      ? `${yearlyAnalytics.peakProfitMonth} ${yearlyAnalytics.year}`
                      : "No Profit Data"}
                  </div>
                  <div className="peak-card-amount">
                    {formatCurrency(yearlyAnalytics?.peakProfitAmount)}
                  </div>
                  <div className="peak-card-sub">
                    Highest bottom-line net margin month
                  </div>
                </div>

                {/* 4. Annual Net Margin Ratio & Turnover */}
                <div className="peak-card peak-card--summary">
                  <div className="peak-card-header">
                    <span className="peak-card-badge peak-card-badge--summary">📊 ANNUAL PROFIT RATIO</span>
                    <span className="peak-card-icon">⚖️</span>
                  </div>
                  <div className="peak-card-month" style={{ color: Number(yearlyAnalytics?.netProfitYear || 0) >= 0 ? "#166534" : "#991b1b" }}>
                    Net Margin: {yearlyAnalytics?.netProfitMarginYear || 0}%
                  </div>
                  <div className="peak-card-amount" style={{ color: Number(yearlyAnalytics?.netProfitYear || 0) >= 0 ? "#166534" : "#991b1b" }}>
                    {formatCurrency(yearlyAnalytics?.netProfitYear)}
                  </div>
                  <div className="peak-card-sub">
                    Gross Margin: {yearlyAnalytics?.grossProfitMarginYear || 0}% • Total Turnover: {formatCurrency(yearlyAnalytics?.totalSalesYear)}
                  </div>
                </div>
              </div>

              {/* 12-Month Financial Breakdown Table */}
              <div className="table-responsive" style={{ marginTop: "12px" }}>
                <table className="finance-grid-table">
                  <thead>
                    <tr>
                      <th style={{ width: "110px" }}>Month</th>
                      <th className="finance-text-right" style={{ width: "120px", color: "#0284c7" }}>Sales Turnover (₹)</th>
                      <th className="finance-text-right" style={{ width: "120px", color: "#ea580c" }}>Purchases Cost (₹)</th>
                      <th className="finance-text-right" style={{ width: "115px" }}>Gross Profit (₹)</th>
                      <th className="finance-text-right" style={{ width: "90px" }}>Gross %</th>
                      <th className="finance-text-right" style={{ width: "110px", color: "#dc2626" }}>Expenses (₹)</th>
                      <th className="finance-text-right" style={{ width: "120px", color: "#166534" }}>Net Profit (₹)</th>
                      <th className="finance-text-right" style={{ width: "85px" }}>Net %</th>
                      <th style={{ width: "170px" }}>Performance Highlights</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isYearlyLoading ? (
                      <tr>
                        <td colSpan="9" style={{ textAlign: "center", padding: "2rem" }}>
                          Aggregating 12-month financial ledger data...
                        </td>
                      </tr>
                    ) : (yearlyAnalytics?.monthlyTrends || []).length === 0 ? (
                      <tr>
                        <td colSpan="9" style={{ textAlign: "center", padding: "2rem", color: "#64748b" }}>
                          No transaction records found for FY {analyticsYear}.
                        </td>
                      </tr>
                    ) : (
                      yearlyAnalytics.monthlyTrends.map((m, idx) => {
                        const isNetPos = Number(m.netProfit || 0) >= 0;
                        const hasActivity = Number(m.salesRevenue || 0) > 0 || Number(m.purchaseCost || 0) > 0;
                        return (
                          <tr key={idx} style={{ background: m.isHighestSales && Number(m.salesRevenue) > 0 ? "#f0fdf4" : m.isHighestPurchase && Number(m.purchaseCost) > 0 ? "#fff7ed" : "transparent" }}>
                            <td style={{ fontWeight: 700, whiteSpace: "nowrap" }}>
                              {m.monthName}
                            </td>
                            <td className="finance-text-right" style={{ fontWeight: 700, color: "#0284c7" }}>
                              {formatCurrency(m.salesRevenue)}
                            </td>
                            <td className="finance-text-right" style={{ fontWeight: 700, color: "#ea580c" }}>
                              {formatCurrency(m.purchaseCost)}
                            </td>
                            <td className="finance-text-right" style={{ fontWeight: 600 }}>
                              {formatCurrency(m.grossProfit)}
                            </td>
                            <td className="finance-text-right" style={{ color: Number(m.grossProfitMargin || 0) >= 0 ? "#166534" : "#dc2626", fontWeight: 600 }}>
                              {m.grossProfitMargin}%
                            </td>
                            <td className="finance-text-right" style={{ color: "#dc2626" }}>
                              {formatCurrency(m.operatingExpenses)}
                            </td>
                            <td className="finance-text-right" style={{ fontWeight: 800, color: isNetPos ? "#166534" : "#dc2626" }}>
                              {formatCurrency(m.netProfit)}
                            </td>
                            <td className="finance-text-right" style={{ fontWeight: 700, color: isNetPos ? "#166534" : "#dc2626" }}>
                              {m.netProfitMargin}%
                            </td>
                            <td>
                              <div style={{ display: "flex", gap: "4px", flexWrap: "wrap", alignItems: "center" }}>
                                {m.isHighestSales && Number(m.salesRevenue) > 0 && (
                                  <span className="badge-highlight badge-highlight--sales">
                                    🔥 Peak Sales
                                  </span>
                                )}
                                {m.isHighestPurchase && Number(m.purchaseCost) > 0 && (
                                  <span className="badge-highlight badge-highlight--purchase">
                                    📦 Peak Purchases
                                  </span>
                                )}
                                {m.isHighestProfit && Number(m.netProfit) > 0 && (
                                  <span className="badge-highlight badge-highlight--profit">
                                    💎 Top Profit
                                  </span>
                                )}
                                {!hasActivity && (
                                  <span style={{ fontSize: "0.65rem", color: "#94a3b8" }}>—</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                  {yearlyAnalytics && (
                    <tfoot>
                      <tr style={{ background: "#f8fafc", fontWeight: 800, borderTop: "2px solid #cbd5e1" }}>
                        <td>FY {yearlyAnalytics.year} TOTAL</td>
                        <td className="finance-text-right" style={{ color: "#0284c7" }}>
                          {formatCurrency(yearlyAnalytics.totalSalesYear)}
                        </td>
                        <td className="finance-text-right" style={{ color: "#ea580c" }}>
                          {formatCurrency(yearlyAnalytics.totalPurchasesYear)}
                        </td>
                        <td className="finance-text-right">
                          {formatCurrency(yearlyAnalytics.grossProfitYear)}
                        </td>
                        <td className="finance-text-right" style={{ color: "#166534" }}>
                          {yearlyAnalytics.grossProfitMarginYear}%
                        </td>
                        <td className="finance-text-right" style={{ color: "#dc2626" }}>
                          {formatCurrency(yearlyAnalytics.totalExpensesYear)}
                        </td>
                        <td className="finance-text-right" style={{ color: Number(yearlyAnalytics.netProfitYear || 0) >= 0 ? "#166534" : "#dc2626" }}>
                          {formatCurrency(yearlyAnalytics.netProfitYear)}
                        </td>
                        <td className="finance-text-right" style={{ color: Number(yearlyAnalytics.netProfitYear || 0) >= 0 ? "#166534" : "#dc2626" }}>
                          {yearlyAnalytics.netProfitMarginYear}%
                        </td>
                        <td style={{ fontSize: "0.68rem", color: "#475569" }}>
                          Annual Net Margin
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            </div>
          ) : (
            <div>
              <div className="pl-card-summary">
                <div className="pl-stat-box">
                  <span className="pl-stat-lbl">Sales Revenue</span>
                  <span className="pl-stat-val pl-stat-val--positive">{formatCurrency(plReport?.totalSalesRevenue)}</span>
                </div>
                <div className="pl-stat-box">
                  <span className="pl-stat-lbl">Purchases Cost</span>
                  <span className="pl-stat-val pl-stat-val--negative">{formatCurrency(plReport?.totalPurchaseCost)}</span>
                </div>
                <div className="pl-stat-box">
                  <span className="pl-stat-lbl">Gross Profit ({plReport?.grossProfitMargin || 0}%)</span>
                  <span className="pl-stat-val" style={{ color: Number(plReport?.grossProfit || 0) >= 0 ? "#059669" : "#dc2626" }}>
                    {formatCurrency(plReport?.grossProfit)}
                  </span>
                </div>
                <div className="pl-stat-box">
                  <span className="pl-stat-lbl">Operating Expenses</span>
                  <span className="pl-stat-val pl-stat-val--negative">{formatCurrency(plReport?.totalOperatingExpenses)}</span>
                </div>
                <div className="pl-stat-box" style={{ background: Number(plReport?.netProfit || 0) >= 0 ? "#f0fdf4" : "#fef2f2", borderColor: Number(plReport?.netProfit || 0) >= 0 ? "#bbf7d0" : "#fca5a5" }}>
                  <span className="pl-stat-lbl" style={{ color: Number(plReport?.netProfit || 0) >= 0 ? "#166534" : "#991b1b" }}>
                    Net Profit ({plReport?.netProfitMargin || 0}%)
                  </span>
                  <span className="pl-stat-val" style={{ color: Number(plReport?.netProfit || 0) >= 0 ? "#166534" : "#991b1b" }}>
                    {formatCurrency(plReport?.netProfit)}
                  </span>
                </div>
              </div>

              <div className="table-responsive">
                <table className="finance-grid-table">
                  <thead>
                    <tr>
                      <th>Operating Expense Category</th>
                      <th className="finance-text-right" style={{ width: "150px" }}>Total Amount (₹)</th>
                      <th className="finance-text-right" style={{ width: "150px" }}>Share of Operating Expenses</th>
                    </tr>
                  </thead>
                  <tbody>
                    {isPlLoading ? (
                      <tr>
                        <td colSpan="3" style={{ textAlign: "center", padding: "1.5rem" }}>
                          Calculating profit and loss...
                        </td>
                      </tr>
                    ) : plExpenses.length === 0 ? (
                      <tr>
                        <td colSpan="3" style={{ textAlign: "center", padding: "1.5rem", color: "#64748b" }}>
                          No categorized operating expenses recorded for this period.
                        </td>
                      </tr>
                    ) : (
                      paginatedPlExpenses.map((exp, idx) => {
                        const totalExp = Number(plReport?.totalOperatingExpenses || 1);
                        const pct = totalExp > 0 ? ((Number(exp.amount) / totalExp) * 100).toFixed(1) : 0;
                        return (
                          <tr key={idx}>
                            <td style={{ fontWeight: 600 }}>{exp.categoryName}</td>
                            <td className="finance-text-right" style={{ fontWeight: 800, color: "#dc2626" }}>
                              {formatCurrency(exp.amount)}
                            </td>
                            <td className="finance-text-right" style={{ color: "#64748b" }}>
                              {pct}%
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              <FinancePagination
                currentPage={plPage}
                totalCount={plExpenses.length}
                pageSize={plPageSize}
                onPageChange={setPlPage}
                onPageSizeChange={setPlPageSize}
                itemLabel="categories"
              />
            </div>
          )}
        </div>
      )}

      {/* Modals */}
      <TransactionDialog
        isOpen={isRecordModalOpen}
        onClose={() => setIsRecordModalOpen(false)}
        companyId={companyId}
        initialType={recordInitialType}
      />

      <BankAccountDialog
        isOpen={isAccountModalOpen}
        onClose={() => setIsAccountModalOpen(false)}
        companyId={companyId}
        accountToEdit={accountToEdit}
      />

      <TransactionViewDialog
        isOpen={Boolean(viewTransaction)}
        onClose={() => setViewTransaction(null)}
        transaction={viewTransaction}
      />
    </div>
  );
}
