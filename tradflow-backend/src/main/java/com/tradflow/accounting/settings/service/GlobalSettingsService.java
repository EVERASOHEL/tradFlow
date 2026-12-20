package com.tradflow.accounting.settings.service;

import com.tradflow.accounting.company.entity.Company;
import com.tradflow.accounting.settings.dto.GlobalSettingsDtos.*;
import com.tradflow.accounting.settings.entity.GlobalSettings;
import com.tradflow.accounting.settings.repository.GlobalSettingsRepository;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.UnsupportedEncodingException;
import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.Properties;

@Slf4j
@Service
@RequiredArgsConstructor
public class GlobalSettingsService {

    private static final String DEFAULT_KEY = "DEFAULT";

    private final GlobalSettingsRepository globalSettingsRepository;

    @Value("${app.mail.host:}")
    private String envMailHost;

    @Value("${app.mail.port:587}")
    private Integer envMailPort;

    @Value("${app.mail.username:}")
    private String envMailUsername;

    @Value("${app.mail.password:}")
    private String envMailPassword;

    @Transactional(readOnly = true)
    public GlobalConfigResponse getGlobalConfig() {
        GlobalSettings gs = globalSettingsRepository.findBySettingKey(DEFAULT_KEY).orElse(null);
        GlobalEmailConfigResponse emailCfg = toEmailConfigResponse(gs);

        return GlobalConfigResponse.builder()
                .defaultCurrency(gs != null && gs.getDefaultCurrency() != null ? gs.getDefaultCurrency() : "INR")
                .dateFormat(gs != null && gs.getDateFormat() != null ? gs.getDateFormat() : "dd-MM-yyyy")
                .financialYearStartMonth(gs != null && gs.getFinancialYearStartMonth() != null ? gs.getFinancialYearStartMonth() : 4)
                .defaultCreditDays(gs != null && gs.getDefaultCreditDays() != null ? gs.getDefaultCreditDays() : 30)
                .defaultGstRate(gs != null && gs.getDefaultGstRate() != null ? gs.getDefaultGstRate() : new BigDecimal("18.00"))
                .autoRoundOff(gs == null || !Boolean.FALSE.equals(gs.getAutoRoundOff()))
                .allowNegativeStock(gs == null || !Boolean.FALSE.equals(gs.getAllowNegativeStock()))
                .lowStockAlertThreshold(gs != null && gs.getLowStockAlertThreshold() != null ? gs.getLowStockAlertThreshold() : 5)
                .invoicePrefix(gs != null && gs.getInvoicePrefix() != null ? gs.getInvoicePrefix() : "INV-")
                .nonGstPrefix(gs != null && gs.getNonGstPrefix() != null ? gs.getNonGstPrefix() : "BOS-")
                .purchasePrefix(gs != null && gs.getPurchasePrefix() != null ? gs.getPurchasePrefix() : "PUR-")
                .importPrefix(gs != null && gs.getImportPrefix() != null ? gs.getImportPrefix() : "IMP-")
                .defaultImportMode(gs != null && gs.getDefaultImportMode() != null ? gs.getDefaultImportMode() : "LCL")
                .defaultImportAdvancePct(gs != null && gs.getDefaultImportAdvancePct() != null ? gs.getDefaultImportAdvancePct() : new BigDecimal("30.00"))
                .emailEnabled(emailCfg.getEmailEnabled())
                .smtpHost(emailCfg.getSmtpHost())
                .smtpPort(emailCfg.getSmtpPort())
                .smtpUsername(emailCfg.getSmtpUsername())
                .senderName(emailCfg.getSenderName())
                .replyToEmail(emailCfg.getReplyToEmail())
                .defaultCcEmail(emailCfg.getDefaultCcEmail())
                .hasPassword(emailCfg.getHasPassword())
                .emailConfigured(emailCfg.getConfigured())
                .emailSource(emailCfg.getSource())
                .extraConfigJson(gs != null ? gs.getExtraConfigJson() : null)
                .updatedAt(emailCfg.getUpdatedAt())
                .build();
    }

