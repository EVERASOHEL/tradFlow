package com.tradflow.accounting.dashboard.service;

import com.tradflow.accounting.common.exception.ResourceNotFoundException;
import com.tradflow.accounting.company.entity.Company;
import com.tradflow.accounting.company.repository.CompanyRepository;
import com.tradflow.accounting.dashboard.dto.DashboardDtos.*;
import com.tradflow.accounting.finance.entity.BankAccount;
import com.tradflow.accounting.product.entity.Product;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
@RequiredArgsConstructor
public class DashboardService {

    private static final DateTimeFormatter MONTH_LABEL_FMT = DateTimeFormatter.ofPattern("MMM yy", Locale.ENGLISH);
    private static final DateTimeFormatter FULL_MONTH_LABEL_FMT = DateTimeFormatter.ofPattern("MMMM yyyy", Locale.ENGLISH);

    @PersistenceContext
    private final EntityManager em;

    private final CompanyRepository companyRepository;

    @Transactional(readOnly = true)
    public DashboardOverviewResponse getOverview(UUID companyId, int months, UUID customerId, String transactionType) {
        Company company = companyRepository.findById(companyId)
                .orElseThrow(() -> new ResourceNotFoundException("Company not found: " + companyId));

        LocalDate today = LocalDate.now();
        YearMonth currentYm = YearMonth.from(today);
        LocalDate startDate = months > 0 ? currentYm.minusMonths(months - 1L).atDay(1) : null;
        String periodLabel = months > 0 ? "Last " + months + " Months" : "All Time";
        String txFilter = (transactionType != null && !transactionType.isBlank() && !"ALL".equalsIgnoreCase(transactionType))
                ? transactionType.trim().toUpperCase()
                : null;

        // 0. Customer Options for Power BI Slicer
        List<Object[]> custRows = em.createQuery("""
                SELECT p.id, p.partyName
                FROM Party p
                WHERE p.company.id = :cid
                  AND p.active = true
                  AND (p.partyType = 'CUSTOMER' OR p.partyType = 'BOTH')
                ORDER BY p.partyName ASC
                """, Object[].class)
                .setParameter("cid", companyId)
                .getResultList();
        List<FilterOption> customerOptions = new ArrayList<>();
        for (Object[] c : custRows) {
            customerOptions.add(FilterOption.builder()
                    .id((UUID) c[0])
                    .label((String) c[1])
                    .build());
        }

        // 1. Sales Query (confirmed, non-proforma for revenue; proforma counted separately)
        List<Object[]> saleRows = em.createQuery("""
                SELECT s.id, s.invoiceNumber, s.invoiceDate, s.transactionType, s.paymentMode,
                       s.cgstAmount, s.sgstAmount, s.igstAmount, s.grandTotal, s.paidAmount,
                       s.outstandingAmount, s.status, s.isTemporary,
                       p.id, p.partyName, p.city, p.gstin, p.contactPerson
                FROM Sale s
                LEFT JOIN s.customer p
                WHERE s.company.id = :cid
                  AND s.status <> 'CANCELLED'
                ORDER BY s.invoiceDate DESC, s.createdAt DESC
                """, Object[].class)
                .setParameter("cid", companyId)
                .getResultList();

        BigDecimal totalSales = BigDecimal.ZERO;
        BigDecimal gstSales = BigDecimal.ZERO;
        BigDecimal nonGstSales = BigDecimal.ZERO;
        BigDecimal totalReceivables = BigDecimal.ZERO;
        BigDecimal overdue30Plus = BigDecimal.ZERO;
        BigDecimal overdue90Plus = BigDecimal.ZERO;
        long salesCount = 0;
        long proformaCount = 0;
        long receivableCount = 0;
        BigDecimal outCgst = BigDecimal.ZERO;
        BigDecimal outSgst = BigDecimal.ZERO;
        BigDecimal outIgst = BigDecimal.ZERO;

        Map<YearMonth, MonthAccumulator> monthMap = new TreeMap<>();
        Map<UUID, PartyAccumulator> buyerMap = new LinkedHashMap<>();
        Map<UUID, AgingAccumulator> agingMap = new LinkedHashMap<>();
        Map<String, ModeAccumulator> paymentModeMap = new LinkedHashMap<>();
        List<InvoiceWatchItem> receivablesWatch = new ArrayList<>();
        List<RecentActivityItem> activityCandidates = new ArrayList<>();

        for (Object[] r : saleRows) {
            UUID id = (UUID) r[0];
            String invNo = (String) r[1];
            LocalDate invDate = (LocalDate) r[2];
            String txType = (String) r[3];
            String payMode = (String) r[4];
            BigDecimal cgst = bd(r[5]);
            BigDecimal sgst = bd(r[6]);
            BigDecimal igst = bd(r[7]);
            BigDecimal grandTotal = bd(r[8]);
            BigDecimal paid = bd(r[9]);
            BigDecimal outstanding = bd(r[10]);
            String status = (String) r[11];
            boolean isTemp = Boolean.TRUE.equals(r[12]);
            UUID partyId = (UUID) r[13];
            String partyName = r[14] != null ? (String) r[14] : "Walk-in Customer";
            String partyCity = (String) r[15];
            String partyGstin = (String) r[16];
            String contactPerson = (String) r[17];

            if (customerId != null && !customerId.equals(partyId)) {
                continue;
            }
            if (txFilter != null && !txFilter.equalsIgnoreCase(txType)) {
                continue;
            }

            if (isTemp) {
                if (inWindow(invDate, startDate)) {
                    proformaCount++;
                }
                continue;
            }

            // Receivables & AR Aging across all open confirmed sales for filtered customer/type
            if (outstanding.compareTo(BigDecimal.ZERO) > 0) {
                long daysPending = invDate != null ? Math.max(0, ChronoUnit.DAYS.between(invDate, today)) : 0;
                totalReceivables = totalReceivables.add(outstanding);
                receivableCount++;
                if (daysPending > 30) {
                    overdue30Plus = overdue30Plus.add(outstanding);
                }
                if (daysPending > 90) {
                    overdue90Plus = overdue90Plus.add(outstanding);
                }

                if (partyId != null) {
                    AgingAccumulator ag = agingMap.computeIfAbsent(partyId, k -> new AgingAccumulator(partyId, partyName));
                    ag.invoiceCount++;
                    ag.totalDue = ag.totalDue.add(outstanding);
                    if (daysPending <= 30) {
                        ag.current0To30 = ag.current0To30.add(outstanding);
                    } else if (daysPending <= 60) {
                        ag.days31To60 = ag.days31To60.add(outstanding);
                    } else if (daysPending <= 90) {
                        ag.days61To90 = ag.days61To90.add(outstanding);
                    } else {
                        ag.days91Plus = ag.days91Plus.add(outstanding);
                    }
                }

                receivablesWatch.add(InvoiceWatchItem.builder()
                        .id(id)
                        .documentNumber(invNo)
                        .partyName(partyName)
                        .contactName(contactPerson != null && !contactPerson.isBlank() ? contactPerson : partyCity)
                        .documentDate(invDate)
                        .grandTotal(grandTotal)
                        .outstandingAmount(outstanding)
                        .transactionType(txType)
                        .daysPending(daysPending)
                        .build());
            }

            if (activityCandidates.size() < 25) {
                activityCandidates.add(RecentActivityItem.builder()
                        .id(id)
                        .module("SALE")
                        .referenceNumber(invNo)
                        .partyName(partyName)
                        .activityDate(invDate)
                        .amount(grandTotal)
                        .status(status)
                        .direction("IN")
                        .build());
            }

            if (!inWindow(invDate, startDate)) {
                continue;
            }

            salesCount++;
            totalSales = totalSales.add(grandTotal);
            if ("GST".equalsIgnoreCase(txType)) {
                gstSales = gstSales.add(grandTotal);
            } else {
                nonGstSales = nonGstSales.add(grandTotal);
            }
            outCgst = outCgst.add(cgst);
            outSgst = outSgst.add(sgst);
            outIgst = outIgst.add(igst);

            if (invDate != null) {
                YearMonth ym = YearMonth.from(invDate);
                MonthAccumulator ma = monthMap.computeIfAbsent(ym, k -> new MonthAccumulator());
                ma.salesAmount = ma.salesAmount.add(grandTotal);
                ma.salesCount++;
            }

            if (partyId != null) {
                PartyAccumulator pa = buyerMap.computeIfAbsent(partyId,
                        k -> new PartyAccumulator(partyId, partyName, partyCity, partyGstin));
                pa.invoiceCount++;
                pa.totalAmount = pa.totalAmount.add(grandTotal);
                pa.paidAmount = pa.paidAmount.add(paid);
                pa.outstandingAmount = pa.outstandingAmount.add(outstanding);
                if (invDate != null && (pa.lastDate == null || invDate.isAfter(pa.lastDate))) {
                    pa.lastDate = invDate;
                }
            }

            String modeKey = (payMode == null || payMode.isBlank()) ? "OTHER" : payMode.toUpperCase();
            ModeAccumulator modeAcc = paymentModeMap.computeIfAbsent(modeKey, k -> new ModeAccumulator(modeKey));
            modeAcc.count++;
            modeAcc.amount = modeAcc.amount.add(grandTotal);
        }

        // 2. Purchases Query
        List<Object[]> purchaseRows = em.createQuery("""
                SELECT p.id, p.purchaseNumber, p.purchaseDate, p.transactionType,
                       p.cgstAmount, p.sgstAmount, p.igstAmount, p.grandTotal, p.paidAmount,
                       p.outstandingAmount, p.status,
                       s.id, s.partyName, s.city, s.gstin, s.contactPerson
                FROM Purchase p
                LEFT JOIN p.supplier s
                WHERE p.company.id = :cid
                  AND p.status <> 'CANCELLED'
                ORDER BY p.purchaseDate DESC, p.createdAt DESC
                """, Object[].class)
                .setParameter("cid", companyId)
                .getResultList();

        BigDecimal totalPurchases = BigDecimal.ZERO;
        BigDecimal gstPurchases = BigDecimal.ZERO;
        BigDecimal nonGstPurchases = BigDecimal.ZERO;
        BigDecimal totalPayables = BigDecimal.ZERO;
        long purchasesCount = 0;
        long payableCount = 0;
        BigDecimal inCgst = BigDecimal.ZERO;
        BigDecimal inSgst = BigDecimal.ZERO;
        BigDecimal inIgst = BigDecimal.ZERO;

        Map<UUID, PartyAccumulator> supplierMap = new LinkedHashMap<>();
        List<InvoiceWatchItem> payablesWatch = new ArrayList<>();

        for (Object[] r : purchaseRows) {
            UUID id = (UUID) r[0];
            String purNo = (String) r[1];
            LocalDate purDate = (LocalDate) r[2];
            String txType = (String) r[3];
            BigDecimal cgst = bd(r[4]);
            BigDecimal sgst = bd(r[5]);
            BigDecimal igst = bd(r[6]);
            BigDecimal grandTotal = bd(r[7]);
            BigDecimal paid = bd(r[8]);
            BigDecimal outstanding = bd(r[9]);
            String status = (String) r[10];
            UUID supplierId = (UUID) r[11];
            String supplierName = r[12] != null ? (String) r[12] : "Supplier";
            String supplierCity = (String) r[13];
            String supplierGstin = (String) r[14];
            String contactPerson = (String) r[15];

            if (txFilter != null && !txFilter.equalsIgnoreCase(txType)) {
                continue;
            }

            if (outstanding.compareTo(BigDecimal.ZERO) > 0) {
                long daysPending = purDate != null ? Math.max(0, ChronoUnit.DAYS.between(purDate, today)) : 0;
                totalPayables = totalPayables.add(outstanding);
                payableCount++;
                payablesWatch.add(InvoiceWatchItem.builder()
                        .id(id)
                        .documentNumber(purNo)
                        .partyName(supplierName)
                        .contactName(contactPerson != null && !contactPerson.isBlank() ? contactPerson : supplierCity)
                        .documentDate(purDate)
                        .grandTotal(grandTotal)
                        .outstandingAmount(outstanding)
                        .transactionType(txType)
                        .daysPending(daysPending)
                        .build());
            }

            if (activityCandidates.size() < 45) {
                activityCandidates.add(RecentActivityItem.builder()
                        .id(id)
                        .module("PURCHASE")
                        .referenceNumber(purNo)
                        .partyName(supplierName)
                        .activityDate(purDate)
                        .amount(grandTotal)
                        .status(status)
                        .direction("OUT")
                        .build());
            }

            if (!inWindow(purDate, startDate)) {
                continue;
            }

            purchasesCount++;
            totalPurchases = totalPurchases.add(grandTotal);
            if ("GST".equalsIgnoreCase(txType)) {
                gstPurchases = gstPurchases.add(grandTotal);
            } else {
                nonGstPurchases = nonGstPurchases.add(grandTotal);
            }
            inCgst = inCgst.add(cgst);
            inSgst = inSgst.add(sgst);
            inIgst = inIgst.add(igst);

            if (purDate != null) {
                YearMonth ym = YearMonth.from(purDate);
                MonthAccumulator ma = monthMap.computeIfAbsent(ym, k -> new MonthAccumulator());
                ma.purchaseAmount = ma.purchaseAmount.add(grandTotal);
                ma.purchaseCount++;
            }

            if (supplierId != null) {
                PartyAccumulator pa = supplierMap.computeIfAbsent(supplierId,
                        k -> new PartyAccumulator(supplierId, supplierName, supplierCity, supplierGstin));
                pa.invoiceCount++;
                pa.totalAmount = pa.totalAmount.add(grandTotal);
                pa.paidAmount = pa.paidAmount.add(paid);
                pa.outstandingAmount = pa.outstandingAmount.add(outstanding);
                if (purDate != null && (pa.lastDate == null || purDate.isAfter(pa.lastDate))) {
                    pa.lastDate = purDate;
                }
            }
        }

        // 3. Top Selling Products Query
        StringBuilder productJpql = new StringBuilder("""
                SELECT pr.id, pr.productCode, pr.productName, pr.hsnCode, u.shortCode,
                       SUM(si.quantity), SUM(si.totalAmount), pr.currentStock, pr.sellingPrice, COUNT(si.id)
                FROM SaleItem si
                JOIN si.sale s
                JOIN si.product pr
                LEFT JOIN pr.unit u
                WHERE s.company.id = :cid
                  AND s.status <> 'CANCELLED'
                  AND s.isTemporary = false
                """);
        if (startDate != null) {
            productJpql.append(" AND s.invoiceDate >= :startDate ");
        }
        if (customerId != null) {
            productJpql.append(" AND s.customer.id = :customerId ");
        }
        if (txFilter != null) {
            productJpql.append(" AND UPPER(s.transactionType) = :txFilter ");
        }
        productJpql.append("""
                GROUP BY pr.id, pr.productCode, pr.productName, pr.hsnCode, u.shortCode, pr.currentStock, pr.sellingPrice
                ORDER BY SUM(si.totalAmount) DESC, SUM(si.quantity) DESC
                """);

        var prodQuery = em.createQuery(productJpql.toString(), Object[].class).setParameter("cid", companyId);
        if (startDate != null) prodQuery.setParameter("startDate", startDate);
        if (customerId != null) prodQuery.setParameter("customerId", customerId);
        if (txFilter != null) prodQuery.setParameter("txFilter", txFilter);

        List<Object[]> topProductRows = prodQuery.setMaxResults(10).getResultList();
        List<TopProductMetric> topProducts = new ArrayList<>();
        for (Object[] r : topProductRows) {
            BigDecimal rev = bd(r[6]);
            topProducts.add(TopProductMetric.builder()
                    .productId((UUID) r[0])
                    .productCode((String) r[1])
                    .productName((String) r[2])
                    .hsnCode((String) r[3])
                    .unitShortCode(r[4] != null ? (String) r[4] : "PCS")
                    .quantitySold(bd(r[5]))
                    .salesRevenue(rev)
                    .currentStock(bd(r[7]))
                    .sellingPrice(bd(r[8]))
                    .sharePercent(pct(rev, totalSales))
                    .orderLinesCount(((Number) r[9]).longValue())
                    .build());
        }

        // 4. Financial Transactions (Receipts / Payments / Expenses)
        List<Object[]> txRows = em.createQuery("""
                SELECT ft.id, ft.voucherNumber, ft.transactionDate, ft.transactionType,
                       ft.amount, ft.status, p.partyName, p.id
                FROM FinancialTransaction ft
                LEFT JOIN ft.party p
                WHERE ft.company.id = :cid
                  AND ft.status <> 'CANCELLED'
                ORDER BY ft.transactionDate DESC, ft.createdAt DESC
                """, Object[].class)
                .setParameter("cid", companyId)
                .getResultList();

        BigDecimal totalReceipts = BigDecimal.ZERO;
        BigDecimal totalPayments = BigDecimal.ZERO;
        BigDecimal totalExpenses = BigDecimal.ZERO;
        int financeRecentCount = 0;

        for (Object[] r : txRows) {
            UUID id = (UUID) r[0];
            String voucher = (String) r[1];
            LocalDate txDate = (LocalDate) r[2];
            String txType = (String) r[3];
            BigDecimal amount = bd(r[4]);
            String status = (String) r[5];
            String partyName = r[6] != null ? (String) r[6] : txType;
            UUID ftPartyId = (UUID) r[7];

            if (customerId != null && !customerId.equals(ftPartyId)) {
                continue;
            }

            if (financeRecentCount < 10) {
                financeRecentCount++;
                String dir = "RECEIPT".equalsIgnoreCase(txType) ? "IN"
                        : ("PAYMENT".equalsIgnoreCase(txType) || "EXPENSE".equalsIgnoreCase(txType)) ? "OUT" : "INFO";
                activityCandidates.add(RecentActivityItem.builder()
                        .id(id)
                        .module(txType != null ? txType.toUpperCase() : "FINANCE")
                        .referenceNumber(voucher)
                        .partyName(partyName)
                        .activityDate(txDate)
                        .amount(amount)
                        .status(status)
                        .direction(dir)
                        .build());
            }

            if (!inWindow(txDate, startDate)) {
                continue;
            }
            if ("RECEIPT".equalsIgnoreCase(txType)) {
                totalReceipts = totalReceipts.add(amount);
                if (txDate != null) {
                    YearMonth ym = YearMonth.from(txDate);
                    monthMap.computeIfAbsent(ym, k -> new MonthAccumulator());
                    monthMap.get(ym).receiptsAmount = monthMap.get(ym).receiptsAmount.add(amount);
                }
            } else if ("PAYMENT".equalsIgnoreCase(txType)) {
                totalPayments = totalPayments.add(amount);
            } else if ("EXPENSE".equalsIgnoreCase(txType)) {
                totalExpenses = totalExpenses.add(amount);
                if (txDate != null) {
                    YearMonth ym = YearMonth.from(txDate);
                    monthMap.computeIfAbsent(ym, k -> new MonthAccumulator());
                    monthMap.get(ym).expensesAmount = monthMap.get(ym).expensesAmount.add(amount);
                }
            }
        }

        // 5. Bank & Cash Accounts
        List<BankAccount> bankAccounts = em.createQuery("""
                SELECT b FROM BankAccount b
                WHERE b.company.id = :cid AND b.active = true
                ORDER BY b.isDefault DESC, b.accountName ASC
                """, BankAccount.class)
                .setParameter("cid", companyId)
                .getResultList();

        BigDecimal cashBalance = BigDecimal.ZERO;
        BigDecimal bankBalance = BigDecimal.ZERO;
        List<AccountBalanceSnapshot> accountSnapshots = new ArrayList<>();
        for (BankAccount b : bankAccounts) {
            BigDecimal bal = bd(b.getCurrentBalance());
            if ("CASH".equalsIgnoreCase(b.getAccountType())) {
                cashBalance = cashBalance.add(bal);
            } else {
                bankBalance = bankBalance.add(bal);
            }
            accountSnapshots.add(AccountBalanceSnapshot.builder()
                    .id(b.getId())
                    .accountName(b.getAccountName())
                    .accountType(b.getAccountType())
                    .bankName(b.getBankName())
                    .currentBalance(bal)
                    .isDefault(Boolean.TRUE.equals(b.getIsDefault()))
                    .build());
        }

        // 6. Products, Valuation & Low Stock Alerts
        List<Product> products = em.createQuery("""
                SELECT p FROM Product p
                LEFT JOIN FETCH p.unit
                WHERE p.company.id = :cid
                ORDER BY p.currentStock ASC, p.productName ASC
                """, Product.class)
                .setParameter("cid", companyId)
                .getResultList();

        long totalProducts = products.size();
        long activeProducts = 0;
        BigDecimal stockCostValue = BigDecimal.ZERO;
        BigDecimal stockRetailValue = BigDecimal.ZERO;
        long lowStockCount = 0;
        long outOfStockCount = 0;
        List<LowStockAlertItem> lowStockAlerts = new ArrayList<>();

        for (Product pr : products) {
            boolean isActive = Boolean.TRUE.equals(pr.getActive());
            if (isActive) activeProducts++;

            BigDecimal stock = bd(pr.getCurrentStock());
            BigDecimal pPrice = bd(pr.getPurchasePrice());
            BigDecimal sPrice = bd(pr.getSellingPrice());
            if (stock.compareTo(BigDecimal.ZERO) > 0) {
                stockCostValue = stockCostValue.add(stock.multiply(pPrice));
                stockRetailValue = stockRetailValue.add(stock.multiply(sPrice));
            }

            if (isActive) {
                BigDecimal threshold = bd(pr.getMinimumStock()).max(bd(pr.getReorderLevel()));
                if (stock.compareTo(BigDecimal.ZERO) <= 0) {
                    outOfStockCount++;
                    lowStockCount++;
                    if (lowStockAlerts.size() < 8) {
                        lowStockAlerts.add(LowStockAlertItem.builder()
                                .productId(pr.getId())
                                .productCode(pr.getProductCode())
                                .productName(pr.getProductName())
                                .unitShortCode(pr.getUnit() != null ? pr.getUnit().getShortCode() : "PCS")
                                .currentStock(stock)
                                .minimumStock(bd(pr.getMinimumStock()))
                                .reorderLevel(bd(pr.getReorderLevel()))
                                .purchasePrice(pPrice)
                                .severity("OUT_OF_STOCK")
                                .build());
                    }
                } else if (threshold.compareTo(BigDecimal.ZERO) > 0 && stock.compareTo(threshold) <= 0) {
                    lowStockCount++;
                    if (lowStockAlerts.size() < 8) {
                        lowStockAlerts.add(LowStockAlertItem.builder()
                                .productId(pr.getId())
                                .productCode(pr.getProductCode())
                                .productName(pr.getProductName())
                                .unitShortCode(pr.getUnit() != null ? pr.getUnit().getShortCode() : "PCS")
                                .currentStock(stock)
                                .minimumStock(bd(pr.getMinimumStock()))
                                .reorderLevel(bd(pr.getReorderLevel()))
                                .purchasePrice(pPrice)
                                .severity("LOW_STOCK")
                                .build());
                    }
                }
            }
        }

        // 7. Parties Count
        List<Object[]> partyCounts = em.createQuery("""
                SELECT p.partyType, COUNT(p.id)
                FROM Party p
                WHERE p.company.id = :cid AND p.active = true
                GROUP BY p.partyType
                """, Object[].class)
                .setParameter("cid", companyId)
                .getResultList();
        long totalCustomers = 0;
        long totalSuppliers = 0;
        for (Object[] r : partyCounts) {
            String type = r[0] != null ? r[0].toString().toUpperCase() : "";
            long c = ((Number) r[1]).longValue();
            if ("CUSTOMER".equals(type) || "BOTH".equals(type)) totalCustomers += c;
            if ("SUPPLIER".equals(type) || "BOTH".equals(type)) totalSuppliers += c;
        }

        // 8. Import Shipments (LCL & FCL)
        List<Object[]> importRows = em.createQuery("""
                SELECT i.id, i.importNumber, s.partyName, i.orderDate,
                       i.totalRmb, i.landedCost, i.status, i.customsStatus, i.shipmentMode
                FROM ImportShipment i
                LEFT JOIN i.supplier s
                WHERE i.company.id = :cid
                ORDER BY i.orderDate DESC NULLS LAST, i.createdAt DESC
                """, Object[].class)
                .setParameter("cid", companyId)
                .getResultList();

        long importsCount = 0;
        BigDecimal importsRmbTotal = BigDecimal.ZERO;
        BigDecimal importsLandedTotal = BigDecimal.ZERO;
        List<ImportSummaryItem> recentImports = new ArrayList<>();

        for (Object[] r : importRows) {
            LocalDate orderDate = (LocalDate) r[3];
            BigDecimal rmb = bd(r[4]);
            BigDecimal landed = bd(r[5]);
            if (inWindow(orderDate, startDate) || orderDate == null) {
                importsCount++;
                importsRmbTotal = importsRmbTotal.add(rmb);
                importsLandedTotal = importsLandedTotal.add(landed);
            }
            if (recentImports.size() < 5) {
                recentImports.add(ImportSummaryItem.builder()
                        .id((UUID) r[0])
                        .importNumber((String) r[1])
                        .shipmentMode(r[8] != null ? (String) r[8] : "LCL")
                        .supplierName(r[2] != null ? (String) r[2] : "Import Supplier")
                        .orderDate(orderDate)
                        .totalRmb(rmb)
                        .landedCost(landed)
                        .status((String) r[6])
                        .customsStatus((String) r[7])
                        .build());
            }
        }

        // 9. Build Continuous Monthly Timeline & Find Peak Selling Month
        YearMonth startYm;
        YearMonth endYm = currentYm;
        if (!monthMap.isEmpty()) {
            YearMonth maxDataYm = Collections.max(monthMap.keySet());
            if (maxDataYm.isAfter(endYm)) endYm = maxDataYm;
        }
        if (months > 0) {
            startYm = endYm.minusMonths(months - 1L);
        } else {
            YearMonth earliestData = monthMap.isEmpty() ? endYm : Collections.min(monthMap.keySet());
            YearMonth minSix = endYm.minusMonths(5);
            startYm = earliestData.isBefore(minSix) ? earliestData : minSix;
        }

        YearMonth peakSalesYm = null;
        BigDecimal peakSalesAmount = BigDecimal.valueOf(-1);
        YearMonth peakPurchaseYm = null;
        BigDecimal peakPurchaseAmount = BigDecimal.valueOf(-1);

        List<YearMonth> orderedMonths = new ArrayList<>();
        for (YearMonth cursor = startYm; !cursor.isAfter(endYm); cursor = cursor.plusMonths(1)) {
            orderedMonths.add(cursor);
            MonthAccumulator ma = monthMap.getOrDefault(cursor, new MonthAccumulator());
            if (ma.salesAmount.compareTo(peakSalesAmount) > 0) {
                peakSalesAmount = ma.salesAmount;
                peakSalesYm = cursor;
            }
            if (ma.purchaseAmount.compareTo(peakPurchaseAmount) > 0) {
                peakPurchaseAmount = ma.purchaseAmount;
                peakPurchaseYm = cursor;
            }
        }

        List<MonthlyTrendPoint> monthlyTrends = new ArrayList<>();
        for (YearMonth ym : orderedMonths) {
            MonthAccumulator ma = monthMap.getOrDefault(ym, new MonthAccumulator());
            boolean isPeak = ym.equals(peakSalesYm) && ma.salesAmount.compareTo(BigDecimal.ZERO) > 0;
            monthlyTrends.add(MonthlyTrendPoint.builder()
                    .monthKey(ym.toString())
                    .monthLabel(ym.format(MONTH_LABEL_FMT))
                    .salesAmount(ma.salesAmount)
                    .purchaseAmount(ma.purchaseAmount)
                    .netSpread(ma.salesAmount.subtract(ma.purchaseAmount))
                    .salesCount(ma.salesCount)
                    .purchaseCount(ma.purchaseCount)
                    .receiptsAmount(ma.receiptsAmount)
                    .expensesAmount(ma.expensesAmount)
                    .peakSalesMonth(isPeak)
                    .build());
        }

        BestSellingMonthHighlight peakMonth;
        if (peakSalesYm != null && peakSalesAmount.compareTo(BigDecimal.ZERO) > 0) {
            MonthAccumulator peakAcc = monthMap.getOrDefault(peakSalesYm, new MonthAccumulator());
            MonthAccumulator prevAcc = monthMap.getOrDefault(peakSalesYm.minusMonths(1), new MonthAccumulator());
            BigDecimal avgOrder = peakAcc.salesCount > 0
                    ? peakAcc.salesAmount.divide(BigDecimal.valueOf(peakAcc.salesCount), 2, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO;
            BigDecimal growthPct = BigDecimal.ZERO;
            if (prevAcc.salesAmount.compareTo(BigDecimal.ZERO) > 0) {
                growthPct = peakAcc.salesAmount.subtract(prevAcc.salesAmount)
                        .multiply(BigDecimal.valueOf(100))
                        .divide(prevAcc.salesAmount, 1, RoundingMode.HALF_UP);
            }
            peakMonth = BestSellingMonthHighlight.builder()
                    .monthKey(peakSalesYm.toString())
                    .monthLabel(peakSalesYm.format(FULL_MONTH_LABEL_FMT))
                    .salesAmount(peakAcc.salesAmount)
                    .purchaseAmount(peakAcc.purchaseAmount)
                    .salesCount(peakAcc.salesCount)
                    .avgOrderValue(avgOrder)
                    .shareOfTotalSalesPercent(pct(peakAcc.salesAmount, totalSales))
                    .growthVsPrevMonthPercent(growthPct)
                    .bestPurchaseMonthLabel(peakPurchaseYm != null && peakPurchaseAmount.compareTo(BigDecimal.ZERO) > 0
                            ? peakPurchaseYm.format(FULL_MONTH_LABEL_FMT) : "—")
                    .bestPurchaseMonthAmount(peakPurchaseAmount.compareTo(BigDecimal.ZERO) > 0
                            ? peakPurchaseAmount : BigDecimal.ZERO)
                    .build();
        } else {
            peakMonth = BestSellingMonthHighlight.builder()
                    .monthKey("")
                    .monthLabel("No Sales Yet")
                    .salesAmount(BigDecimal.ZERO)
                    .purchaseAmount(BigDecimal.ZERO)
                    .salesCount(0)
                    .avgOrderValue(BigDecimal.ZERO)
                    .shareOfTotalSalesPercent(BigDecimal.ZERO)
                    .growthVsPrevMonthPercent(BigDecimal.ZERO)
                    .bestPurchaseMonthLabel(peakPurchaseYm != null && peakPurchaseAmount.compareTo(BigDecimal.ZERO) > 0
                            ? peakPurchaseYm.format(FULL_MONTH_LABEL_FMT) : "—")
                    .bestPurchaseMonthAmount(peakPurchaseAmount.compareTo(BigDecimal.ZERO) > 0
                            ? peakPurchaseAmount : BigDecimal.ZERO)
                    .build();
        }

        // 10. Top Buyers, Top Suppliers & AR Aging Matrix
        final BigDecimal periodTotalSales = totalSales;
        final BigDecimal periodTotalPurchases = totalPurchases;

        List<TopPartyMetric> topBuyers = buyerMap.values().stream()
                .sorted((a, b) -> b.totalAmount.compareTo(a.totalAmount))
                .limit(10)
                .map(pa -> TopPartyMetric.builder()
                        .partyId(pa.partyId)
                        .partyName(pa.partyName)
                        .city(pa.city)
                        .gstin(pa.gstin)
                        .invoiceCount(pa.invoiceCount)
                        .totalAmount(pa.totalAmount)
                        .paidAmount(pa.paidAmount)
                        .outstandingAmount(pa.outstandingAmount)
                        .sharePercent(pct(pa.totalAmount, periodTotalSales))
                        .lastActivityDate(pa.lastDate)
                        .build())
                .toList();

        List<TopPartyMetric> topSuppliers = supplierMap.values().stream()
                .sorted((a, b) -> b.totalAmount.compareTo(a.totalAmount))
                .limit(8)
                .map(pa -> TopPartyMetric.builder()
                        .partyId(pa.partyId)
                        .partyName(pa.partyName)
                        .city(pa.city)
                        .gstin(pa.gstin)
                        .invoiceCount(pa.invoiceCount)
                        .totalAmount(pa.totalAmount)
                        .paidAmount(pa.paidAmount)
                        .outstandingAmount(pa.outstandingAmount)
                        .sharePercent(pct(pa.totalAmount, periodTotalPurchases))
                        .lastActivityDate(pa.lastDate)
                        .build())
                .toList();

        List<ArAgingRow> arAgingSummary = agingMap.values().stream()
                .sorted((a, b) -> b.totalDue.compareTo(a.totalDue))
                .limit(10)
                .map(ag -> ArAgingRow.builder()
                        .partyId(ag.partyId)
                        .partyName(ag.partyName)
                        .current0To30(ag.current0To30)
                        .days31To60(ag.days31To60)
                        .days61To90(ag.days61To90)
                        .days91Plus(ag.days91Plus)
                        .totalDue(ag.totalDue)
                        .invoiceCount(ag.invoiceCount)
                        .build())
                .toList();

        // Sort Watchlists & Activities
        receivablesWatch.sort((a, b) -> b.getOutstandingAmount().compareTo(a.getOutstandingAmount()));
        if (receivablesWatch.size() > 10) receivablesWatch = receivablesWatch.subList(0, 10);

        payablesWatch.sort((a, b) -> b.getOutstandingAmount().compareTo(a.getOutstandingAmount()));
        if (payablesWatch.size() > 10) payablesWatch = payablesWatch.subList(0, 10);

        activityCandidates.sort((a, b) -> {
            LocalDate da = a.getActivityDate() != null ? a.getActivityDate() : LocalDate.MIN;
            LocalDate db = b.getActivityDate() != null ? b.getActivityDate() : LocalDate.MIN;
            return db.compareTo(da);
        });
        List<RecentActivityItem> recentActivities = activityCandidates.size() > 10
                ? activityCandidates.subList(0, 10)
                : activityCandidates;

        BigDecimal outputGstTotal = outCgst.add(outSgst).add(outIgst);
        BigDecimal inputGstTotal = inCgst.add(inSgst).add(inIgst);
        BigDecimal netGstPayable = outputGstTotal.subtract(inputGstTotal);

        BigDecimal grossSpread = totalSales.subtract(totalPurchases);
        BigDecimal grossMarginPct = totalSales.compareTo(BigDecimal.ZERO) > 0
                ? grossSpread.multiply(BigDecimal.valueOf(100)).divide(totalSales, 1, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        List<BreakdownSlice> salesByPaymentMode = paymentModeMap.values().stream()
                .sorted((a, b) -> b.amount.compareTo(a.amount))
                .map(m -> BreakdownSlice.builder()
                        .label(m.label)
                        .count(m.count)
                        .amount(m.amount)
                        .percent(pct(m.amount, periodTotalSales))
                        .build())
                .toList();

        ExecutiveKpis kpis = ExecutiveKpis.builder()
                .totalSales(totalSales)
                .salesCount(salesCount)
                .proformaCount(proformaCount)
                .gstSalesAmount(gstSales)
                .nonGstSalesAmount(nonGstSales)
                .totalPurchases(totalPurchases)
                .purchasesCount(purchasesCount)
                .gstPurchasesAmount(gstPurchases)
                .nonGstPurchasesAmount(nonGstPurchases)
                .grossSpread(grossSpread)
                .grossMarginPercent(grossMarginPct)
                .totalReceivables(totalReceivables)
                .receivableInvoicesCount(receivableCount)
                .overdue30Plus(overdue30Plus)
                .overdue90Plus(overdue90Plus)
                .totalPayables(totalPayables)
                .payableBillsCount(payableCount)
                .cashBalance(cashBalance)
                .bankBalance(bankBalance)
                .totalLiquidFunds(cashBalance.add(bankBalance))
                .totalReceipts(totalReceipts)
                .totalPayments(totalPayments)
                .totalExpenses(totalExpenses)
                .netCashFlow(totalReceipts.subtract(totalPayments).subtract(totalExpenses))
                .totalProducts(totalProducts)
                .activeProducts(activeProducts)
                .stockValueCost(stockCostValue.setScale(2, RoundingMode.HALF_UP))
                .stockValueRetail(stockRetailValue.setScale(2, RoundingMode.HALF_UP))
                .lowStockCount(lowStockCount)
                .outOfStockCount(outOfStockCount)
                .totalCustomers(totalCustomers)
                .totalSuppliers(totalSuppliers)
                .chinaImportsCount(importsCount)
                .chinaImportsRmbTotal(importsRmbTotal)
                .chinaImportsLandedCost(importsLandedTotal)
                .outputGstTotal(outputGstTotal)
                .inputGstTotal(inputGstTotal)
                .netGstPayable(netGstPayable)
                .build();

        GstSummaryBreakdown gstSummary = GstSummaryBreakdown.builder()
                .outputCgst(outCgst)
                .outputSgst(outSgst)
                .outputIgst(outIgst)
                .outputTotal(outputGstTotal)
                .inputCgst(inCgst)
                .inputSgst(inSgst)
                .inputIgst(inIgst)
                .inputTotal(inputGstTotal)
                .netGstPayable(netGstPayable)
                .build();

        return DashboardOverviewResponse.builder()
                .companyId(company.getId())
                .companyName(company.getCompanyName())
                .companyCode(company.getCompanyCode())
                .gstin(company.getGstin())
                .currencyCode(company.getCurrencyCode() != null ? company.getCurrencyCode() : "INR")
                .periodLabel(periodLabel)
                .asOfDate(today)
                .kpis(kpis)
                .peakMonth(peakMonth)
                .gstSummary(gstSummary)
                .monthlyTrends(monthlyTrends)
                .topBuyers(topBuyers)
                .topSuppliers(topSuppliers)
                .topProducts(topProducts)
                .lowStockAlerts(lowStockAlerts)
                .receivablesWatch(receivablesWatch)
                .payablesWatch(payablesWatch)
                .arAgingSummary(arAgingSummary)
                .accounts(accountSnapshots)
                .recentImports(recentImports)
                .recentActivities(recentActivities)
                .salesByPaymentMode(salesByPaymentMode)
                .customerOptions(customerOptions)
                .build();
    }

    private static boolean inWindow(LocalDate date, LocalDate startDate) {
        if (startDate == null) return true;
        return date != null && !date.isBefore(startDate);
    }

    private static BigDecimal bd(Object val) {
        if (val == null) return BigDecimal.ZERO;
        if (val instanceof BigDecimal b) return b;
        return new BigDecimal(val.toString());
    }

    private static BigDecimal pct(BigDecimal part, BigDecimal total) {
        if (part == null || total == null || total.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO;
        }
        return part.multiply(BigDecimal.valueOf(100)).divide(total, 1, RoundingMode.HALF_UP);
    }

    private static class MonthAccumulator {
        BigDecimal salesAmount = BigDecimal.ZERO;
        BigDecimal purchaseAmount = BigDecimal.ZERO;
        long salesCount = 0;
        long purchaseCount = 0;
        BigDecimal receiptsAmount = BigDecimal.ZERO;
        BigDecimal expensesAmount = BigDecimal.ZERO;
    }

    private static class PartyAccumulator {
        final UUID partyId;
        final String partyName;
        final String city;
        final String gstin;
        long invoiceCount = 0;
        BigDecimal totalAmount = BigDecimal.ZERO;
        BigDecimal paidAmount = BigDecimal.ZERO;
        BigDecimal outstandingAmount = BigDecimal.ZERO;
        LocalDate lastDate = null;

        PartyAccumulator(UUID partyId, String partyName, String city, String gstin) {
            this.partyId = partyId;
            this.partyName = partyName;
            this.city = city;
            this.gstin = gstin;
        }
    }

    private static class AgingAccumulator {
        final UUID partyId;
        final String partyName;
        BigDecimal current0To30 = BigDecimal.ZERO;
        BigDecimal days31To60 = BigDecimal.ZERO;
        BigDecimal days61To90 = BigDecimal.ZERO;
        BigDecimal days91Plus = BigDecimal.ZERO;
        BigDecimal totalDue = BigDecimal.ZERO;
        long invoiceCount = 0;

        AgingAccumulator(UUID partyId, String partyName) {
            this.partyId = partyId;
            this.partyName = partyName;
        }
    }

    private static class ModeAccumulator {
        final String label;
        long count = 0;
        BigDecimal amount = BigDecimal.ZERO;

        ModeAccumulator(String label) {
            this.label = label;
        }
    }
}

