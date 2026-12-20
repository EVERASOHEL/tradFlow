package com.tradflow.accounting.role.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

import java.util.List;
import java.util.UUID;

@Data
public class SetPermissionsRequest {
    @NotNull(message = "permissionIds is required")
    private List<UUID> permissionIds;
}