    @Transactional
    public GlobalConfigResponse updateGlobalConfig(UpdateGlobalConfigRequest req) {
        GlobalSettings gs = globalSettingsRepository.findBySettingKey(DEFAULT_KEY)
                .orElseGet(() -> GlobalSettings.builder().settingKey(DEFAULT_KEY).build());

        if (req.getDefaultCurrency() != null && !req.getDefaultCurrency().isBlank()) {
            gs.setDefaultCurrency(req.getDefaultCurrency().trim().toUpperCase());
        }
        if (req.getDateFormat() != null && !req.getDateFormat().isBlank()) {
            gs.setDateFormat(req.getDateFormat().trim());
        }
        if (req.getFinancialYearStartMonth() != null && req.getFinancialYearStartMonth() >= 1 && req.getFinancialYearStartMonth() <= 12) {
            gs.setFinancialYearStartMonth(req.getFinancialYearStartMonth());
        }
        if (req.getDefaultCreditDays() != null && req.getDefaultCreditDays() >= 0) {
            gs.setDefaultCreditDays(req.getDefaultCreditDays());
        }
        if (req.getDefaultGstRate() != null && req.getDefaultGstRate().compareTo(BigDecimal.ZERO) >= 0) {
            gs.setDefaultGstRate(req.getDefaultGstRate());
        }
        if (req.getAutoRoundOff() != null) {
            gs.setAutoRoundOff(req.getAutoRoundOff());
        }
        if (req.getAllowNegativeStock() != null) {
            gs.setAllowNegativeStock(req.getAllowNegativeStock());
        }
        if (req.getLowStockAlertThreshold() != null && req.getLowStockAlertThreshold() >= 0) {
            gs.setLowStockAlertThreshold(req.getLowStockAlertThreshold());
        }
        if (req.getInvoicePrefix() != null) {
            gs.setInvoicePrefix(req.getInvoicePrefix().trim());
        }
        if (req.getNonGstPrefix() != null) {
            gs.setNonGstPrefix(req.getNonGstPrefix().trim());
        }
        if (req.getPurchasePrefix() != null) {
            gs.setPurchasePrefix(req.getPurchasePrefix().trim());
        }
        if (req.getImportPrefix() != null) {
            gs.setImportPrefix(req.getImportPrefix().trim());
        }
        if (req.getDefaultImportMode() != null && !req.getDefaultImportMode().isBlank()) {
            String mode = req.getDefaultImportMode().trim().toUpperCase();
            gs.setDefaultImportMode("FCL".equals(mode) ? "FCL" : "LCL");
        }
        if (req.getDefaultImportAdvancePct() != null && req.getDefaultImportAdvancePct().compareTo(BigDecimal.ZERO) >= 0) {
            gs.setDefaultImportAdvancePct(req.getDefaultImportAdvancePct());
        }
        if (req.getExtraConfigJson() != null) {
            gs.setExtraConfigJson(trimOrNull(req.getExtraConfigJson()));
        }

        // Optional Email Fields (never mandatory to save general ERP config!)
        if (req.getEmailEnabled() != null) {
            gs.setEmailEnabled(req.getEmailEnabled());
        }
        if (req.getSmtpHost() != null) {
            gs.setSmtpHost(trimOrNull(req.getSmtpHost()));
        }
        if (req.getSmtpPort() != null && req.getSmtpPort() > 0) {
            gs.setSmtpPort(req.getSmtpPort());
        }
        if (req.getSmtpUsername() != null) {
            gs.setSmtpUsername(trimOrNull(req.getSmtpUsername()));
        }
        if (req.getSmtpPassword() != null && !req.getSmtpPassword().isBlank()) {
            gs.setSmtpPassword(req.getSmtpPassword().trim());
        }
        if (req.getSenderName() != null) {
            gs.setSenderName(trimOrNull(req.getSenderName()));
        }
        if (req.getReplyToEmail() != null) {
            gs.setReplyToEmail(trimOrNull(req.getReplyToEmail()));
        }
        if (req.getDefaultCcEmail() != null) {
            gs.setDefaultCcEmail(trimOrNull(req.getDefaultCcEmail()));
        }

        globalSettingsRepository.save(gs);
        log.info("Updated Global ERP Configuration (currency={}, gstRate={}, emailEnabled={})",
                gs.getDefaultCurrency(), gs.getDefaultGstRate(), gs.getEmailEnabled());
        return getGlobalConfig();
    }

