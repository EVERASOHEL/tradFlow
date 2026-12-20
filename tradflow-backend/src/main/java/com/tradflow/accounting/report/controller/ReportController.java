package com.tradflow.accounting.report.controller;

import com.tradflow.accounting.common.response.CommonResponse;
import com.tradflow.accounting.common.response.ResultJson;
import com.tradflow.accounting.report.dto.ReportDtos.*;
import com.tradflow.accounting.report.service.ReportExporter;
import com.tradflow.accounting.report.service.ReportService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.Locale;
import java.util.UUID;

@RestController
@RequestMapping("/api/reports")
@RequiredArgsConstructor
@Tag(name = "Reports Center", description = "Filterable ERP reports across Sales, Purchases, Parties, Products, Stock, GST, Finance, and China Imports with PDF, Excel, CSV, and JSON export")
public class ReportController {

    private final ReportService reportService;
    private final ReportExporter reportExporter;

    @GetMapping("/filters")
    @PreAuthorize("hasAuthority('REPORT_VIEW') or hasAuthority('FINANCE_REPORT_VIEW') or hasRole('ADMIN')")
    @Operation(summary = "Get available report catalog and filter dropdown options")
    public ResponseEntity<ResultJson<ReportFilterOptionsResponse>> getFilters(@RequestParam UUID companyId) {
        return CommonResponse.getData(reportService.getFilterOptions(companyId), "Report filters loaded");
    }

    @GetMapping("/preview")
    @PreAuthorize("hasAuthority('REPORT_VIEW') or hasAuthority('FINANCE_REPORT_VIEW') or hasRole('ADMIN')")
    @Operation(summary = "Preview filtered ERP report data with KPIs and totals")
    public ResponseEntity<ResultJson<ReportPreviewResponse>> preview(
            @RequestParam UUID companyId,
            @RequestParam(defaultValue = "SALES_REGISTER") ReportType reportType,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) UUID partyId,
            @RequestParam(required = false) UUID productId,
            @RequestParam(required = false) String partyType,
            @RequestParam(required = false) String transactionType,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Boolean onlyWithDue,
            @RequestParam(required = false) String search
    ) {
        ReportFilterRequest req = ReportFilterRequest.builder()
                .companyId(companyId)
                .reportType(reportType)
                .startDate(startDate)
                .endDate(endDate)
                .partyId(partyId)
                .productId(productId)
                .partyType(partyType)
                .transactionType(transactionType)
                .status(status)
                .onlyWithDue(onlyWithDue)
                .search(search)
                .build();
        return CommonResponse.getData(reportService.generateReport(req), "Report generated successfully");
    }

    @GetMapping("/export")
    @PreAuthorize("hasAuthority('REPORT_EXPORT') or hasAuthority('REPORT_VIEW') or hasAuthority('FINANCE_REPORT_VIEW') or hasRole('ADMIN')")
    @Operation(summary = "Export filtered report in PDF, XLSX (Excel), CSV, or JSON format")
    public ResponseEntity<byte[]> exportReport(
            @RequestParam UUID companyId,
            @RequestParam(defaultValue = "SALES_REGISTER") ReportType reportType,
            @RequestParam(defaultValue = "PDF") ExportFormat format,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) UUID partyId,
            @RequestParam(required = false) UUID productId,
            @RequestParam(required = false) String partyType,
            @RequestParam(required = false) String transactionType,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Boolean onlyWithDue,
            @RequestParam(required = false) String search
    ) {
        ReportFilterRequest req = ReportFilterRequest.builder()
                .companyId(companyId)
                .reportType(reportType)
                .startDate(startDate)
                .endDate(endDate)
                .partyId(partyId)
                .productId(productId)
                .partyType(partyType)
                .transactionType(transactionType)
                .status(status)
                .onlyWithDue(onlyWithDue)
                .search(search)
                .build();

        ReportPreviewResponse report = reportService.generateReport(req);
        byte[] bytes = reportExporter.export(report, format);

        String ext = format.name().toLowerCase(Locale.ENGLISH);
        String filename = reportType.name().toLowerCase(Locale.ENGLISH) + "_" + LocalDate.now() + "." + ext;

        MediaType mediaType = switch (format) {
            case PDF -> MediaType.APPLICATION_PDF;
            case XLSX -> MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            case CSV -> MediaType.parseMediaType("text/csv; charset=UTF-8");
            case JSON -> MediaType.APPLICATION_JSON;
        };

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(mediaType);
        headers.setContentDisposition(ContentDisposition.attachment().filename(filename).build());
        return ResponseEntity.ok().headers(headers).body(bytes);
    }
}

