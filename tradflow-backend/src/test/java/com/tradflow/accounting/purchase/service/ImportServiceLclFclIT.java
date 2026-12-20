package com.tradflow.accounting.purchase.service;

import com.tradflow.accounting.company.entity.Company;
import com.tradflow.accounting.company.repository.CompanyRepository;
import com.tradflow.accounting.purchase.dto.ImportDtos.*;
import com.tradflow.accounting.purchase.entity.Party;
import com.tradflow.accounting.purchase.repository.PartyRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class ImportServiceLclFclIT {

    @Autowired private ImportService importService;
    @Autowired private CompanyRepository companyRepository;
    @Autowired private PartyRepository partyRepository;

    @Test
    void supportsBookingFilteringAndUpdatingBothLclAndFclShipments() {
        Company company = companyRepository.save(Company.builder()
                .companyCode("IMP-CO")
                .companyName("Vexon Global Imports")
                .currencyCode("INR")
                .active(true)
                .build());

        Party supplier = partyRepository.save(Party.builder()
                .company(company)
                .partyType("SUPPLIER")
                .partyName("Wenzhou Electrical OEM")
                .country("China")
                .active(true)
                .build());

        // 1. Book LCL Shipment (PER_CBM agent fee calculation)
        ImportCreateRequest lclReq = ImportCreateRequest.builder()
                .companyId(company.getId())
                .importNumber("IMP-LCL-101")
                .supplierId(supplier.getId())
                .orderDate(LocalDate.now())
                .shipmentMode("LCL")
                .totalCbm(new BigDecimal("6.500"))
                .totalWeightKg(new BigDecimal("1200.00"))
                .totalBoxes(45)
                .totalRmb(new BigDecimal("20000.00"))
                .exchangeRate(new BigDecimal("14.00"))
                .agentFeeBasis("PER_CBM")
                .agentRate(new BigDecimal("2000.00"))
                .transportationExpense(new BigDecimal("18000.00"))
                .totalImportExpense(new BigDecimal("25000.00"))
                .advancePercentage(new BigDecimal("30.00"))
                .build();

        ImportResponse lcl = importService.create(lclReq, null);
        assertThat(lcl.getShipmentMode()).isEqualTo("LCL");
        assertThat(lcl.getContainerCount()).isZero();
        assertThat(lcl.getTotalPurchaseValue()).isEqualByComparingTo("280000.00");
        assertThat(lcl.getAgentCharges()).isEqualByComparingTo("13000.00"); // 6.5 * 2000
        assertThat(lcl.getAdvanceAmount()).isEqualByComparingTo("84000.00");
        assertThat(lcl.getLandedCost()).isEqualByComparingTo("336000.00"); // 280k + 13k + 18k + 25k

        // 2. Book FCL Shipment (PER_CONTAINER agent fee calculation)
        ImportCreateRequest fclReq = ImportCreateRequest.builder()
                .companyId(company.getId())
                .importNumber("IMP-FCL-202")
                .supplierId(supplier.getId())
                .orderDate(LocalDate.now())
                .shipmentMode("FCL")
                .containerSize("40HC")
                .containerCount(2)
                .containerNumber("MSCU9012345, MSCU9012346")
                .blNumber("COSU77123456")
                .totalCbm(new BigDecimal("138.000"))
                .totalBoxes(620)
                .totalRmb(new BigDecimal("150000.00"))
                .exchangeRate(new BigDecimal("14.00"))
                .agentFeeBasis("PER_CONTAINER")
                .agentRate(new BigDecimal("35000.00"))
                .transportationExpense(new BigDecimal("180000.00"))
                .totalImportExpense(new BigDecimal("320000.00"))
                .advancePercentage(new BigDecimal("30.00"))
                .build();

        ImportResponse fcl = importService.create(fclReq, null);
        assertThat(fcl.getShipmentMode()).isEqualTo("FCL");
        assertThat(fcl.getContainerSize()).isEqualTo("40HC");
        assertThat(fcl.getContainerCount()).isEqualTo(2);
        assertThat(fcl.getTotalPurchaseValue()).isEqualByComparingTo("2100000.00");
        assertThat(fcl.getAgentCharges()).isEqualByComparingTo("70000.00"); // 2 * 35000
        assertThat(fcl.getLandedCost()).isEqualByComparingTo("2670000.00");

        // 3. Mode Filtering
        Page<ImportResponse> fclOnly = importService.getPage(company.getId(), null, null, "FCL", PageRequest.of(0, 10));
        assertThat(fclOnly.getContent()).extracting(ImportResponse::getImportNumber).containsExactly("IMP-FCL-202");

        Page<ImportResponse> lclOnly = importService.getPage(company.getId(), null, null, "LCL", PageRequest.of(0, 10));
        assertThat(lclOnly.getContent()).extracting(ImportResponse::getImportNumber).containsExactly("IMP-LCL-101");

        // 4. Reject invalid shipment mode
        ImportCreateRequest badReq = ImportCreateRequest.builder()
                .companyId(company.getId())
                .importNumber("IMP-BAD-999")
                .shipmentMode("AIR_ONLY")
                .build();
        assertThatThrownBy(() -> importService.create(badReq, null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Unsupported shipment mode");
    }
}