    @Transactional(readOnly = true)
    public GlobalEmailConfigResponse getEmailConfig() {
        GlobalSettings gs = globalSettingsRepository.findBySettingKey(DEFAULT_KEY).orElse(null);
        return toEmailConfigResponse(gs);
    }

    private GlobalEmailConfigResponse toEmailConfigResponse(GlobalSettings gs) {
        boolean enabled = gs != null && Boolean.TRUE.equals(gs.getEmailEnabled());
        boolean dbConfigured = gs != null && enabled
                && !isBlankOrPlaceholder(gs.getSmtpHost())
                && !isBlankOrPlaceholder(gs.getSmtpUsername())
                && !isBlankOrPlaceholder(gs.getSmtpPassword());

        boolean envConfigured = !isBlankOrPlaceholder(envMailHost)
                && !isBlankOrPlaceholder(envMailUsername)
                && !isBlankOrPlaceholder(envMailPassword);

        String host = gs != null && !isBlankOrPlaceholder(gs.getSmtpHost())
                ? gs.getSmtpHost().trim()
                : (!isBlankOrPlaceholder(envMailHost) ? envMailHost.trim() : "smtp.gmail.com");

        Integer port = gs != null && gs.getSmtpPort() != null
                ? gs.getSmtpPort()
                : (envMailPort != null ? envMailPort : 587);

        String username = gs != null && !isBlankOrPlaceholder(gs.getSmtpUsername())
                ? gs.getSmtpUsername().trim()
                : (!isBlankOrPlaceholder(envMailUsername) ? envMailUsername.trim() : "");

        String source = dbConfigured ? "GLOBAL_DB" : (envConfigured ? "APPLICATION_YML" : "NOT_CONFIGURED");

        return GlobalEmailConfigResponse.builder()
                .emailEnabled(enabled)
                .smtpHost(host)
                .smtpPort(port)
                .smtpUsername(username)
                .senderName(gs != null ? gs.getSenderName() : null)
                .replyToEmail(gs != null ? gs.getReplyToEmail() : null)
                .defaultCcEmail(gs != null ? gs.getDefaultCcEmail() : null)
                .hasPassword(gs != null && !isBlankOrPlaceholder(gs.getSmtpPassword()))
                .configured(dbConfigured || envConfigured)
                .source(source)
                .updatedAt(gs != null && gs.getUpdatedAt() != null
                        ? gs.getUpdatedAt().atZone(ZoneId.systemDefault()).toLocalDateTime()
                        : null)
                .build();
    }

    @Transactional
    public GlobalEmailConfigResponse updateEmailConfig(UpdateGlobalEmailConfigRequest req) {
        GlobalSettings gs = globalSettingsRepository.findBySettingKey(DEFAULT_KEY)
                .orElseGet(() -> GlobalSettings.builder().settingKey(DEFAULT_KEY).build());

        boolean enabled = Boolean.TRUE.equals(req.getEmailEnabled());
        gs.setEmailEnabled(enabled);

        if (req.getSmtpHost() != null) {
            gs.setSmtpHost(trimOrNull(req.getSmtpHost()));
        }
        if (req.getSmtpPort() != null && req.getSmtpPort() > 0) {
            gs.setSmtpPort(req.getSmtpPort());
        } else if (gs.getSmtpPort() == null) {
            gs.setSmtpPort(587);
        }
        if (req.getSmtpUsername() != null) {
            gs.setSmtpUsername(trimOrNull(req.getSmtpUsername()));
        }
        if (req.getSmtpPassword() != null && !req.getSmtpPassword().isBlank()) {
            gs.setSmtpPassword(req.getSmtpPassword().trim());
        }
        gs.setSenderName(trimOrNull(req.getSenderName()));
        gs.setReplyToEmail(trimOrNull(req.getReplyToEmail()));
        gs.setDefaultCcEmail(trimOrNull(req.getDefaultCcEmail()));

        globalSettingsRepository.save(gs);
        log.info("Updated Global Email Configuration (enabled={}, host={}, port={}, sender={})",
                gs.getEmailEnabled(), gs.getSmtpHost(), gs.getSmtpPort(), gs.getSmtpUsername());
        return getEmailConfig();
    }

