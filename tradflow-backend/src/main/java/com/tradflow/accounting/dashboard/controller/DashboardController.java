package com.tradflow.accounting.dashboard.controller;

import com.tradflow.accounting.common.response.CommonResponse;
import com.tradflow.accounting.common.response.ResultJson;
import com.tradflow.accounting.dashboard.dto.DashboardDtos.DashboardOverviewResponse;
import com.tradflow.accounting.dashboard.service.DashboardService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
@Tag(name = "Executive Dashboard", description = "Power BI style ERP analytics across Sales, Purchases, Inventory, Finance, AR Aging, GST, and Imports")
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping("/overview")
    @PreAuthorize("hasAuthority('DASHBOARD_VIEW') or hasRole('ADMIN')")
    @Operation(summary = "Get complete dashboard KPIs, monthly Purchase vs Sales trends, peak selling month, top buyers, top products, AR aging, and alerts")
    public ResponseEntity<ResultJson<DashboardOverviewResponse>> getOverview(
            @RequestParam UUID companyId,
            @RequestParam(defaultValue = "12") int months,
            @RequestParam(required = false) UUID customerId,
            @RequestParam(required = false) String transactionType
    ) {
        DashboardOverviewResponse overview = dashboardService.getOverview(companyId, months, customerId, transactionType);
        return CommonResponse.getData(overview, "Dashboard overview loaded");
    }
}

