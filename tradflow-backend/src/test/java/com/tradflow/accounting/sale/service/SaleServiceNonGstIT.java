package com.tradflow.accounting.sale.service;

import com.tradflow.accounting.company.entity.Company;
import com.tradflow.accounting.company.repository.CompanyRepository;
import com.tradflow.accounting.finance.entity.BankAccount;
import com.tradflow.accounting.finance.entity.FinancialTransaction;
import com.tradflow.accounting.finance.repository.BankAccountRepository;
import com.tradflow.accounting.finance.repository.FinancialTransactionRepository;
import com.tradflow.accounting.product.entity.Product;
import com.tradflow.accounting.product.repository.ProductRepository;
import com.tradflow.accounting.purchase.entity.Party;
import com.tradflow.accounting.purchase.repository.PartyRepository;
import com.tradflow.accounting.sale.dto.SaleDtos.SaleItemRequest;
import com.tradflow.accounting.sale.dto.SaleDtos.SaleRequest;
import com.tradflow.accounting.sale.dto.SaleDtos.SaleResponse;
import com.tradflow.accounting.sale.entity.Sale;
import com.tradflow.accounting.sale.repository.SaleRepository;
import com.tradflow.accounting.stock.entity.StockMovement;
import com.tradflow.accounting.stock.repository.StockMovementRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class SaleServiceNonGstIT {

    @Autowired private SaleService saleService;
    @Autowired private SaleInvoicePdfGenerator pdfGenerator;
    @Autowired private CompanyRepository companyRepository;
    @Autowired private PartyRepository partyRepository;
    @Autowired private ProductRepository productRepository;
    @Autowired private BankAccountRepository bankAccountRepository;
    @Autowired private FinancialTransactionRepository transactionRepository;
    @Autowired private StockMovementRepository stockMovementRepository;
    @Autowired private SaleRepository saleRepository;

    @Test
    void nonGstInvoiceCalculatesZeroTaxDeductsRestoresStockAndGeneratesPdf() {
        Company company = companyRepository.save(Company.builder()
                .companyCode("NGST-CO")
                .companyName("Vexon Non-GST Test Electric")
                .gstin("24ABCDE1234F1Z5")
                .stateId(24L)
                .currencyCode("INR")
                .active(true)
                .build());

        Party buyer = partyRepository.save(Party.builder()
                .company(company)
                .partyType("CUSTOMER")
                .partyName("Shreeji Commercial Buyer")
                .stateId(24L)
                .city("Ahmedabad")
                .active(true)
                .build());

        Product product = productRepository.save(Product.builder()
                .company(company)
                .productCode("NGST-MCB-100")
                .productName("100A Commercial MCB")
                .hsnCode("85362010")
                .purchasePrice(new BigDecimal("500.00"))
                .sellingPrice(new BigDecimal("1000.00"))
                .currentStock(new BigDecimal("20"))
                .minimumStock(new BigDecimal("2"))
                .active(true)
                .build());

        BankAccount bank = bankAccountRepository.save(BankAccount.builder()
                .company(company)
                .accountName("Main Bank Account")
                .accountType("BANK")
                .currentBalance(new BigDecimal("10000.00"))
                .isDefault(true)
                .active(true)
                .build());

        // 1. Create Real Non-GST Invoice (even with GSTIN company & taxRate=18 in request, tax must be 0)
        // Line: 5 * 1000.00 = 5000.00; 10% discount = 500.00; net = 4500.00
        // + otherCharges 49.60 = 4549.60 -> roundOff +0.40 -> grandTotal = 4550.00
        SaleRequest createReq = new SaleRequest(
                company.getId(),
                "INV-NGST-001",
                LocalDate.now(),
                buyer.getId(),
                "NON_GST",
                "BANK",
                new BigDecimal("49.60"),
                null,
                new BigDecimal("2000.00"),
                "Commercial Non-GST supply",
                false,
                List.of(new SaleItemRequest(
                        product.getId(),
                        new BigDecimal("5"),
                        new BigDecimal("1000.00"),
                        new BigDecimal("10"),
                        new BigDecimal("18")
                ))
        );

        SaleResponse created = saleService.create(createReq, null);

        assertThat(created.getTransactionType()).isEqualTo("NON_GST");
        assertThat(created.getSubtotal()).isEqualByComparingTo("5000.00");
        assertThat(created.getDiscountAmount()).isEqualByComparingTo("500.00");
        assertThat(created.getTaxableAmount()).isEqualByComparingTo("4500.00");
        assertThat(created.getCgstAmount()).isEqualByComparingTo("0.00");
        assertThat(created.getSgstAmount()).isEqualByComparingTo("0.00");
        assertThat(created.getIgstAmount()).isEqualByComparingTo("0.00");
        assertThat(created.getRoundOff()).isEqualByComparingTo("0.40");
        assertThat(created.getGrandTotal()).isEqualByComparingTo("4550.00");
        assertThat(created.getPaidAmount()).isEqualByComparingTo("2000.00");
        assertThat(created.getOutstandingAmount()).isEqualByComparingTo("2550.00");
        assertThat(created.getItems().get(0).getTaxRate()).isEqualByComparingTo("0");

        Product afterCreate = productRepository.findById(product.getId()).orElseThrow();
        assertThat(afterCreate.getCurrentStock()).isEqualByComparingTo("15");

        List<StockMovement> movementsAfterCreate = stockMovementRepository.findByReferenceTypeAndReferenceId("SALE", created.getId());
        assertThat(movementsAfterCreate).hasSize(1);
        assertThat(movementsAfterCreate.get(0).getMovementType()).isEqualTo("OUT");
        assertThat(movementsAfterCreate.get(0).getNotes()).contains("Non-GST Sale Invoice #INV-NGST-001");

        BankAccount bankAfterCreate = bankAccountRepository.findById(bank.getId()).orElseThrow();
        assertThat(bankAfterCreate.getCurrentBalance()).isEqualByComparingTo("12000.00");

        // 2. PDF generation for Non-GST Bill of Supply works cleanly
        Sale savedEntity = saleRepository.findById(created.getId()).orElseThrow();
        byte[] pdfBytes = pdfGenerator.generate(savedEntity);
        assertThat(pdfBytes).isNotEmpty();

        // 3. Amend Non-GST invoice quantity from 5 -> 8 (stock should become 20 - 8 = 12)
        SaleRequest updateReq = new SaleRequest(
                company.getId(),
                "INV-NGST-001",
                LocalDate.now(),
                buyer.getId(),
                "NON_GST",
                "BANK",
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                new BigDecimal("2000.00"),
                "Amended quantity",
                false,
                List.of(new SaleItemRequest(
                        product.getId(),
                        new BigDecimal("8"),
                        new BigDecimal("1000.00"),
                        BigDecimal.ZERO,
                        null
                ))
        );

        SaleResponse updated = saleService.update(created.getId(), updateReq, null);
        assertThat(updated.getGrandTotal()).isEqualByComparingTo("8000.00");
        assertThat(updated.getOutstandingAmount()).isEqualByComparingTo("6000.00");
        assertThat(productRepository.findById(product.getId()).orElseThrow().getCurrentStock())
                .isEqualByComparingTo("12");

        // 4. Create Proforma / Temporary Non-GST invoice -> Zero stock impact
        SaleRequest tempReq = new SaleRequest(
                company.getId(),
                "INV-NGST-TEMP",
                LocalDate.now(),
                buyer.getId(),
                "NON_GST",
                "CREDIT",
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                new BigDecimal("500.00"), // must be forced to 0 for CREDIT
                "Estimate only",
                true,
                List.of(new SaleItemRequest(
                        product.getId(),
                        new BigDecimal("4"),
                        new BigDecimal("1000.00"),
                        BigDecimal.ZERO,
                        null
                ))
        );
        SaleResponse tempCreated = saleService.create(tempReq, null);
        assertThat(tempCreated.getIsTemporary()).isTrue();
        assertThat(tempCreated.getPaidAmount()).isEqualByComparingTo("0.00");
        assertThat(productRepository.findById(product.getId()).orElseThrow().getCurrentStock())
                .isEqualByComparingTo("12");

        // 5. Cancel Real Non-GST invoice -> Restores stock back to 20 and reverses bank receipt
        saleService.cancel(created.getId(), null);
        assertThat(productRepository.findById(product.getId()).orElseThrow().getCurrentStock())
                .isEqualByComparingTo("20");
        assertThat(bankAccountRepository.findById(bank.getId()).orElseThrow().getCurrentBalance())
                .isEqualByComparingTo("10000.00");
        List<FinancialTransaction> activeReceipts = transactionRepository
                .findByCompanyIdAndReferenceInvoiceIdAndStatus(company.getId(), created.getId(), "COMPLETED");
        assertThat(activeReceipts).isEmpty();

        // 6. Reject invalid transactionType cleanly
        SaleRequest invalidReq = new SaleRequest(
                company.getId(),
                "INV-NGST-BAD",
                LocalDate.now(),
                buyer.getId(),
                "UNKNOWN_TYPE",
                "CREDIT",
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                BigDecimal.ZERO,
                null,
                false,
                List.of(new SaleItemRequest(product.getId(), BigDecimal.ONE, BigDecimal.TEN, BigDecimal.ZERO, null))
        );
        assertThatThrownBy(() -> saleService.create(invalidReq, null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Unsupported transaction type");
    }
}