    @Transactional(readOnly = true)
    public TestGlobalEmailResponse sendTestEmail(TestGlobalEmailRequest req) {
        if (req == null || isBlankOrPlaceholder(req.getToEmail())) {
            throw new IllegalArgumentException("Please enter a recipient email address to send a test email.");
        }

        GlobalSettings gs = globalSettingsRepository.findBySettingKey(DEFAULT_KEY).orElse(null);

        String host = firstReal(req.getSmtpHost(), gs != null ? gs.getSmtpHost() : null, envMailHost);
        Integer port = firstNonNull(req.getSmtpPort(), gs != null ? gs.getSmtpPort() : null, envMailPort, 587);
        String username = firstReal(req.getSmtpUsername(), gs != null ? gs.getSmtpUsername() : null, envMailUsername);
        String password = firstReal(req.getSmtpPassword(), gs != null ? gs.getSmtpPassword() : null, envMailPassword);
        String senderName = firstReal(req.getSenderName(), gs != null ? gs.getSenderName() : null, "TradeFlow ERP");

        if (isBlankOrPlaceholder(host) || isBlankOrPlaceholder(username) || isBlankOrPlaceholder(password)) {
            throw new IllegalArgumentException(
                    "Please enter SMTP Host, Sender Email, and App Password to send a test email.");
        }

        JavaMailSenderImpl mailSender = createMailSender(host, port, username, password);
        String recipient = req.getToEmail().trim();

        try {
            MimeMessage mime = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mime, false, "UTF-8");
            try {
                helper.setFrom(new InternetAddress(username, senderName, "UTF-8"));
            } catch (UnsupportedEncodingException e) {
                helper.setFrom(username);
            }
            helper.setTo(InternetAddress.parse(recipient));
            helper.setSubject("TradeFlow ERP — Global Email Configuration Test");
            helper.setText(
                    "<div style='font-family:Segoe UI,Arial,sans-serif;padding:16px;color:#0f172a'>" +
                            "<h2 style='margin:0 0 8px;color:#0f766e'>✅ TradeFlow ERP Email Connected</h2>" +
                            "<p>Your Global Email Send Configuration is working properly.</p>" +
                            "<p style='font-size:13px;color:#475569'>SMTP Host: <strong>" + host + ":" + port + "</strong><br/>" +
                            "Sender: <strong>" + username + "</strong></p>" +
                            "</div>",
                    true
            );
            mailSender.send(mime);
        } catch (MailAuthenticationException ex) {
            throw new IllegalArgumentException(
                    "SMTP authentication failed. For Gmail, enable 2-Step Verification and use a 16-character App Password.");
        } catch (MailException | MessagingException ex) {
            throw new IllegalStateException("Test email failed: " + ex.getMessage(), ex);
        }

