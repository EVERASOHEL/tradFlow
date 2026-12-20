package com.tradflow.accounting.settings;

import com.tradflow.accounting.company.entity.Company;
import com.tradflow.accounting.settings.dto.GlobalSettingsDtos.GlobalConfigResponse;
import com.tradflow.accounting.settings.dto.GlobalSettingsDtos.GlobalEmailConfigResponse;
import com.tradflow.accounting.settings.dto.GlobalSettingsDtos.UpdateGlobalConfigRequest;
import com.tradflow.accounting.settings.dto.GlobalSettingsDtos.UpdateGlobalEmailConfigRequest;
import com.tradflow.accounting.settings.service.GlobalSettingsService;
import com.tradflow.accounting.settings.service.GlobalSettingsService.ResolvedMailConfig;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class GlobalEmailSettingsIT {

    @Autowired
    private GlobalSettingsService globalSettingsService;

    @Test
    void globalConfigSavesErpDefaultsWithoutRequiringEmail() {
        GlobalConfigResponse saved = globalSettingsService.updateGlobalConfig(
                UpdateGlobalConfigRequest.builder()
                        .defaultCurrency("INR")
                        .dateFormat("yyyy-MM-dd")
                        .financialYearStartMonth(4)
                        .defaultCreditDays(45)
                        .defaultGstRate(new BigDecimal("12.00"))
                        .autoRoundOff(true)
                        .allowNegativeStock(false)
                        .lowStockAlertThreshold(10)
                        .invoicePrefix("VEX-")
                        .nonGstPrefix("BOS-")
                        .purchasePrefix("PUR-")
                        .importPrefix("IMP-")
                        .defaultImportMode("FCL")
                        .defaultImportAdvancePct(new BigDecimal("25.00"))
                        .emailEnabled(false)
                        .smtpHost("")
                        .smtpUsername("")
                        .build()
        );

        assertThat(saved.getDefaultCreditDays()).isEqualTo(45);
        assertThat(saved.getDefaultGstRate()).isEqualByComparingTo("12.00");
        assertThat(saved.getAllowNegativeStock()).isFalse();
        assertThat(saved.getLowStockAlertThreshold()).isEqualTo(10);
        assertThat(saved.getInvoicePrefix()).isEqualTo("VEX-");
        assertThat(saved.getDefaultImportMode()).isEqualTo("FCL");
        assertThat(saved.getEmailEnabled()).isFalse();
        assertThat(saved.getEmailConfigured()).isFalse();
    }

    @Test
    void globalEmailConfigurationPersistsAndResolvesAcrossCompanies() {
        // 1. Save global configuration
        GlobalEmailConfigResponse saved = globalSettingsService.updateEmailConfig(
                UpdateGlobalEmailConfigRequest.builder()
                        .emailEnabled(true)
                        .smtpHost("smtp.gmail.com")
                        .smtpPort(587)
                        .smtpUsername("global.billing@tradflow.in")
                        .smtpPassword("abcd efgh ijkl mnop")
                        .senderName("TradeFlow Global Billing")
                        .replyToEmail("support@tradflow.in")
                        .defaultCcEmail("accounts@tradflow.in")
                        .build()
        );

        assertThat(saved.getConfigured()).isTrue();
        assertThat(saved.getHasPassword()).isTrue();
        assertThat(saved.getSource()).isEqualTo("GLOBAL_DB");
        assertThat(saved.getDefaultCcEmail()).isEqualTo("accounts@tradflow.in");

        // 2. Updating without re-entering password preserves the saved password
        GlobalEmailConfigResponse updated = globalSettingsService.updateEmailConfig(
                UpdateGlobalEmailConfigRequest.builder()
                        .emailEnabled(true)
                        .smtpHost("smtp.gmail.com")
                        .smtpPort(587)
                        .smtpUsername("global.billing@tradflow.in")
                        .smtpPassword("")
                        .senderName("TradeFlow Billing Desk")
                        .defaultCcEmail("audit@tradflow.in")
                        .build()
        );

        assertThat(updated.getConfigured()).isTrue();
        assertThat(updated.getHasPassword()).isTrue();
        assertThat(updated.getDefaultCcEmail()).isEqualTo("audit@tradflow.in");

        // 3. Company without its own SMTP inherits Global Email Configuration
        Company companyNoSmtp = Company.builder()
                .companyName("Vexon Electric")
                .build();
        ResolvedMailConfig resolvedGlobal = globalSettingsService.resolveEffectiveMailConfig(
                companyNoSmtp, null, null, null, null
        );
        assertThat(resolvedGlobal.host()).isEqualTo("smtp.gmail.com");
        assertThat(resolvedGlobal.port()).isEqualTo(587);
        assertThat(resolvedGlobal.username()).isEqualTo("global.billing@tradflow.in");
        assertThat(resolvedGlobal.password()).isEqualTo("abcd efgh ijkl mnop");
        assertThat(resolvedGlobal.defaultCcEmail()).isEqualTo("audit@tradflow.in");

        // 4. Company with complete SMTP overrides Global SMTP cleanly
        Company companyWithSmtp = Company.builder()
                .companyName("Branch Co")
                .smtpHost("smtp.office365.com")
                .smtpPort(587)
                .smtpUsername("branch@company.com")
                .smtpPassword("branch-secret")
                .build();
        ResolvedMailConfig resolvedCompany = globalSettingsService.resolveEffectiveMailConfig(
                companyWithSmtp, null, null, null, null
        );
        assertThat(resolvedCompany.host()).isEqualTo("smtp.office365.com");
        assertThat(resolvedCompany.username()).isEqualTo("branch@company.com");
        assertThat(resolvedCompany.password()).isEqualTo("branch-secret");
    }
}
