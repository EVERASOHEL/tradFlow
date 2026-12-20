package com.tradflow.accounting.dashboard.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public class DashboardDtos {

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class DashboardOverviewResponse {
        private UUID companyId;
        private String companyName;
        private String companyCode;
        private String gstin;
        private String currencyCode;
        private String periodLabel;
        private LocalDate asOfDate;

        private ExecutiveKpis kpis;
        private BestSellingMonthHighlight peakMonth;
        private GstSummaryBreakdown gstSummary;
        private List<MonthlyTrendPoint> monthlyTrends;
        private List<TopPartyMetric> topBuyers;
        private List<TopPartyMetric> topSuppliers;
        private List<TopProductMetric> topProducts;
        private List<LowStockAlertItem> lowStockAlerts;
        private List<InvoiceWatchItem> receivablesWatch;
        private List<InvoiceWatchItem> payablesWatch;
        private List<ArAgingRow> arAgingSummary;
        private List<AccountBalanceSnapshot> accounts;
        private List<ImportSummaryItem> recentImports;
        private List<RecentActivityItem> recentActivities;
        private List<BreakdownSlice> salesByPaymentMode;
        private List<FilterOption> customerOptions;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ExecutiveKpis {
        private BigDecimal totalSales;
        private long salesCount;
        private long proformaCount;
        private BigDecimal gstSalesAmount;
        private BigDecimal nonGstSalesAmount;

        private BigDecimal totalPurchases;
        private long purchasesCount;
        private BigDecimal gstPurchasesAmount;
        private BigDecimal nonGstPurchasesAmount;

        private BigDecimal grossSpread;
        private BigDecimal grossMarginPercent;

        private BigDecimal totalReceivables;
        private long receivableInvoicesCount;
        private BigDecimal overdue30Plus;
        private BigDecimal overdue90Plus;
        private BigDecimal totalPayables;
        private long payableBillsCount;

        private BigDecimal cashBalance;
        private BigDecimal bankBalance;
        private BigDecimal totalLiquidFunds;

        private BigDecimal totalReceipts;
        private BigDecimal totalPayments;
        private BigDecimal totalExpenses;
        private BigDecimal netCashFlow;

        private long totalProducts;
        private long activeProducts;
        private BigDecimal stockValueCost;
        private BigDecimal stockValueRetail;
        private long lowStockCount;
        private long outOfStockCount;

        private long totalCustomers;
        private long totalSuppliers;

        private long chinaImportsCount;
        private BigDecimal chinaImportsRmbTotal;
        private BigDecimal chinaImportsLandedCost;

        private BigDecimal outputGstTotal;
        private BigDecimal inputGstTotal;
        private BigDecimal netGstPayable;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BestSellingMonthHighlight {
        private String monthKey;
        private String monthLabel;
        private BigDecimal salesAmount;
        private BigDecimal purchaseAmount;
        private long salesCount;
        private BigDecimal avgOrderValue;
        private BigDecimal shareOfTotalSalesPercent;
        private BigDecimal growthVsPrevMonthPercent;
        private String bestPurchaseMonthLabel;
        private BigDecimal bestPurchaseMonthAmount;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GstSummaryBreakdown {
        private BigDecimal outputCgst;
        private BigDecimal outputSgst;
        private BigDecimal outputIgst;
        private BigDecimal outputTotal;
        private BigDecimal inputCgst;
        private BigDecimal inputSgst;
        private BigDecimal inputIgst;
        private BigDecimal inputTotal;
        private BigDecimal netGstPayable;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class MonthlyTrendPoint {
        private String monthKey;
        private String monthLabel;
        private BigDecimal salesAmount;
        private BigDecimal purchaseAmount;
        private BigDecimal netSpread;
        private long salesCount;
        private long purchaseCount;
        private BigDecimal receiptsAmount;
        private BigDecimal expensesAmount;
        private boolean peakSalesMonth;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TopPartyMetric {
        private UUID partyId;
        private String partyName;
        private String city;
        private String gstin;
        private long invoiceCount;
        private BigDecimal totalAmount;
        private BigDecimal paidAmount;
        private BigDecimal outstandingAmount;
        private BigDecimal sharePercent;
        private LocalDate lastActivityDate;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TopProductMetric {
        private UUID productId;
        private String productCode;
        private String productName;
        private String hsnCode;
        private String unitShortCode;
        private BigDecimal quantitySold;
        private BigDecimal salesRevenue;
        private BigDecimal currentStock;
        private BigDecimal sellingPrice;
        private BigDecimal sharePercent;
        private long orderLinesCount;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class LowStockAlertItem {
        private UUID productId;
        private String productCode;
        private String productName;
        private String unitShortCode;
        private BigDecimal currentStock;
        private BigDecimal minimumStock;
        private BigDecimal reorderLevel;
        private BigDecimal purchasePrice;
        private String severity; // OUT_OF_STOCK or LOW_STOCK
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class InvoiceWatchItem {
        private UUID id;
        private String documentNumber;
        private String partyName;
        private String contactName;
        private LocalDate documentDate;
        private BigDecimal grandTotal;
        private BigDecimal outstandingAmount;
        private String transactionType;
        private long daysPending;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ArAgingRow {
        private UUID partyId;
        private String partyName;
        private BigDecimal current0To30;
        private BigDecimal days31To60;
        private BigDecimal days61To90;
        private BigDecimal days91Plus;
        private BigDecimal totalDue;
        private long invoiceCount;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AccountBalanceSnapshot {
        private UUID id;
        private String accountName;
        private String accountType;
        private String bankName;
        private BigDecimal currentBalance;
        private Boolean isDefault;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ImportSummaryItem {
        private UUID id;
        private String importNumber;
        private String shipmentMode;
        private String supplierName;
        private LocalDate orderDate;
        private BigDecimal totalRmb;
        private BigDecimal landedCost;
        private String status;
        private String customsStatus;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RecentActivityItem {
        private UUID id;
        private String module; // SALE, PURCHASE, RECEIPT, PAYMENT, EXPENSE, IMPORT
        private String referenceNumber;
        private String partyName;
        private LocalDate activityDate;
        private BigDecimal amount;
        private String status;
        private String direction; // IN, OUT, INFO
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BreakdownSlice {
        private String label;
        private long count;
        private BigDecimal amount;
        private BigDecimal percent;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class FilterOption {
        private UUID id;
        private String label;
    }
}

