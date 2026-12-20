package com.tradflow.accounting.sale.service;

import com.tradflow.accounting.common.exception.ResourceNotFoundException;
import com.tradflow.accounting.company.entity.Company;
import com.tradflow.accounting.company.repository.CompanyRepository;
import com.tradflow.accounting.sale.dto.SaleDtos.SendSaleEmailRequest;
import com.tradflow.accounting.sale.dto.SaleDtos.SendSaleEmailResponse;
import com.tradflow.accounting.sale.entity.Sale;
import com.tradflow.accounting.sale.repository.SaleRepository;
import com.tradflow.accounting.settings.service.GlobalSettingsService;
import com.tradflow.accounting.settings.service.GlobalSettingsService.ResolvedMailConfig;
import jakarta.mail.MessagingException;
import jakarta.mail.internet.AddressException;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.util.HtmlUtils;

import java.io.UnsupportedEncodingException;
import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class SaleEmailService {

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd-MM-yyyy");

    private final SaleRepository saleRepository;
    private final CompanyRepository companyRepository;
    private final SaleInvoicePdfGenerator saleInvoicePdfGenerator;
    private final GlobalSettingsService globalSettingsService;

    @Transactional
    public SendSaleEmailResponse sendInvoiceEmail(UUID saleId, SendSaleEmailRequest req) {
        Sale sale = saleRepository.findById(saleId)
                .orElseThrow(() -> new ResourceNotFoundException("Sale invoice not found: " + saleId));

        Company company = sale.getCompany();
        if (company == null) {
            throw new IllegalStateException("Sale invoice is missing associated company.");
        }

        ResolvedMailConfig resolved = globalSettingsService.resolveEffectiveMailConfig(
                company,
                req.getSmtpHost(),
                req.getSmtpPort(),
                req.getSmtpUsername(),
                req.getSmtpPassword()
        );

        String host = resolved.host();
        int port = resolved.port();
        String username = resolved.username();
        String password = resolved.password();

        if (isBlank(host) || isBlank(username) || isBlank(password)) {
            if (resolved.savedButDisabled()) {
                throw new IllegalArgumentException(
                        "Global Email Sending is turned OFF for " + resolved.disabledUsername()
                                + ". Please turn ON 'Enable Global Email Sending' in Settings -> Global Config -> Email Config.");
            }
            throw new IllegalArgumentException(
                    "Email sending is not configured yet. Please configure Email Send Settings in Settings -> Global Config.");
        }

        String rawToEmail = !isBlank(req.getToEmail())
                ? req.getToEmail()
                : (sale.getCustomer() != null ? sale.getCustomer().getEmail() : null);

        if (isBlank(rawToEmail)) {
            throw new IllegalArgumentException("Recipient email address is required.");
        }

        InternetAddress[] toAddresses = parseAndValidateEmails(rawToEmail, "recipient");
        String effectiveCc = firstNonBlank(req.getCcEmail(), resolved.defaultCcEmail());
        InternetAddress[] ccAddresses = isBlank(effectiveCc)
                ? new InternetAddress[0]
                : parseAndValidateEmails(effectiveCc, "CC");

        boolean smtpSaved = false;
        if (Boolean.TRUE.equals(req.getSaveSmtpSettings())
                && !isBlank(req.getSmtpHost())
                && !isBlank(req.getSmtpUsername())) {
            company.setSmtpHost(host);
            company.setSmtpPort(port);
            company.setSmtpUsername(username);
            if (!isBlank(req.getSmtpPassword())) {
                company.setSmtpPassword(req.getSmtpPassword().trim());
            }
            companyRepository.save(company);
            smtpSaved = true;
        }

        boolean attachPdf = req.getAttachPdf() == null || Boolean.TRUE.equals(req.getAttachPdf());
        String attachmentName = buildPdfFilename(sale.getInvoiceNumber());
        byte[] pdfBytes = attachPdf ? saleInvoicePdfGenerator.generate(sale) : null;

        JavaMailSenderImpl mailSender = globalSettingsService.createMailSender(host, port, username, password);
        String companyDisplay = !isBlank(company.getCompanyName())
                ? company.getCompanyName().trim()
                : (!isBlank(resolved.senderName()) ? resolved.senderName() : "TradeFlow ERP");
        String subject = req.getSubject().trim();

        try {
            MimeMessage mimeMessage = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mimeMessage, attachPdf, "UTF-8");
            try {
                helper.setFrom(new InternetAddress(username, companyDisplay, "UTF-8"));
            } catch (UnsupportedEncodingException e) {
                helper.setFrom(username);
            }
            if (!isBlank(resolved.replyToEmail())) {
                helper.setReplyTo(resolved.replyToEmail());
            }
            helper.setTo(toAddresses);
            if (ccAddresses.length > 0) {
                helper.setCc(ccAddresses);
            }
            helper.setSubject(subject);
            helper.setText(buildHtmlBody(sale, company, req.getMessage(), attachPdf), true);

            if (attachPdf && pdfBytes != null) {
                helper.addAttachment(attachmentName, new ByteArrayResource(pdfBytes), "application/pdf");
            }

            mailSender.send(mimeMessage);
            log.info("Sent invoice email {} to {} via SMTP {}:{}",
                    sale.getInvoiceNumber(), rawToEmail, host, port);
        } catch (MailAuthenticationException ex) {
            log.warn("SMTP authentication failed for user {} on {}: {}", username, host, ex.getMessage());
            throw new IllegalArgumentException(
                    "SMTP authentication failed. For Gmail, enable 2-Step Verification and use a 16-character App Password.");
        } catch (MailException | MessagingException ex) {
            log.error("Failed to send invoice email {} to {}: {}", sale.getInvoiceNumber(), rawToEmail, ex.getMessage(), ex);
            throw new IllegalStateException("Failed to send email: " + ex.getMessage(), ex);
        }

        return SendSaleEmailResponse.builder()
                .saleId(sale.getId())
                .invoiceNumber(sale.getInvoiceNumber())
                .toEmail(rawToEmail.trim())
                .ccEmail(isBlank(effectiveCc) ? null : effectiveCc.trim())
                .subject(subject)
                .pdfAttached(attachPdf)
                .attachmentName(attachPdf ? attachmentName : null)
                .smtpSaved(smtpSaved)
                .sentAt(LocalDateTime.now())
                .build();
    }

    private InternetAddress[] parseAndValidateEmails(String raw, String fieldLabel) {
        String[] parts = raw.split("[,;]+");
        List<InternetAddress> list = new ArrayList<>();
        for (String part : parts) {
            String trimmed = part == null ? "" : part.trim();
            if (trimmed.isEmpty()) continue;
            try {
                InternetAddress addr = new InternetAddress(trimmed, true);
                list.add(addr);
            } catch (AddressException e) {
                throw new IllegalArgumentException("Invalid " + fieldLabel + " email address: " + trimmed);
            }
        }
        if (list.isEmpty()) {
            throw new IllegalArgumentException("At least one valid " + fieldLabel + " email address is required.");
        }
        return list.toArray(new InternetAddress[0]);
    }

    private String buildHtmlBody(Sale sale, Company company, String rawMessage, boolean attachPdf) {
        String companyName = HtmlUtils.htmlEscape(nonEmpty(company.getCompanyName(), "Company"));
        String customerName = HtmlUtils.htmlEscape(sale.getCustomer() != null ? nonEmpty(sale.getCustomer().getPartyName(), "Customer") : "Customer");
        String invNo = HtmlUtils.htmlEscape(nonEmpty(sale.getInvoiceNumber(), "—"));
        String invDate = sale.getInvoiceDate() != null ? sale.getInvoiceDate().format(DATE_FMT) : "—";
        String grandTotal = formatInr(sale.getGrandTotal());
        String outstanding = formatInr(sale.getOutstandingAmount());
        String docLabel = Boolean.TRUE.equals(sale.getIsTemporary())
                ? "Proforma Invoice"
                : ("NON_GST".equalsIgnoreCase(sale.getTransactionType()) ? "Commercial Invoice" : "Tax Invoice");

        String messageHtml;
        if (isBlank(rawMessage)) {
            messageHtml = "<p>Dear " + customerName + ",</p>"
                    + "<p>Please find attached your " + docLabel + " <strong>" + invNo + "</strong> dated <strong>" + invDate + "</strong>.</p>";
        } else {
            messageHtml = "<p style=\"white-space:pre-line;line-height:1.55;margin:0 0 16px 0;\">"
                    + HtmlUtils.htmlEscape(rawMessage.trim()).replace("\r\n", "\n").replace("\n", "<br/>")
                    + "</p>";
        }

        StringBuilder footer = new StringBuilder();
        if (!isBlank(company.getPhone())) {
            footer.append("Phone: ").append(HtmlUtils.htmlEscape(company.getPhone()));
        }
        if (!isBlank(company.getEmail())) {
            if (footer.length() > 0) footer.append(" &nbsp;|&nbsp; ");
            footer.append("Email: ").append(HtmlUtils.htmlEscape(company.getEmail()));
        }
        if (!isBlank(company.getGstin())) {
            if (footer.length() > 0) footer.append(" &nbsp;|&nbsp; ");
            footer.append("GSTIN: ").append(HtmlUtils.htmlEscape(company.getGstin()));
        }

        String attachmentNote = attachPdf
                ? "<p style=\"font-size:12.5px;color:#475569;margin:14px 0 0 0;\">Attachment: <strong>"
                  + HtmlUtils.htmlEscape(buildPdfFilename(sale.getInvoiceNumber())) + "</strong></p>"
                : "";

        return """
                <div style="font-family:Arial,Helvetica,sans-serif;background:#f8fafc;padding:24px;color:#0f172a;">
                  <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
                    <div style="background:#0f172a;color:#ffffff;padding:16px 22px;">
                      <div style="font-size:17px;font-weight:700;">%s</div>
                      <div style="font-size:12px;color:#94a3b8;margin-top:2px;">%s &bull; %s</div>
                    </div>
                    <div style="padding:22px;font-size:14px;line-height:1.55;color:#1e293b;">
                      %s
                      <table style="width:100%%;border-collapse:collapse;margin-top:12px;border:1px solid #e2e8f0;border-radius:6px;">
                        <tr style="background:#f1f5f9;">
                          <td style="padding:9px 12px;font-size:12px;color:#64748b;border-bottom:1px solid #e2e8f0;">Invoice Number</td>
                          <td style="padding:9px 12px;font-size:13px;font-weight:700;text-align:right;border-bottom:1px solid #e2e8f0;">%s</td>
                        </tr>
                        <tr>
                          <td style="padding:9px 12px;font-size:12px;color:#64748b;border-bottom:1px solid #e2e8f0;">Invoice Date</td>
                          <td style="padding:9px 12px;font-size:13px;font-weight:600;text-align:right;border-bottom:1px solid #e2e8f0;">%s</td>
                        </tr>
                        <tr style="background:#f1f5f9;">
                          <td style="padding:9px 12px;font-size:12px;color:#64748b;border-bottom:1px solid #e2e8f0;">Billed To</td>
                          <td style="padding:9px 12px;font-size:13px;font-weight:600;text-align:right;border-bottom:1px solid #e2e8f0;">%s</td>
                        </tr>
                        <tr>
                          <td style="padding:9px 12px;font-size:12px;color:#64748b;border-bottom:1px solid #e2e8f0;">Grand Total</td>
                          <td style="padding:9px 12px;font-size:14px;font-weight:700;color:#0f172a;text-align:right;border-bottom:1px solid #e2e8f0;">&#8377;%s</td>
                        </tr>
                        <tr style="background:#f1f5f9;">
                          <td style="padding:9px 12px;font-size:12px;color:#64748b;">Balance Due</td>
                          <td style="padding:9px 12px;font-size:13px;font-weight:700;color:#b45309;text-align:right;">&#8377;%s</td>
                        </tr>
                      </table>
                      %s
                    </div>
                    <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:12px 22px;font-size:11.5px;color:#64748b;">
                      %s
                    </div>
                  </div>
                </div>
                """.formatted(
                companyName,
                HtmlUtils.htmlEscape(docLabel),
                invNo,
                messageHtml,
                invNo,
                invDate,
                customerName,
                grandTotal,
                outstanding,
                attachmentNote,
                footer.length() > 0 ? footer.toString() : companyName
        );
    }

    public static String buildPdfFilename(String invoiceNumber) {
        String safe = (invoiceNumber == null || invoiceNumber.isBlank())
                ? "Invoice"
                : invoiceNumber.replaceAll("[^A-Za-z0-9_-]", "_");
        return "Tax_Invoice_" + safe + ".pdf";
    }

    private String formatInr(BigDecimal val) {
        BigDecimal v = val == null ? BigDecimal.ZERO : val;
        NumberFormat nf = NumberFormat.getNumberInstance(Locale.forLanguageTag("en-IN"));
        nf.setMinimumFractionDigits(2);
        nf.setMaximumFractionDigits(2);
        return nf.format(v);
    }

    private static String firstNonBlank(String... values) {
        if (values == null) return null;
        for (String v : values) {
            if (!isBlank(v)) return v;
        }
        return null;
    }

    private static Integer firstNonNull(Integer... values) {
        if (values == null) return null;
        for (Integer v : values) {
            if (v != null && v > 0) return v;
        }
        return null;
    }

    private static boolean isBlank(String v) {
        return v == null || v.trim().isEmpty();
    }

    private static String nonEmpty(String v, String fallback) {
        return isBlank(v) ? fallback : v.trim();
    }
}
