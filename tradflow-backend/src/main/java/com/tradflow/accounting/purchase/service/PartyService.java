package com.tradflow.accounting.purchase.service;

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

import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class PartyService {

    private final PartyRepository partyRepository;
    private final CompanyRepository companyRepository;

    @Transactional
    public List<PartyResponse> getSuppliers(UUID companyId) {
        List<Party> list = (companyId != null)
                ? partyRepository.findAccessibleByCompanyAndType(companyId, "SUPPLIER")
                : partyRepository.findByCompanyIsNullAndActiveTrueOrderByPartyNameAsc();

        if (list.isEmpty()) {
            Company company = (companyId != null) ? companyRepository.findById(companyId).orElse(null) : null;
            Party s1 = Party.builder()
                    .company(company)
                    .partyType("SUPPLIER")
                    .partyName("VEXON Electrical (Wenzhou) Co., Ltd")
                    .contactPerson("Mr. Li Wei")
                    .email("sales@vexonelectric.cn")
                    .phone("+86 577 6278 1234")
                    .country("China")
                    .currencyCode("CNY")
                    .address("No. 88 Liushi Electrical Industrial Zone, Yueqing, Wenzhou, Zhejiang, China")
                    .active(true)
                    .build();
            partyRepository.save(s1);

            Party s2 = Party.builder()
                    .company(company)
                    .partyType("SUPPLIER")
                    .partyName("Zhejiang Chint Electrics Co., Ltd")
                    .contactPerson("Ms. Chen Ming")
                    .email("export@chint.cn")
                    .phone("+86 577 6277 8888")
                    .country("China")
                    .currencyCode("CNY")
                    .address("Chint High-Tech Industrial Zone, Yueqing, Zhejiang, China")
                    .active(true)
                    .build();
            partyRepository.save(s2);

            Party s3 = Party.builder()
                    .company(company)
                    .partyType("SUPPLIER")
                    .partyName("Shanghai Delixi Group Co., Ltd")
                    .contactPerson("Mr. Wang Jun")
                    .email("orders@delixi-electric.com")
                    .phone("+86 21 5888 9900")
                    .country("China")
                    .currencyCode("CNY")
                    .address("Delixi Building, No. 1555 Kaixuan Road, Shanghai, China")
                    .active(true)
                    .build();
            partyRepository.save(s3);

            Party s4 = Party.builder()
                    .company(company)
                    .partyType("SUPPLIER")
                    .partyName("CNC Electric Group Co., Ltd")
                    .contactPerson("Mr. Zhang Heng")
                    .email("sales@cncele.com")
                    .phone("+86 577 6272 6666")
                    .country("China")
                    .currencyCode("CNY")
                    .address("CNC High-Tech Zone, Liushi, Yueqing, Zhejiang, China")
                    .active(true)
                    .build();
            partyRepository.save(s4);

            Party s5 = Party.builder()
                    .company(company)
                    .partyType("SUPPLIER")
                    .partyName("Havells India Industrial Supply Ltd")
                    .contactPerson("Mr. Amit Verma")
                    .email("b2b@havells-supply.in")
                    .phone("+91 98100 88776")
                    .country("India")
                    .currencyCode("INR")
                    .address("14 Industrial Area, Sahibabad, Ghaziabad, Uttar Pradesh")
                    .gstin("09AAAAA1111A1Z1")
                    .active(true)
                    .build();
            partyRepository.save(s5);

            list = (companyId != null)
                    ? partyRepository.findAccessibleByCompanyAndType(companyId, "SUPPLIER")
                    : partyRepository.findByCompanyIsNullAndActiveTrueOrderByPartyNameAsc();
        }

        return list.stream().filter(p -> Boolean.TRUE.equals(p.getActive())).map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional
    public List<PartyResponse> getCustomers(UUID companyId) {
        List<Party> list = (companyId != null)
                ? partyRepository.findAccessibleByCompanyAndType(companyId, "CUSTOMER")
                : partyRepository.findByCompanyIsNullAndActiveTrueOrderByPartyNameAsc();

        if (list.isEmpty()) {
            Company company = (companyId != null) ? companyRepository.findById(companyId).orElse(null) : null;
            Party c1 = Party.builder()
                    .company(company)
                    .partyType("CUSTOMER")
                    .partyName("Apex Electricals & Automation Ltd")
                    .contactPerson("Rajesh Sharma")
                    .email("sales@apexelectricals.in")
                    .phone("+91 98765 43210")
                    .country("India")
                    .currencyCode("INR")
                    .address("Plot 42, Phase II, Okhla Industrial Area, New Delhi")
                    .gstin("07AAAAA0000A1Z5")
                    .active(true)
                    .build();
            partyRepository.save(c1);

            Party c2 = Party.builder()
                    .company(company)
                    .partyType("CUSTOMER")
                    .partyName("Shreeji Power & Controls (Local Retail)")
                    .contactPerson("Bhavik Patel")
                    .email("bhavik@shreejitraders.com")
                    .phone("+91 98250 12345")
                    .country("India")
                    .currencyCode("INR")
                    .address("Market Yard, Station Road, Ahmedabad, Gujarat")
                    .gstin("24BBBBB1111B1Z2")
                    .active(true)
                    .build();
            partyRepository.save(c2);

            Party c3 = Party.builder()
                    .company(company)
                    .partyType("CUSTOMER")
                    .partyName("V-Tech Switchgears Pvt Ltd")
                    .contactPerson("Vikram Malhotra")
                    .email("vikram@vtechswitchgears.com")
                    .phone("+91 97110 55443")
                    .country("India")
                    .currencyCode("INR")
                    .address("Sector 18, Electronic Zone, Gurugram, Haryana")
                    .gstin("06CCCCC2222C1Z8")
                    .active(true)
                    .build();
            partyRepository.save(c3);

            list = (companyId != null)
                    ? partyRepository.findAccessibleByCompanyAndType(companyId, "CUSTOMER")
                    : partyRepository.findByCompanyIsNullAndActiveTrueOrderByPartyNameAsc();
        }

        return list.stream().filter(p -> Boolean.TRUE.equals(p.getActive())).map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<PartyResponse> getParties(UUID companyId) {
        List<Party> list = (companyId != null)
                ? partyRepository.findAccessibleByCompany(companyId)
                : partyRepository.findByCompanyIsNullAndActiveTrueOrderByPartyNameAsc();
        return list.stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public PartyResponse getById(UUID id) {
        return toResponse(partyRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Party not found: " + id)));
    }

    @Transactional
    public PartyResponse create(PartyRequest request) {
        Company company = null;
        if (request.getCompanyId() != null) {
            company = companyRepository.findById(request.getCompanyId())
                    .orElseThrow(() -> new ResourceNotFoundException("Company not found: " + request.getCompanyId()));
        }

        Party party = Party.builder()
                .company(company)
                .partyType(request.getPartyType() != null ? request.getPartyType() : "SUPPLIER")
                .partyName(request.getPartyName().trim())
                .contactPerson(request.getContactPerson())
                .email(request.getEmail())
                .phone(request.getPhone())
                .country(request.getCountry() != null ? request.getCountry() : "China")
                .currencyCode(request.getCurrencyCode() != null ? request.getCurrencyCode() : "CNY")
                .address(request.getAddress())
                .gstin(request.getGstin())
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
            party.setPartyType(request.getPartyType());
        }
        party.setContactPerson(request.getContactPerson());
        party.setEmail(request.getEmail());
        party.setPhone(request.getPhone());
        if (request.getCountry() != null) {
            party.setCountry(request.getCountry());
        }
        if (request.getCurrencyCode() != null) {
            party.setCurrencyCode(request.getCurrencyCode());
        }
        party.setAddress(request.getAddress());
        party.setGstin(request.getGstin());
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

    public PartyResponse toResponse(Party p) {
        return PartyResponse.builder()
                .id(p.getId())
                .companyId(p.getCompany() != null ? p.getCompany().getId() : null)
                .partyType(p.getPartyType())
                .partyName(p.getPartyName())
                .contactPerson(p.getContactPerson())
                .email(p.getEmail())
                .phone(p.getPhone())
                .country(p.getCountry())
                .currencyCode(p.getCurrencyCode())
                .address(p.getAddress())
                .gstin(p.getGstin())
                .active(p.getActive())
                .build();
    }
}

