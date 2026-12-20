package com.tradflow.accounting.purchase.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.*;

import java.time.LocalDate;
import java.util.UUID;

public class PartyDtos {

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PartyRequest {
        private UUID companyId;

        @Builder.Default
        private String partyType = "SUPPLIER";

        private String companyCode;

        @NotBlank(message = "Party name is required")
        private String partyName;

        private String tradeName;
        private String contactPerson;
        private String email;
        private String phone;
        private String country;
        private String currencyCode;
        private String address;
        private String addressLine1;
        private String addressLine2;
        private String city;
        private Long stateId;
        private String pincode;
        private String gstin;
        private String pan;
        private LocalDate financialYearStart;
        private String bankName;
        private String accountNumber;
        private String ifscCode;
        private String upiId;
        private Boolean active;
    }

    @Getter
    @Setter
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class PartyResponse {
        private UUID id;
        private UUID companyId;
        private String partyType;
        private String companyCode;
        private String partyName;
        private String tradeName;
        private String contactPerson;
        private String email;
        private String phone;
        private String country;
        private String currencyCode;
        private String address;
        private String addressLine1;
        private String addressLine2;
        private String city;
        private Long stateId;
        private String pincode;
        private String gstin;
        private String pan;
        private LocalDate financialYearStart;
        private String bankName;
        private String accountNumber;
        private String ifscCode;
        private String upiId;
        private Boolean active;
    }
}
