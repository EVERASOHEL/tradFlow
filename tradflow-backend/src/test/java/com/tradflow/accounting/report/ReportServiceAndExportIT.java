package com.tradflow.accounting.report;

import com.tradflow.accounting.company.entity.Company;
import com.tradflow.accounting.company.repository.CompanyRepository;
import com.tradflow.accounting.finance.entity.BankAccount;
import com.tradflow.accounting.finance.entity.FinancialTransaction;
import com.tradflow.accounting.finance.repository.BankAccountRepository;
import com.tradflow.accounting.finance.repository.FinancialTransactionRepository;
import com.tradflow.accounting.product.entity.Product;
import com.tradflow.accounting.product.repository.ProductRepository;
import com.tradflow.accounting.purchase.entity.ImportShipment;
import com.tradflow.accounting.purchase.entity.Party;
import com.tradflow.accounting.purchase.entity.Purchase;
import com.tradflow.accounting.purchase.entity.PurchaseItem;
import com.tradflow.accounting.purchase.repository.ImportRepository;
import com.tradflow.accounting.purchase.repository.PartyRepository;
import com.tradflow.accounting.purchase.repository.PurchaseRepository;
import com.tradflow.accounting.report.dto.ReportDtos.*;
import com.tradflow.accounting.report.service.ReportExporter;
import com.tradflow.accounting.report.service.ReportService;
import com.tradflow.accounting.sale.entity.Sale;
import com.tradflow.accounting.sale.entity.SaleItem;
import com.tradflow.accounting.sale.repository.SaleRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class ReportServiceAndExportIT {

    @Autowired private ReportService reportService;
    @Autowired private ReportExporter reportExporter;
    @Autowired private CompanyRepository companyRepository;
    @Autowired private PartyRepository partyRepository;
    @Autowired private ProductRepository productRepository;
    @Autowired private SaleRepository saleRepository;
    @Autowired private PurchaseRepository purchaseRepository;
    @Autowired private BankAccountRepository bankAccountRepository;
    @Autowired private FinancialTransactionRepository transactionRepository;
    @Autowired private ImportRepository importRepository;

    @Test
    void generatesAllReportsWithFiltersAndExportsAllFormats() {
        Company company = companyRepository.save(Company.builder()
                .companyCode("RPT-CO")
                .companyName("Vexon Reports Electric")
                .gstin("24ABCDE1234F1Z5")
                .currencyCode("INR")
                .active(true)
                .build());

        Party buyer = partyRepository.save(Party.builder()
                .company(company)
                .partyType("CUSTOMER")
                .partyName("Devbhumi Industries")
                .gstin("06ABCDE9999K1Z2")
                .city("Bhiwani")
                .active(true)
                .build());

        Party supplier = partyRepository.save(Party.builder()
                .company(company)
                .partyType("SUPPLIER")
                .partyName("Shenzhen CNC Co")
                .city("Shenzhen")
                .active(true)
                .build());

        Product product = productRepository.save(Product.builder()
                .company(company)
                .productCode("MCB-63A")
                .productName("63A MCB")
                .hsnCode("85362010")
                .purchasePrice(new BigDecimal("400.00"))
                .sellingPrice(new BigDecimal("700.00"))
                .currentStock(new BigDecimal("12"))
                .minimumStock(new BigDecimal("5"))
                .active(true)
                .build());

        BankAccount bank = bankAccountRepository.save(BankAccount.builder()
                .company(company)
                .accountName("HDFC Current")
                .accountType("BANK")
                .currentBalance(new BigDecimal("85000.00"))
                .active(true)
                .build());

        Sale sale = Sale.builder()
                .company(company)
                .customer(buyer)
                .invoiceNumber("INV-RPT-101")
                .invoiceDate(LocalDate.now())
                .transactionType("GST")
                .paymentMode("BANK")
                .taxableAmount(new BigDecimal("7000.00"))
                .igstAmount(new BigDecimal("1260.00"))
                .grandTotal(new BigDecimal("8260.00"))
                .paidAmount(new BigDecimal("5000.00"))
                .outstandingAmount(new BigDecimal("3260.00"))
                .status("CONFIRMED")
                .isTemporary(false)
                .build();
        sale.setItems(List.of(SaleItem.builder()
                .sale(sale)
                .product(product)
                .quantity(new BigDecimal("10"))
                .unitPrice(new BigDecimal("700.00"))
                .taxableAmount(new BigDecimal("7000.00"))
                .totalAmount(new BigDecimal("8260.00"))
                .build()));
        saleRepository.save(sale);

        Purchase purchase = Purchase.builder()
                .company(company)
                .supplier(supplier)
                .purchaseNumber("PUR-RPT-201")
                .purchaseDate(LocalDate.now())
                .transactionType("GST")
                .taxableAmount(new BigDecimal("4000.00"))
                .cgstAmount(new BigDecimal("360.00"))
                .sgstAmount(new BigDecimal("360.00"))
                .grandTotal(new BigDecimal("4720.00"))
                .paidAmount(new BigDecimal("4720.00"))
                .outstandingAmount(BigDecimal.ZERO)
                .status("CONFIRMED")
                .build();
        purchase.setItems(List.of(PurchaseItem.builder()
                .purchase(purchase)
                .product(product)
                .quantity(new BigDecimal("10"))
                .rate(new BigDecimal("400.00"))
                .taxableAmount(new BigDecimal("4000.00"))
                .totalAmount(new BigDecimal("4720.00"))
                .build()));
        purchaseRepository.save(purchase);

        transactionRepository.save(FinancialTransaction.builder()
                .company(company)
                .voucherNumber("REC-RPT-1")
                .transactionDate(LocalDate.now())
                .transactionType("RECEIPT")
                .toAccount(bank)
                .party(buyer)
                .amount(new BigDecimal("5000.00"))
                .status("COMPLETED")
                .build());

        importRepository.save(ImportShipment.builder()
                .company(company)
                .supplier(supplier)
                .importNumber("IMP-RPT-1")
                .orderDate(LocalDate.now())
                .totalRmb(new BigDecimal("2500.00"))
                .exchangeRate(new BigDecimal("12.00"))
                .totalPurchaseValue(new BigDecimal("30000.00"))
                .landedCost(new BigDecimal("34500.00"))
                .status("ARRIVED")
                .customsStatus("CLEARED")
                .build());

        ReportFilterOptionsResponse options = reportService.getFilterOptions(company.getId());
        assertThat(options.getCatalog()).hasSize(8);
        assertThat(options.getParties()).hasSize(2);
        assertThat(options.getProducts()).hasSize(1);

        // Verify all 8 report types generate cleanly
        for (ReportType rt : ReportType.values()) {
            ReportPreviewResponse preview = reportService.generateReport(
                    ReportFilterRequest.builder().companyId(company.getId()).reportType(rt).build());
            assertThat(preview.getRows()).isNotEmpty();
            assertThat(preview.getColumns()).isNotEmpty();
        }

        // Verify filtered sales report + all 4 document exports
        ReportPreviewResponse filteredSales = reportService.generateReport(ReportFilterRequest.builder()
                .companyId(company.getId())
                .reportType(ReportType.SALES_REGISTER)
                .partyId(buyer.getId())
                .transactionType("GST")
                .onlyWithDue(true)
                .search("INV-RPT")
                .build());
        assertThat(filteredSales.getRows()).hasSize(1);

        byte[] pdf = reportExporter.export(filteredSales, ExportFormat.PDF);
        assertThat(new String(pdf, 0, 5, StandardCharsets.US_ASCII)).startsWith("%PDF-");

        byte[] xlsx = reportExporter.export(filteredSales, ExportFormat.XLSX);
        assertThat(new String(xlsx, 0, 2, StandardCharsets.US_ASCII)).isEqualTo("PK");

        byte[] csv = reportExporter.export(filteredSales, ExportFormat.CSV);
        assertThat(new String(csv, StandardCharsets.UTF_8)).contains("INV-RPT-101");

        byte[] json = reportExporter.export(filteredSales, ExportFormat.JSON);
        assertThat(new String(json, StandardCharsets.UTF_8)).contains("INV-RPT-101");
    }
}

