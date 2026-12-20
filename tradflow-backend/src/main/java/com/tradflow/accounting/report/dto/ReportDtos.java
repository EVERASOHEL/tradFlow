package com.tradflow.accounting.report.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public class ReportDtos {

    public enum ReportType {
        SALES_REGISTER,
        PURCHASE_REGISTER,
        PARTY_SUMMARY,
        PRODUCT_PERFORMANCE,
        STOCK_SUMMARY,
        GST_SUMMARY,
        FINANCE_TRANSACTIONS,
        CHINA_IMPORTS
    }

    public enum ExportFormat {
        PDF,
        XLSX,
        CSV,
        JSON
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ReportFilterRequest {
        private UUID companyId;
        private ReportType reportType;
        private LocalDate startDate;
        private LocalDate endDate;
        private UUID partyId;
        private UUID productId;
        private String partyType;        // ALL, CUSTOMER, SUPPLIER, BOTH
        private String transactionType;  // ALL, GST, NON_GST, PROFORMA, RECEIPT, PAYMENT, EXPENSE, CONTRA, OUTPUT_SALES, INPUT_PURCHASES
        private String status;           // ALL, CONFIRMED, COMPLETED, CANCELLED, IN_STOCK, LOW_STOCK, OUT_OF_STOCK, etc.
        private Boolean onlyWithDue;
        private String search;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ReportColumn {
        private String key;
        private String label;
        private String align;  // left | right | center
        private String type;   // text | date | currency | number | badge
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ReportKpi {
        private String label;
        private String value;
        private String tone;   // blue | emerald | amber | rose | indigo | slate
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ReportCatalogItem {
        private ReportType type;
        private String title;
        private String category;
        private String description;
        private String icon;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ReportPreviewResponse {
        private ReportType reportType;
        private String reportTitle;
        private String reportSubtitle;
        private UUID companyId;
        private String companyName;
        private String companyCode;
        private String gstin;
        private String filterSummary;
        private LocalDate generatedAt;
        private int totalRecords;

        private List<ReportKpi> kpis;
        private List<ReportColumn> columns;
        private List<Map<String, Object>> rows;
        private Map<String, Object> totalsRow;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class LookupItem {
        private UUID id;
        private String label;
        private String subType;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ReportFilterOptionsResponse {
        private List<ReportCatalogItem> catalog;
        private List<LookupItem> parties;
        private List<LookupItem> products;
    }
}

