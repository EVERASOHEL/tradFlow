package com.tradflow.accounting.company.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class CompanySummary {
    private UUID id;
    private String companyCode;
    private String companyName;
    private String tradeName;
    private Boolean isDefault;
    private Boolean active;
}
