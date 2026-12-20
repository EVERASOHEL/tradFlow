package com.tradflow.accounting.auth.dto;

import com.tradflow.accounting.company.dto.CompanySummary;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class LoginResponse {
    private UUID userId;
    private String username;
    private String fullName;
    private String accessToken;
    private String refreshToken;
    private String tokenType;
    private long expiresInMs;
    private List<String> roles;
    private List<String> permissions;
    private List<CompanySummary> companies;
}
