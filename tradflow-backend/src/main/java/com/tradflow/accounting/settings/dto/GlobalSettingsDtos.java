package com.tradflow.accounting.settings.dto;

import lombok.*;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public class GlobalSettingsDtos {

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GlobalConfigResponse {
        // General & System Defaults
        private String defaultCurrency;
        private String dateFormat;
        private Integer financialYearStartMonth;
        private Integer defaultCreditDays;

        // Invoicing & Stock Defaults
        private BigDecimal defaultGstRate;
        private Boolean autoRoundOff;
        private Boolean allowNegativeStock;
        private Integer lowStockAlertThreshold;
        private String invoicePrefix;
        private String nonGstPrefix;
        private String purchasePrefix;
        private String importPrefix;

        // Import Logistics Defaults
        private String defaultImportMode;
        private BigDecimal defaultImportAdvancePct;

        // Optional Email Configuration
        private Boolean emailEnabled;
        private String smtpHost;
        private Integer smtpPort;
        private String smtpUsername;
        private String senderName;
        private String replyToEmail;
        private String defaultCcEmail;
        private Boolean hasPassword;
        private Boolean emailConfigured;
        private String emailSource;

        private String extraConfigJson;
        private LocalDateTime updatedAt;
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UpdateGlobalConfigRequest {
        private String defaultCurrency;
        private String dateFormat;
        private Integer financialYearStartMonth;
        private Integer defaultCreditDays;

        private BigDecimal defaultGstRate;
        private Boolean autoRoundOff;
        private Boolean allowNegativeStock;
        private Integer lowStockAlertThreshold;
        private String invoicePrefix;
        private String nonGstPrefix;
        private String purchasePrefix;
        private String importPrefix;

        private String defaultImportMode;
        private BigDecimal defaultImportAdvancePct;

        // Optional Email fields (never required unless emailEnabled=true and explicitly sending)
        private Boolean emailEnabled;
        private String smtpHost;
        private Integer smtpPort;
        private String smtpUsername;
        private String smtpPassword;
        private String senderName;
        private String replyToEmail;
        private String defaultCcEmail;

        private String extraConfigJson;
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class GlobalEmailConfigResponse {
        private Boolean emailEnabled;
        private String smtpHost;
        private Integer smtpPort;
        private String smtpUsername;
        private String senderName;
        private String replyToEmail;
        private String defaultCcEmail;
        private Boolean hasPassword;
        private Boolean configured;
        private String source; // GLOBAL_DB, APPLICATION_YML, NOT_CONFIGURED
        private LocalDateTime updatedAt;
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class UpdateGlobalEmailConfigRequest {
        private Boolean emailEnabled;
        private String smtpHost;
        private Integer smtpPort;
        private String smtpUsername;
        private String smtpPassword;
        private String senderName;
        private String replyToEmail;
        private String defaultCcEmail;
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TestGlobalEmailRequest {
        private String toEmail;
        private String smtpHost;
        private Integer smtpPort;
        private String smtpUsername;
        private String smtpPassword;
        private String senderName;
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class TestGlobalEmailResponse {
        private String toEmail;
        private String sentFrom;
        private String smtpHost;
        private Integer smtpPort;
        private LocalDateTime sentAt;
    }
}