        return TestGlobalEmailResponse.builder()
                .toEmail(recipient)
                .sentFrom(username)
                .smtpHost(host)
                .smtpPort(port)
                .sentAt(LocalDateTime.now())
                .build();
    }

    /**
     * Resolve effective SMTP configuration:
     * 1. Explicit request override
     * 2. Company-specific SMTP (if complete)
     * 3. Global Settings email configuration (when enabled & complete)
     * 4. application.yml fallback (app.mail.*)
     */
    @Transactional(readOnly = true)
    public ResolvedMailConfig resolveEffectiveMailConfig(
            Company company,
            String reqHost,
            Integer reqPort,
            String reqUsername,
            String reqPassword
    ) {
        GlobalSettings gs = globalSettingsRepository.findBySettingKey(DEFAULT_KEY).orElse(null);
        boolean globalEnabled = gs != null && Boolean.TRUE.equals(gs.getEmailEnabled());

        boolean companyComplete = company != null
                && !isBlankOrPlaceholder(company.getSmtpHost())
                && !isBlankOrPlaceholder(company.getSmtpUsername())
                && !isBlankOrPlaceholder(company.getSmtpPassword());

        boolean globalComplete = gs != null && globalEnabled
                && !isBlankOrPlaceholder(gs.getSmtpHost())
                && !isBlankOrPlaceholder(gs.getSmtpUsername())
                && !isBlankOrPlaceholder(gs.getSmtpPassword());

        String host = firstReal(
                reqHost,
                companyComplete ? company.getSmtpHost() : null,
                globalComplete ? gs.getSmtpHost() : null,
                company != null ? company.getSmtpHost() : null,
                gs != null && globalEnabled ? gs.getSmtpHost() : null,
                envMailHost
        );

        Integer port = firstNonNull(
                reqPort,
                companyComplete ? company.getSmtpPort() : null,
                globalComplete ? gs.getSmtpPort() : null,
                company != null ? company.getSmtpPort() : null,
                gs != null && globalEnabled ? gs.getSmtpPort() : null,
                envMailPort,
                587
        );

        String username = firstReal(
                reqUsername,
                companyComplete ? company.getSmtpUsername() : null,
                globalComplete ? gs.getSmtpUsername() : null,
                company != null ? company.getSmtpUsername() : null,
                gs != null && globalEnabled ? gs.getSmtpUsername() : null,
                envMailUsername
        );

        String password = firstReal(
                reqPassword,
                companyComplete ? company.getSmtpPassword() : null,
                globalComplete ? gs.getSmtpPassword() : null,
                company != null ? company.getSmtpPassword() : null,
                gs != null && globalEnabled ? gs.getSmtpPassword() : null,
                envMailPassword
        );

        String senderName = firstReal(
                company != null ? company.getCompanyName() : null,
                gs != null ? gs.getSenderName() : null,
                "TradeFlow ERP"
        );
        String replyTo = gs != null ? trimOrNull(gs.getReplyToEmail()) : null;
        String defaultCc = gs != null ? trimOrNull(gs.getDefaultCcEmail()) : null;

        boolean savedButDisabled = !companyComplete
                && isBlankOrPlaceholder(reqHost)
                && isBlankOrPlaceholder(reqUsername)
                && isBlankOrPlaceholder(reqPassword)
                && gs != null
                && !Boolean.TRUE.equals(gs.getEmailEnabled())
                && !isBlankOrPlaceholder(gs.getSmtpHost())
                && !isBlankOrPlaceholder(gs.getSmtpUsername())
                && !isBlankOrPlaceholder(gs.getSmtpPassword());

        String disabledUsername = savedButDisabled ? gs.getSmtpUsername().trim() : null;

        return new ResolvedMailConfig(host, port, username, password, senderName, replyTo, defaultCc, savedButDisabled, disabledUsername);
    }

    public JavaMailSenderImpl createMailSender(String host, int port, String username, String password) {
        JavaMailSenderImpl sender = new JavaMailSenderImpl();
        sender.setHost(host);
        sender.setPort(port);
        sender.setUsername(username);
        sender.setPassword(password);
        sender.setDefaultEncoding("UTF-8");

        Properties props = sender.getJavaMailProperties();
        props.put("mail.transport.protocol", "smtp");
        props.put("mail.smtp.auth", "true");
        props.put("mail.smtp.connectiontimeout", "10000");
        props.put("mail.smtp.timeout", "15000");
        props.put("mail.smtp.writetimeout", "15000");
        if (port == 465) {
            props.put("mail.smtp.ssl.enable", "true");
        } else {
            props.put("mail.smtp.starttls.enable", "true");
            props.put("mail.smtp.starttls.required", "true");
        }
        return sender;
    }

    public static boolean isBlankOrPlaceholder(String s) {
        if (s == null || s.isBlank()) return true;
        String lower = s.trim().toLowerCase();
        return lower.equals("your-email@gmail.com")
                || lower.equals("your-16-char-app-password")
                || lower.startsWith("change_me");
    }

    private static String trimOrNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static String firstReal(String... values) {
        for (String v : values) {
            if (!isBlankOrPlaceholder(v)) return v.trim();
        }
        return null;
    }

    private static Integer firstNonNull(Integer... values) {
        for (Integer v : values) {
            if (v != null && v > 0) return v;
        }
        return 587;
    }

    public record ResolvedMailConfig(
            String host,
            int port,
            String username,
            String password,
            String senderName,
            String replyToEmail,
            String defaultCcEmail,
            boolean savedButDisabled,
            String disabledUsername
    ) {}
}
