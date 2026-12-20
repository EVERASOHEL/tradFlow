package com.tradflow.accounting.settings.controller;

import com.tradflow.accounting.common.response.CommonResponse;
import com.tradflow.accounting.common.response.ResultJson;
import com.tradflow.accounting.settings.dto.GlobalSettingsDtos.*;
import com.tradflow.accounting.settings.service.GlobalSettingsService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/settings/global")
@RequiredArgsConstructor
@Tag(name = "Global Settings", description = "System-wide ERP configuration (General defaults, Invoicing, Stock, Imports, and Optional Email)")
public class GlobalSettingsController {

    private final GlobalSettingsService globalSettingsService;

    @GetMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Get full Global ERP Configuration (Admin)")
    public ResponseEntity<ResultJson<GlobalConfigResponse>> getGlobalConfig() {
        return CommonResponse.getData(globalSettingsService.getGlobalConfig());
    }

    @PutMapping
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Save Global ERP Configuration (Admin)")
    public ResponseEntity<ResultJson<GlobalConfigResponse>> updateGlobalConfig(
            @RequestBody UpdateGlobalConfigRequest request
    ) {
        return CommonResponse.getData(
                globalSettingsService.updateGlobalConfig(request),
                "Global configuration saved successfully"
        );
    }

    @GetMapping("/preferences")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Get non-sensitive global ERP defaults for authenticated workspace users")
    public ResponseEntity<ResultJson<GlobalConfigResponse>> getGlobalPreferences() {
        return CommonResponse.getData(globalSettingsService.getGlobalConfig());
    }

    @GetMapping("/email/status")
    @PreAuthorize("isAuthenticated()")
    @Operation(summary = "Check whether Global Email sending is configured for active workspace users")
    public ResponseEntity<ResultJson<GlobalEmailConfigResponse>> getGlobalEmailStatus() {
        return CommonResponse.getData(globalSettingsService.getEmailConfig());
    }

    @GetMapping("/email")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Get Global Email Send configuration (Admin)")
    public ResponseEntity<ResultJson<GlobalEmailConfigResponse>> getGlobalEmailConfig() {
        return CommonResponse.getData(globalSettingsService.getEmailConfig());
    }

    @PutMapping("/email")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Save Global Email Send configuration (Admin)")
    public ResponseEntity<ResultJson<GlobalEmailConfigResponse>> updateGlobalEmailConfig(
            @RequestBody UpdateGlobalEmailConfigRequest request
    ) {
        return CommonResponse.getData(
                globalSettingsService.updateEmailConfig(request),
                "Global email configuration saved successfully"
        );
    }

    @PostMapping("/email/test")
    @PreAuthorize("hasRole('ADMIN')")
    @Operation(summary = "Send a test email using Global Email configuration")
    public ResponseEntity<ResultJson<TestGlobalEmailResponse>> sendTestEmail(
            @RequestBody TestGlobalEmailRequest request
    ) {
        return CommonResponse.getData(
                globalSettingsService.sendTestEmail(request),
                "Test email sent successfully"
        );
    }
}
