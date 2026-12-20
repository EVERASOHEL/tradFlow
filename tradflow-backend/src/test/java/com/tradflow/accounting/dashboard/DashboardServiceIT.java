package com.tradflow.accounting.dashboard;

import com.tradflow.accounting.company.entity.Company;
import com.tradflow.accounting.company.repository.CompanyRepository;
import com.tradflow.accounting.dashboard.dto.DashboardDtos.DashboardOverviewResponse;
import com.tradflow.accounting.dashboard.service.DashboardService;
import com.tradflow.accounting.finance.entity.BankAccount;
import com.tradflow.accounting.finance.entity.FinancialTransaction;
import com.tradflow.accounting.finance.repository.BankAccountRepository;
import com.tradflow.accounting.finance.repository.FinancialTransactionRepository;
import com.tradflow.accounting.product.entity.Product;
import com.tradflow.accounting.product.repository.ProductRepository;
import com.tradflow.accounting.purchase.entity.ImportShipment;
import com.tradflow.accounting.purchase.entity.Party;
import com.tradflow.accounting.purchase.entity.Purchase;
import com.tradflow.accounting.purchase.repository.ImportRepository;
import com.tradflow.accounting.purchase.repository.PartyRepository;
import com.tradflow.accounting.purchase.repository.PurchaseRepository;
import com.tradflow.accounting.sale.entity.Sale;
import com.tradflow.accounting.sale.entity.SaleItem;
import com.tradflow.accounting.sale.repository.SaleRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class DashboardServiceIT {

    @Autowired private DashboardService dashboardService;
    @Autowired private CompanyRepository companyRepository;
    @Autowired private PartyRepository partyRepository;
    @Autowired private ProductRepository productRepository;
    @Autowired private SaleRepository saleRepository;
    @Autowired private PurchaseRepository purchaseRepository;
    @Autowired private BankAccountRepository bankAccountRepository;
    @Autowired private FinancialTransactionRepository transactionRepository;
    @Autowired private ImportRepository importRepository;

    @Test
    void computesCompletePowerBiDashboardMetricsAndArAging() {
        Company company = companyRepository.save(Company.builder()
                .companyCode("PBI-CO")
                .companyName("Vexon PowerBI Electric")
                .gstin("24ABCDE1234F1Z5")
                .currencyCode("INR")
                .active(true)
                .build());

        Party buyer = partyRepository.save(Party.builder()
                .company(company)
                .partyType("CUSTOMER")
                .partyName("Devbhumi Industries")
                .city("Bhiwani")
                .active(true)
                .build());

        Party supplier = partyRepository.save(Party.builder()
                .company(company)
                .partyType("SUPPLIER")
                .partyName("CNC Supplier Co")
                .active(true)
                .build());

        Product product = productRepository.save(Product.builder()
                .company(company)
                .productCode("CONT-115A")
                .productName("115A Contactor")
                .hsnCode("85365090")
                .purchasePrice(new BigDecimal("600.00"))
                .sellingPrice(new BigDecimal("1000.00"))
                .currentStock(new BigDecimal("3"))
                .minimumStock(new BigDecimal("5"))
                .active(true)
                .build());

        bankAccountRepository.save(BankAccount.builder()
                .company(company)
                .accountName("HDFC Current")
                .accountType("BANK")
                .currentBalance(new BigDecimal("50000.00"))
                .active(true)
                .build());

        Sale sale = Sale.builder()
                .company(company)
                .customer(buyer)
                .invoiceNumber("INV-PBI-1")
                .invoiceDate(LocalDate.now().minusDays(45))
                .transactionType("GST")
                .paymentMode("BANK")
                .cgstAmount(new BigDecimal("900.00"))
                .sgstAmount(new BigDecimal("900.00"))
                .grandTotal(new BigDecimal("11800.00"))
                .paidAmount(new BigDecimal("5000.00"))
                .outstandingAmount(new BigDecimal("6800.00"))
                .status("CONFIRMED")
                .isTemporary(false)
                .build();

        SaleItem saleItem = SaleItem.builder()
                .sale(sale)
                .product(product)
                .quantity(new BigDecimal("10"))
                .unitPrice(new BigDecimal("1000.00"))
                .taxableAmount(new BigDecimal("10000.00"))
                .totalAmount(new BigDecimal("11800.00"))
                .build();
        sale.setItems(List.of(saleItem));
        saleRepository.save(sale);

        purchaseRepository.save(Purchase.builder()
                .company(company)
                .supplier(supplier)
                .purchaseNumber("PUR-PBI-1")
                .purchaseDate(LocalDate.now().minusMonths(1))
                .transactionType("GST")
                .cgstAmount(new BigDecimal("450.00"))
                .sgstAmount(new BigDecimal("450.00"))
                .grandTotal(new BigDecimal("5900.00"))
                .paidAmount(new BigDecimal("5900.00"))
                .outstandingAmount(BigDecimal.ZERO)
                .status("CONFIRMED")
                .build());

        transactionRepository.save(FinancialTransaction.builder()
                .company(company)
                .voucherNumber("REC-PBI-1")
                .transactionDate(LocalDate.now())
                .transactionType("RECEIPT")
                .amount(new BigDecimal("5000.00"))
                .party(buyer)
                .status("COMPLETED")
                .build());

        importRepository.save(ImportShipment.builder()
                .company(company)
                .supplier(supplier)
                .importNumber("IMP-PBI-1")
                .orderDate(LocalDate.now())
                .totalRmb(new BigDecimal("1200.00"))
                .landedCost(new BigDecimal("18000.00"))
                .status("IN_TRANSIT")
                .build());

        DashboardOverviewResponse overview = dashboardService.getOverview(company.getId(), 12, null, "ALL");

        assertThat(overview.getKpis().getTotalSales()).isEqualByComparingTo("11800.00");
        assertThat(overview.getKpis().getTotalPurchases()).isEqualByComparingTo("5900.00");
        assertThat(overview.getKpis().getTotalReceivables()).isEqualByComparingTo("6800.00");
        assertThat(overview.getKpis().getOverdue30Plus()).isEqualByComparingTo("6800.00");
        assertThat(overview.getArAgingSummary()).hasSize(1);
        assertThat(overview.getArAgingSummary().get(0).getDays31To60()).isEqualByComparingTo("6800.00");
        assertThat(overview.getCustomerOptions()).hasSize(1);
        assertThat(overview.getTopBuyers()).hasSize(1);
        assertThat(overview.getTopProducts()).hasSize(1);
        assertThat(overview.getMonthlyTrends()).hasSize(12);
    }
}

