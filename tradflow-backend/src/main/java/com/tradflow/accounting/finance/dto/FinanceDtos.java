package com.tradflow.accounting.finance.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public class FinanceDtos {

    // --- Bank Account DTOs ---

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class BankAccountRequest {
        @NotNull(message = "Company ID is required")
        private UUID companyId;

        @NotBlank(message = "Account name is required")
        private String accountName;

        @NotBlank(message = "Account type is required (BANK, CASH, UPI, CREDIT_CARD)")
        private String accountType;

        private String bankName;
        private String accountNumber;
        private String ifscCode;
        private String branchName;
        private BigDecimal openingBalance;
        private String currencyCode;
        private Boolean isDefault;
        private Boolean active;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class BankAccountResponse {
        private UUID id;
        private UUID companyId;
        private String companyName;
        private String accountName;
        private String accountType;
        private String bankName;
        private String accountNumber;
        private String ifscCode;
        private String branchName;
        private BigDecimal openingBalance;
        private BigDecimal currentBalance;
        private String currencyCode;
        private Boolean isDefault;
        private Boolean active;
        private LocalDateTime createdAt;
        private LocalDateTime updatedAt;
    }

    // --- Expense Category DTOs ---

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class ExpenseCategoryRequest {
        private UUID companyId; // optional, null = global
        @NotBlank(message = "Category name is required")
        private String categoryName;
        private String categoryCode;
        private String description;
        private Boolean active;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class ExpenseCategoryResponse {
        private UUID id;
        private UUID companyId;
        private String categoryName;
        private String categoryCode;
        private String description;
        private Boolean active;
        private LocalDateTime createdAt;
    }

    // --- Financial Transaction DTOs ---

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class TransactionRequest {
        @NotNull(message = "Company ID is required")
        private UUID companyId;

        private String voucherNumber; // auto-generated if null/blank

        @NotNull(message = "Transaction date is required")
        private LocalDate transactionDate;

        @NotBlank(message = "Transaction type is required (PAYMENT, RECEIPT, EXPENSE, CONTRA)")
        private String transactionType;

        private String paymentMode; // CASH, BANK_TRANSFER, CHEQUE, UPI, NEFT_RTGS, OTHER

        @NotNull(message = "Amount is required")
        @DecimalMin(value = "0.01", message = "Amount must be greater than zero")
        private BigDecimal amount;

        private UUID fromAccountId; // required for PAYMENT, EXPENSE, CONTRA
        private UUID toAccountId;   // required for RECEIPT, CONTRA

        private UUID partyId;       // optional or for PAYMENT/RECEIPT
        private String partyType;   // CUSTOMER, SUPPLIER, OTHER

        private UUID expenseCategoryId; // required for EXPENSE

        private String referenceNumber; // Cheque #, UTR, etc.
        private String referenceInvoiceType; // SALE, PURCHASE, NONE
        private UUID referenceInvoiceId;
        private String referenceInvoiceNumber;

        private String notes;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class TransactionResponse {
        private UUID id;
        private UUID companyId;
        private String companyName;
        private String voucherNumber;
        private LocalDate transactionDate;
        private String transactionType;
        private String paymentMode;
        private BigDecimal amount;

        private UUID fromAccountId;
        private String fromAccountName;
        private String fromAccountType;

        private UUID toAccountId;
        private String toAccountName;
        private String toAccountType;

        private UUID partyId;
        private String partyName;
        private String partyType;

        private UUID expenseCategoryId;
        private String expenseCategoryName;

        private String referenceNumber;
        private String referenceInvoiceType;
        private UUID referenceInvoiceId;
        private String referenceInvoiceNumber;

        private String status;
        private String notes;

        private UUID createdById;
        private String createdByName;
        private LocalDateTime createdAt;
        private LocalDateTime updatedAt;
    }

    // --- Financial Summary & KPIs ---

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class FinanceSummaryResponse {
        private BigDecimal totalLiquidBalance;
        private BigDecimal totalReceivables;
        private BigDecimal totalPayables;
        private BigDecimal totalPeriodInflow;
        private BigDecimal totalPeriodOutflow;
        private BigDecimal totalPeriodExpenses;
        private BigDecimal netPeriodCashFlow;
        private List<BankAccountResponse> accounts;
    }

    // --- Profit and Loss Statement ---

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class ExpenseCategoryTotal {
        private String categoryName;
        private BigDecimal amount;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class MonthlyFinancialTrend {
        private String month; // e.g. "2026-04" or "Apr 2026"
        private String monthName;
        private int year;
        private int monthNumber;
        private BigDecimal salesRevenue;
        private BigDecimal purchaseCost;
        private BigDecimal grossProfit;
        private BigDecimal grossProfitMargin;
        private BigDecimal operatingExpenses;
        private BigDecimal netProfit;
        private BigDecimal netProfitMargin;
        private boolean isHighestSales;
        private boolean isHighestPurchase;
        private boolean isHighestProfit;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class YearlyAnalyticsResponse {
        private int year;
        private BigDecimal totalSales;
        private BigDecimal totalPurchases;
        private BigDecimal totalExpenses;
        private BigDecimal totalGrossProfit;
        private BigDecimal grossProfitMargin;
        private BigDecimal totalNetProfit;
        private BigDecimal netProfitMargin;
        private String peakSalesMonth;
        private BigDecimal peakSalesAmount;
        private String peakPurchaseMonth;
        private BigDecimal peakPurchaseAmount;
        private String peakProfitMonth;
        private BigDecimal peakProfitAmount;
        private List<MonthlyFinancialTrend> monthlyTrends;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class ProfitLossResponse {
        private LocalDate fromDate;
        private LocalDate toDate;
        private BigDecimal totalSalesRevenue;
        private BigDecimal totalPurchaseCost;
        private BigDecimal grossProfit;
        private BigDecimal grossProfitMargin;
        private List<ExpenseCategoryTotal> expenseBreakdown;
        private BigDecimal totalOperatingExpenses;
        private BigDecimal netProfit;
        private BigDecimal netProfitMargin;
    }

    // --- Cash / Bank Book Ledger ---

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CashBankBookEntry {
        private LocalDate date;
        private String voucherNumber;
        private String transactionType;
        private String particulars;
        private String referenceNumber;
        private String paymentMode;
        private BigDecimal debit;  // Money In (Receipt / Contra In)
        private BigDecimal credit; // Money Out (Payment / Expense / Contra Out)
        private BigDecimal runningBalance;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class CashBankBookResponse {
        private UUID accountId;
        private String accountName;
        private String accountType;
        private LocalDate fromDate;
        private LocalDate toDate;
        private BigDecimal openingBalance;
        private BigDecimal totalDebits;
        private BigDecimal totalCredits;
        private BigDecimal closingBalance;
        private List<CashBankBookEntry> entries;
    }

    // --- Party Statement of Account (Customer/Supplier Ledger) ---

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class PartyStatementEntry {
        private LocalDate date;
        private String entryType; // 'INVOICE' or 'PAYMENT' / 'RECEIPT'
        private String referenceNumber; // Invoice # or Voucher #
        private String description;
        private BigDecimal debit;  // Billed to Customer or Paid to Supplier
        private BigDecimal credit; // Received from Customer or Billed by Supplier
        private BigDecimal runningBalance;
    }

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class PartyStatementResponse {
        private UUID partyId;
        private String partyName;
        private String partyType;
        private String contactPerson;
        private String phone;
        private String email;
        private String gstin;
        private LocalDate fromDate;
        private LocalDate toDate;
        private BigDecimal openingBalance;
        private BigDecimal totalDebits;
        private BigDecimal totalCredits;
        private BigDecimal netBalance; // positive = Receivable, negative = Payable
        private List<PartyStatementEntry> entries;
    }
}
