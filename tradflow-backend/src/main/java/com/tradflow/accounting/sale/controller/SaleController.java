package com.tradflow.accounting.sale.controller;

import com.tradflow.accounting.common.response.CommonResponse;
import com.tradflow.accounting.common.response.ResultJson;
import com.tradflow.accounting.sale.dto.SaleDtos.*;
import com.tradflow.accounting.sale.entity.Sale;
import com.tradflow.accounting.sale.repository.SaleRepository;
import com.tradflow.accounting.sale.service.SaleEmailService;
import com.tradflow.accounting.sale.service.SaleInvoicePdfGenerator;
import com.tradflow.accounting.sale.service.SaleService;
import com.tradflow.accounting.common.exception.ResourceNotFoundException;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.transaction.annotation.Transactional;
import com.tradflow.accounting.security.context.SecurityUser;
import com.tradflow.accounting.user.entity.User;
import com.tradflow.accounting.user.repository.UserRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/sales")
@RequiredArgsConstructor
@Tag(name = "Sales Management", description = "GST and Non-GST Sales Invoices with real-time stock reduction")
public class SaleController {

    private final SaleService saleService;
    private final SaleEmailService saleEmailService;
    private final SaleInvoicePdfGenerator saleInvoicePdfGenerator;
    private final SaleRepository saleRepository;
    private final UserRepository userRepository;

    @GetMapping
    @PreAuthorize("hasAuthority('SALE_VIEW') or hasRole('ADMIN')")
    @Operation(summary = "Get paginated list of sales invoices with filters")
    public ResponseEntity<ResultJson<List<SaleResponse>>> getPage(
            @RequestParam(required = false) UUID companyId,
            @RequestParam(required = false) UUID customerId,
            @RequestParam(required = false) String transactionType,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) Boolean isTemporary,
            @PageableDefault(size = 20) Pageable pageable
    ) {
        Page<SaleResponse> page = saleService.getPage(companyId, customerId, transactionType, status, search, isTemporary, pageable);
        return CommonResponse.getData(page, "Sales invoices retrieved successfully");
    }

    @GetMapping("/{id}")
    @PreAuthorize("hasAuthority('SALE_VIEW') or hasRole('ADMIN')")
    @Operation(summary = "Get sale invoice details by ID")
    public ResponseEntity<ResultJson<SaleResponse>> getById(@PathVariable UUID id) {
        SaleResponse response = saleService.getById(id);
        return CommonResponse.getData(response, "Sale invoice details retrieved");
    }

    @PostMapping
    @PreAuthorize("hasAuthority('SALE_CREATE') or hasRole('ADMIN')")
    @Operation(summary = "Create GST or Non-GST sales invoice and deduct stock")
    public ResponseEntity<ResultJson<SaleResponse>> create(
            @Valid @RequestBody SaleRequest request,
            Authentication authentication
    ) {
        User user = resolveUser(authentication);
        SaleResponse response = saleService.create(request, user);
        return CommonResponse.created(response, "Sale invoice recorded successfully and stock updated");
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAuthority('SALE_UPDATE') or hasAuthority('SALE_CREATE') or hasRole('ADMIN')")
    @Operation(summary = "Update sales invoice and auto-adjust stock")
    public ResponseEntity<ResultJson<SaleResponse>> update(
            @PathVariable UUID id,
            @Valid @RequestBody SaleRequest request,
            Authentication authentication
    ) {
        User user = resolveUser(authentication);
        SaleResponse response = saleService.update(id, request, user);
        return CommonResponse.getData(response, "Sale invoice updated successfully and stock adjusted");
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasAuthority('SALE_DELETE') or hasRole('ADMIN')")
    @Operation(summary = "Cancel sales invoice and restore stock")
    public ResponseEntity<ResultJson<SaleResponse>> cancel(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        User user = resolveUser(authentication);
        SaleResponse response = saleService.cancel(id, user);
        return CommonResponse.getData(response, "Sale invoice cancelled and stock restored");
    }

    @PostMapping("/{id}/send-email")
    @PreAuthorize("hasAuthority('SALE_VIEW') or hasAuthority('SALE_CREATE') or hasRole('ADMIN')")
    @Operation(summary = "Send sales tax invoice email with A4 PDF attachment")
    public ResponseEntity<ResultJson<SendSaleEmailResponse>> sendEmail(
            @PathVariable UUID id,
            @Valid @RequestBody SendSaleEmailRequest request
    ) {
        SendSaleEmailResponse response = saleEmailService.sendInvoiceEmail(id, request);
        return CommonResponse.getData(response, "Invoice email sent successfully to " + response.getToEmail());
    }

    @GetMapping("/{id}/pdf")
    @Transactional(readOnly = true)
    @PreAuthorize("hasAuthority('SALE_VIEW') or hasRole('ADMIN')")
    @Operation(summary = "Download A4 Tax Invoice PDF for a sale")
    public ResponseEntity<byte[]> downloadPdf(@PathVariable UUID id) {
        Sale sale = saleRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sale invoice not found: " + id));
        byte[] pdfBytes = saleInvoicePdfGenerator.generate(sale);
        String filename = SaleEmailService.buildPdfFilename(sale.getInvoiceNumber());
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_PDF);
        headers.setContentDisposition(ContentDisposition.attachment().filename(filename).build());
        return ResponseEntity.ok().headers(headers).body(pdfBytes);
    }

    private User resolveUser(Authentication authentication) {
        if (authentication != null && authentication.getPrincipal() instanceof SecurityUser secUser) {
            return userRepository.findById(secUser.getUserId()).orElse(null);
        }
        return null;
    }
}
