package com.tradflow.accounting.settings.entity;

import com.tradflow.accounting.common.audit.Auditable;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.UuidGenerator;

import java.math.BigDecimal;
import java.util.UUID;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "global_settings")
public class GlobalSettings extends Auditable {

    @Id
    @UuidGenerator
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @Builder.Default
    @Column(name = "setting_key", nullable = false, unique = true, length = 40)
    private String settingKey = "DEFAULT";

    // Optional Outgoing Email Configuration
    @Builder.Default
    @Column(name = "email_enabled", nullable = false)
    private Boolean emailEnabled = false;

    @Column(name = "smtp_host", length = 150)
    private String smtpHost;

    @Builder.Default
    @Column(name = "smtp_port", nullable = false)
    private Integer smtpPort = 587;

    @Column(name = "smtp_username", length = 150)
    private String smtpUsername;

    @Column(name = "smtp_password", length = 255)
    private String smtpPassword;

    @Column(name = "sender_name", length = 150)
    private String senderName;

    @Column(name = "reply_to_email", length = 150)
    private String replyToEmail;

    @Column(name = "default_cc_email", length = 255)
    private String defaultCcEmail;

    // General & System Defaults
    @Builder.Default
    @Column(name = "default_currency", nullable = false, length = 10)
    private String defaultCurrency = "INR";

    @Builder.Default
    @Column(name = "date_format", nullable = false, length = 20)
    private String dateFormat = "dd-MM-yyyy";

    @Builder.Default
    @Column(name = "financial_year_start_month", nullable = false)
    private Integer financialYearStartMonth = 4;

    @Builder.Default
    @Column(name = "default_credit_days", nullable = false)
    private Integer defaultCreditDays = 30;

    // Invoicing & Inventory Defaults
    @Builder.Default
    @Column(name = "default_gst_rate", nullable = false, precision = 5, scale = 2)
    private BigDecimal defaultGstRate = new BigDecimal("18.00");

    @Builder.Default
    @Column(name = "auto_round_off", nullable = false)
    private Boolean autoRoundOff = true;

    @Builder.Default
    @Column(name = "allow_negative_stock", nullable = false)
    private Boolean allowNegativeStock = true;

    @Builder.Default
    @Column(name = "low_stock_alert_threshold", nullable = false)
    private Integer lowStockAlertThreshold = 5;

    @Builder.Default
    @Column(name = "invoice_prefix", nullable = false, length = 20)
    private String invoicePrefix = "INV-";

    @Builder.Default
    @Column(name = "non_gst_prefix", nullable = false, length = 20)
    private String nonGstPrefix = "BOS-";

    @Builder.Default
    @Column(name = "purchase_prefix", nullable = false, length = 20)
    private String purchasePrefix = "PUR-";

    @Builder.Default
    @Column(name = "import_prefix", nullable = false, length = 20)
    private String importPrefix = "IMP-";

    // Import Logistics Defaults
    @Builder.Default
    @Column(name = "default_import_mode", nullable = false, length = 10)
    private String defaultImportMode = "LCL";

    @Builder.Default
    @Column(name = "default_import_advance_pct", nullable = false, precision = 5, scale = 2)
    private BigDecimal defaultImportAdvancePct = new BigDecimal("30.00");

    // Extensible JSON bucket for future global configurations
    @Column(name = "extra_config_json", columnDefinition = "TEXT")
    private String extraConfigJson;
}
