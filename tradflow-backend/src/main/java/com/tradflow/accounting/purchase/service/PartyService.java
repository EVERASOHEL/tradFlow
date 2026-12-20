package com.tradflow.accounting.purchase.service;

import com.tradflow.accounting.common.exception.BadRequestException;
import com.tradflow.accounting.common.exception.ResourceNotFoundException;
import com.tradflow.accounting.company.entity.Company;
import com.tradflow.accounting.company.repository.CompanyRepository;
import com.tradflow.accounting.purchase.dto.PartyDtos.PartyRequest;
import com.tradflow.accounting.purchase.dto.PartyDtos.PartyResponse;
import com.tradflow.accounting.purchase.entity.Party;
import com.tradflow.accounting.purchase.repository.PartyRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Collections;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

@Service
@RequiredArgsConstructor
public class PartyService {

    private final PartyRepository partyRepository;
    private final CompanyRepository companyRepository;

    @Transactional(readOnly = true)
    public List<PartyResponse> getSuppliers(UUID companyId) {
        if (companyId == null) {
            return Collections.emptyList();
        }
        return partyRepository.findActiveByCompanyAndType(companyId, "SUPPLIER").stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<PartyResponse> getCustomers(UUID companyId) {
        if (companyId == null) {
            return Collections.emptyList();
        }
        return partyRepository.findActiveByCompanyAndType(companyId, "CUSTOMER").stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<PartyResponse> getParties(UUID companyId) {
        if (companyId == null) {
            return Collections.emptyList();
        }
        return partyRepository.findAllByCompanyId(companyId).stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public PartyResponse getById(UUID id) {
        return toResponse(partyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Party not found: " + id)));
    }

    @Transactional
    public PartyResponse create(PartyRequest request) {
        if (request.getCompanyId() == null) {
            throw new BadRequestException("Active Company ID is required to register a party.");
        }
        Company company = companyRepository.findById(request.getCompanyId())
                .orElseThrow(() -> new ResourceNotFoundException("Company not found: " + request.getCompanyId()));

        String partyType = request.getPartyType() != null ? request.getPartyType().toUpperCase() : "SUPPLIER";
        String resolvedAddress = resolveCombinedAddress(request);

        Party party = Party.builder()
                .company(company)
                .partyType(partyType)
                .companyCode(trimOrNull(request.getCompanyCode()))
                .partyName(request.getPartyName().trim())
                .tradeName(trimOrNull(request.getTradeName()))
                .contactPerson(trimOrNull(request.getContactPerson()))
                .email(trimOrNull(request.getEmail()))
                .phone(trimOrNull(request.getPhone()))
                .country(request.getCountry() != null && !request.getCountry().isBlank()
                        ? request.getCountry()
                        : ("CUSTOMER".equals(partyType) ? "India" : "China"))
                .currencyCode(request.getCurrencyCode() != null && !request.getCurrencyCode().isBlank()
                        ? request.getCurrencyCode()
                        : ("CUSTOMER".equals(partyType) ? "INR" : "CNY"))
                .address(resolvedAddress)
                .addressLine1(trimOrNull(request.getAddressLine1()))
                .addressLine2(trimOrNull(request.getAddressLine2()))
                .city(trimOrNull(request.getCity()))
                .stateId(request.getStateId())
                .pincode(trimOrNull(request.getPincode()))
                .gstin(trimOrNull(request.getGstin()))
                .pan(trimOrNull(request.getPan()))
                .financialYearStart(request.getFinancialYearStart())
                .bankName(trimOrNull(request.getBankName()))
                .accountNumber(trimOrNull(request.getAccountNumber()))
                .ifscCode(trimOrNull(request.getIfscCode()))
                .upiId(trimOrNull(request.getUpiId()))
                .active(request.getActive() != null ? request.getActive() : true)
                .build();

        return toResponse(partyRepository.save(party));
    }

    @Transactional
    public PartyResponse update(UUID id, PartyRequest request) {
        Party party = partyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Party not found: " + id));

        if (request.getPartyName() != null && !request.getPartyName().trim().isEmpty()) {
            party.setPartyName(request.getPartyName().trim());
        }
        if (request.getPartyType() != null) {
            party.setPartyType(request.getPartyType().toUpperCase());
        }
        party.setCompanyCode(trimOrNull(request.getCompanyCode()));
        party.setTradeName(trimOrNull(request.getTradeName()));
        party.setContactPerson(trimOrNull(request.getContactPerson()));
        party.setEmail(trimOrNull(request.getEmail()));
        party.setPhone(trimOrNull(request.getPhone()));
        if (request.getCountry() != null) {
            party.setCountry(request.getCountry());
        }
        if (request.getCurrencyCode() != null) {
            party.setCurrencyCode(request.getCurrencyCode());
        }
        party.setAddress(resolveCombinedAddress(request));
        party.setAddressLine1(trimOrNull(request.getAddressLine1()));
        party.setAddressLine2(trimOrNull(request.getAddressLine2()));
        party.setCity(trimOrNull(request.getCity()));
        party.setStateId(request.getStateId());
        party.setPincode(trimOrNull(request.getPincode()));
        party.setGstin(trimOrNull(request.getGstin()));
        party.setPan(trimOrNull(request.getPan()));
        party.setFinancialYearStart(request.getFinancialYearStart());
        party.setBankName(trimOrNull(request.getBankName()));
        party.setAccountNumber(trimOrNull(request.getAccountNumber()));
        party.setIfscCode(trimOrNull(request.getIfscCode()));
        party.setUpiId(trimOrNull(request.getUpiId()));
        if (request.getActive() != null) {
            party.setActive(request.getActive());
        }

        return toResponse(partyRepository.save(party));
    }

    @Transactional
    public void delete(UUID id) {
        Party party = partyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Party not found: " + id));
        party.setActive(false);
        partyRepository.save(party);
    }

    @Transactional
    public PartyResponse toggleActive(UUID id) {
        Party party = partyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Party not found: " + id));
        party.setActive(!Boolean.TRUE.equals(party.getActive()));
        return toResponse(partyRepository.save(party));
    }

    private String resolveCombinedAddress(PartyRequest request) {
        if (request.getAddress() != null && !request.getAddress().isBlank()) {
            return request.getAddress().trim();
        }
        String joined = Stream.of(
                        request.getAddressLine1(),
                        request.getAddressLine2(),
                        request.getCity(),
                        request.getPincode()
                )
                .filter(s -> s != null && !s.isBlank())
                .map(String::trim)
                .collect(Collectors.joining(", "));
        return joined.isBlank() ? null : joined;
    }

    private String trimOrNull(String val) {
        return (val == null || val.isBlank()) ? null : val.trim();
    }

    public PartyResponse toResponse(Party p) {
        return PartyResponse.builder()
                .id(p.getId())
                .companyId(p.getCompany() != null ? p.getCompany().getId() : null)
                .partyType(p.getPartyType())
                .companyCode(p.getCompanyCode())
                .partyName(p.getPartyName())
                .tradeName(p.getTradeName())
                .contactPerson(p.getContactPerson())
                .email(p.getEmail())
                .phone(p.getPhone())
                .country(p.getCountry())
                .currencyCode(p.getCurrencyCode())
                .address(p.getAddress())
                .addressLine1(p.getAddressLine1())
                .addressLine2(p.getAddressLine2())
                .city(p.getCity())
                .stateId(p.getStateId())
                .pincode(p.getPincode())
                .gstin(p.getGstin())
                .pan(p.getPan())
                .financialYearStart(p.getFinancialYearStart())
                .bankName(p.getBankName())
                .accountNumber(p.getAccountNumber())
                .ifscCode(p.getIfscCode())
                .upiId(p.getUpiId())
                .active(p.getActive())
                .build();
    }
}
