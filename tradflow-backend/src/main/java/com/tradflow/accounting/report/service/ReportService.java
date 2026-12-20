package com.tradflow.accounting.report.service;

import com.tradflow.accounting.common.exception.ResourceNotFoundException;
import com.tradflow.accounting.company.entity.Company;
import com.tradflow.accounting.company.repository.CompanyRepository;
import com.tradflow.accounting.product.entity.Product;
import com.tradflow.accounting.report.dto.ReportDtos.*;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
@RequiredArgsConstructor
public class ReportService {

    private static final DateTimeFormatter DATE_FMT = DateTimeFormatter.ofPattern("dd-MM-yyyy");

    @PersistenceContext
    private final EntityManager em;

    private final CompanyRepository companyRepository;

    @Transactional(readOnly = true)
    public ReportFilterOptionsResponse getFilterOptions(UUID companyId) {
        companyRepository.findById(companyId)
                .orElseThrow(() -> new ResourceNotFoundException("Company not found: " + companyId));

        List<Object[]> partyRows = em.createQuery("""
                SELECT p.id, p.partyName, p.partyType
                FROM Party p
                WHERE p.company.id = :cid AND p.active = true
                ORDER BY p.partyName ASC
                """, Object[].class)
                .setParameter("cid", companyId)
                .getResultList();

        List<LookupItem> parties = new ArrayList<>();
        for (Object[] r : partyRows) {
            parties.add(LookupItem.builder()
                    .id((UUID) r[0])
                    .label((String) r[1])
                    .subType((String) r[2])
                    .build());
        }

        List<Object[]> productRows = em.createQuery("""
                SELECT p.id, p.productCode, p.productName
                FROM Product p
                WHERE p.company.id = :cid AND p.active = true
                ORDER BY p.productName ASC
                """, Object[].class)
                .setParameter("cid", companyId)
                .getResultList();

        List<LookupItem> products = new ArrayList<>();
        for (Object[] r : productRows) {
            products.add(LookupItem.builder()
                    .id((UUID) r[0])
                    .label(r[1] + " — " + r[2])
                    .subType((String) r[1])
                    .build());
        }

        return ReportFilterOptionsResponse.builder()
                .catalog(buildCatalog())
                .parties(parties)
                .products(products)
                .build();
    }

    @Transactional(readOnly = true)
    public ReportPreviewResponse generateReport(ReportFilterRequest req) {
        if (req.getCompanyId() == null) {
            throw new IllegalArgumentException("Company ID is required.");
        }
        ReportType type = req.getReportType() != null ? req.getReportType() : ReportType.SALES_REGISTER;
        Company company = companyRepository.findById(req.getCompanyId())
                .orElseThrow(() -> new ResourceNotFoundException("Company not found: " + req.getCompanyId()));

        String filterSummary = buildFilterSummary(req);

        return switch (type) {
            case SALES_REGISTER -> buildSalesRegister(company, req, filterSummary);
            case PURCHASE_REGISTER -> buildPurchaseRegister(company, req, filterSummary);
            case PARTY_SUMMARY -> buildPartySummary(company, req, filterSummary);
            case PRODUCT_PERFORMANCE -> buildProductPerformance(company, req, filterSummary);
            case STOCK_SUMMARY -> buildStockSummary(company, req, filterSummary);
            case GST_SUMMARY -> buildGstSummary(company, req, filterSummary);
            case FINANCE_TRANSACTIONS -> buildFinanceTransactions(company, req, filterSummary);
            case CHINA_IMPORTS -> buildChinaImports(company, req, filterSummary);
        };
    }

    private ReportPreviewResponse buildSalesRegister(Company company, ReportFilterRequest req, String filterSummary) {
        List<Object[]> rowsRaw = em.createQuery("""
                SELECT s.invoiceNumber, s.invoiceDate, s.transactionType, s.isTemporary,
                       s.paymentMode, s.taxableAmount, s.cgstAmount, s.sgstAmount, s.igstAmount,
                       s.grandTotal, s.paidAmount, s.outstandingAmount, s.status,
                       p.id, p.partyName, p.gstin
                FROM Sale s
                LEFT JOIN s.customer p
                WHERE s.company.id = :cid
                ORDER BY s.invoiceDate DESC, s.createdAt DESC
                """, Object[].class)
                .setParameter("cid", company.getId())
                .getResultList();

        String search = norm(req.getSearch());
        String txFilter = normUpper(req.getTransactionType());
        String statusFilter = normUpper(req.getStatus());

        List<Map<String, Object>> rows = new ArrayList<>();
        BigDecimal sumTaxable = BigDecimal.ZERO;
        BigDecimal sumCgst = BigDecimal.ZERO;
        BigDecimal sumSgst = BigDecimal.ZERO;
        BigDecimal sumIgst = BigDecimal.ZERO;
        BigDecimal sumTotal = BigDecimal.ZERO;
        BigDecimal sumPaid = BigDecimal.ZERO;
        BigDecimal sumDue = BigDecimal.ZERO;

        for (Object[] r : rowsRaw) {
            String invNo = str(r[0]);
            LocalDate invDate = (LocalDate) r[1];
            String txType = str(r[2]);
            boolean isTemp = Boolean.TRUE.equals(r[3]);
            String payMode = str(r[4]);
            BigDecimal taxable = bd(r[5]);
            BigDecimal cgst = bd(r[6]);
            BigDecimal sgst = bd(r[7]);
            BigDecimal igst = bd(r[8]);
            BigDecimal total = bd(r[9]);
            BigDecimal paid = bd(r[10]);
            BigDecimal due = bd(r[11]);
            String status = str(r[12]);
            UUID custId = (UUID) r[13];
            String custName = r[14] != null ? str(r[14]) : "Walk-in";
            String custGstin = str(r[15]);

            if (!inDateRange(invDate, req.getStartDate(), req.getEndDate())) continue;
            if (req.getPartyId() != null && !req.getPartyId().equals(custId)) continue;
            if (Boolean.TRUE.equals(req.getOnlyWithDue()) && due.compareTo(BigDecimal.ZERO) <= 0) continue;

            if (txFilter != null) {
                if ("PROFORMA".equals(txFilter)) {
                    if (!isTemp) continue;
                } else {
                    if (isTemp || !txFilter.equalsIgnoreCase(txType)) continue;
                }
            }
            if (statusFilter != null && !statusFilter.equalsIgnoreCase(status)) continue;
            if (!matchesSearch(search, invNo, custName, custGstin, payMode)) continue;

            String docLabel = isTemp ? "Proforma" : ("GST".equalsIgnoreCase(txType) ? "GST Invoice" : "Non-GST");
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("invoiceNumber", invNo);
            row.put("invoiceDate", formatDate(invDate));
            row.put("docType", docLabel);
            row.put("customerName", custName);
            row.put("customerGstin", blankDash(custGstin));
            row.put("paymentMode", payMode);
            row.put("taxableAmount", scale2(taxable));
            row.put("cgstAmount", scale2(cgst));
            row.put("sgstAmount", scale2(sgst));
            row.put("igstAmount", scale2(igst));
            row.put("grandTotal", scale2(total));
            row.put("paidAmount", scale2(paid));
            row.put("outstandingAmount", scale2(due));
            row.put("status", status);
            rows.add(row);

            if (!"CANCELLED".equalsIgnoreCase(status)) {
                sumTaxable = sumTaxable.add(taxable);
                sumCgst = sumCgst.add(cgst);
                sumSgst = sumSgst.add(sgst);
                sumIgst = sumIgst.add(igst);
                sumTotal = sumTotal.add(total);
                sumPaid = sumPaid.add(paid);
                sumDue = sumDue.add(due);
            }
        }

        List<ReportColumn> cols = List.of(
                col("invoiceNumber", "Invoice #", "left", "text"),
                col("invoiceDate", "Date", "left", "date"),
                col("docType", "Type", "center", "badge"),
                col("customerName", "Customer Party", "left", "text"),
                col("customerGstin", "GSTIN", "left", "text"),
                col("paymentMode", "Mode", "center", "text"),
                col("taxableAmount", "Taxable (₹)", "right", "currency"),
                col("cgstAmount", "CGST (₹)", "right", "currency"),
                col("sgstAmount", "SGST (₹)", "right", "currency"),
                col("igstAmount", "IGST (₹)", "right", "currency"),
                col("grandTotal", "Total (₹)", "right", "currency"),
                col("paidAmount", "Paid (₹)", "right", "currency"),
                col("outstandingAmount", "Due (₹)", "right", "currency"),
                col("status", "Status", "center", "badge")
        );

        Map<String, Object> totals = new LinkedHashMap<>();
        totals.put("invoiceNumber", "TOTAL (" + rows.size() + " invoices)");
        totals.put("taxableAmount", scale2(sumTaxable));
        totals.put("cgstAmount", scale2(sumCgst));
        totals.put("sgstAmount", scale2(sumSgst));
        totals.put("igstAmount", scale2(sumIgst));
        totals.put("grandTotal", scale2(sumTotal));
        totals.put("paidAmount", scale2(sumPaid));
        totals.put("outstandingAmount", scale2(sumDue));

        List<ReportKpi> kpis = List.of(
                kpi("Total Invoices", String.valueOf(rows.size()), "blue"),
                kpi("Total Sales Value", formatInr(sumTotal), "emerald"),
                kpi("Total Tax (GST)", formatInr(sumCgst.add(sumSgst).add(sumIgst)), "indigo"),
                kpi("Pending Due", formatInr(sumDue), "amber")
        );

        return baseResponse(company, ReportType.SALES_REGISTER, "Sales Register Report",
                "Detailed outward GST, Non-GST, and Proforma sales register", filterSummary, kpis, cols, rows, totals);
    }

    private ReportPreviewResponse buildPurchaseRegister(Company company, ReportFilterRequest req, String filterSummary) {
        List<Object[]> rowsRaw = em.createQuery("""
                SELECT p.purchaseNumber, p.purchaseDate, p.supplierInvoiceNumber, p.transactionType,
                       p.taxableAmount, p.cgstAmount, p.sgstAmount, p.igstAmount,
                       p.grandTotal, p.paidAmount, p.outstandingAmount, p.status,
                       s.id, s.partyName, s.gstin
                FROM Purchase p
                LEFT JOIN p.supplier s
                WHERE p.company.id = :cid
                ORDER BY p.purchaseDate DESC, p.createdAt DESC
                """, Object[].class)
                .setParameter("cid", company.getId())
                .getResultList();

        String search = norm(req.getSearch());
        String txFilter = normUpper(req.getTransactionType());
        String statusFilter = normUpper(req.getStatus());

        List<Map<String, Object>> rows = new ArrayList<>();
        BigDecimal sumTaxable = BigDecimal.ZERO;
        BigDecimal sumCgst = BigDecimal.ZERO;
        BigDecimal sumSgst = BigDecimal.ZERO;
        BigDecimal sumIgst = BigDecimal.ZERO;
        BigDecimal sumTotal = BigDecimal.ZERO;
        BigDecimal sumPaid = BigDecimal.ZERO;
        BigDecimal sumDue = BigDecimal.ZERO;

        for (Object[] r : rowsRaw) {
            String purNo = str(r[0]);
            LocalDate purDate = (LocalDate) r[1];
            String supBillNo = str(r[2]);
            String txType = str(r[3]);
            BigDecimal taxable = bd(r[4]);
            BigDecimal cgst = bd(r[5]);
            BigDecimal sgst = bd(r[6]);
            BigDecimal igst = bd(r[7]);
            BigDecimal total = bd(r[8]);
            BigDecimal paid = bd(r[9]);
            BigDecimal due = bd(r[10]);
            String status = str(r[11]);
            UUID supId = (UUID) r[12];
            String supName = r[13] != null ? str(r[13]) : "Supplier";
            String supGstin = str(r[14]);

            if (!inDateRange(purDate, req.getStartDate(), req.getEndDate())) continue;
            if (req.getPartyId() != null && !req.getPartyId().equals(supId)) continue;
            if (Boolean.TRUE.equals(req.getOnlyWithDue()) && due.compareTo(BigDecimal.ZERO) <= 0) continue;
            if (txFilter != null && !txFilter.equalsIgnoreCase(txType)) continue;
            if (statusFilter != null && !statusFilter.equalsIgnoreCase(status)) continue;
            if (!matchesSearch(search, purNo, supBillNo, supName, supGstin)) continue;

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("purchaseNumber", purNo);
            row.put("purchaseDate", formatDate(purDate));
            row.put("supplierInvoiceNumber", blankDash(supBillNo));
            row.put("supplierName", supName);
            row.put("supplierGstin", blankDash(supGstin));
            row.put("transactionType", txType);
            row.put("taxableAmount", scale2(taxable));
            row.put("cgstAmount", scale2(cgst));
            row.put("sgstAmount", scale2(sgst));
            row.put("igstAmount", scale2(igst));
            row.put("grandTotal", scale2(total));
            row.put("paidAmount", scale2(paid));
            row.put("outstandingAmount", scale2(due));
            row.put("status", status);
            rows.add(row);

            if (!"CANCELLED".equalsIgnoreCase(status)) {
                sumTaxable = sumTaxable.add(taxable);
                sumCgst = sumCgst.add(cgst);
                sumSgst = sumSgst.add(sgst);
                sumIgst = sumIgst.add(igst);
                sumTotal = sumTotal.add(total);
                sumPaid = sumPaid.add(paid);
                sumDue = sumDue.add(due);
            }
        }

        List<ReportColumn> cols = List.of(
                col("purchaseNumber", "Purchase #", "left", "text"),
                col("purchaseDate", "Date", "left", "date"),
                col("supplierInvoiceNumber", "Supplier Bill #", "left", "text"),
                col("supplierName", "Supplier Party", "left", "text"),
                col("supplierGstin", "GSTIN", "left", "text"),
                col("transactionType", "Type", "center", "badge"),
                col("taxableAmount", "Taxable (₹)", "right", "currency"),
                col("cgstAmount", "CGST (₹)", "right", "currency"),
                col("sgstAmount", "SGST (₹)", "right", "currency"),
                col("igstAmount", "IGST (₹)", "right", "currency"),
                col("grandTotal", "Total (₹)", "right", "currency"),
                col("paidAmount", "Paid (₹)", "right", "currency"),
                col("outstandingAmount", "Payable (₹)", "right", "currency"),
                col("status", "Status", "center", "badge")
        );

        Map<String, Object> totals = new LinkedHashMap<>();
        totals.put("purchaseNumber", "TOTAL (" + rows.size() + " bills)");
        totals.put("taxableAmount", scale2(sumTaxable));
        totals.put("cgstAmount", scale2(sumCgst));
        totals.put("sgstAmount", scale2(sumSgst));
        totals.put("igstAmount", scale2(sumIgst));
        totals.put("grandTotal", scale2(sumTotal));
        totals.put("paidAmount", scale2(sumPaid));
        totals.put("outstandingAmount", scale2(sumDue));

        List<ReportKpi> kpis = List.of(
                kpi("Total Purchase Bills", String.valueOf(rows.size()), "blue"),
                kpi("Total Purchase Value", formatInr(sumTotal), "indigo"),
                kpi("Input Tax (ITC)", formatInr(sumCgst.add(sumSgst).add(sumIgst)), "emerald"),
                kpi("Payables Due", formatInr(sumDue), "rose")
        );

        return baseResponse(company, ReportType.PURCHASE_REGISTER, "Purchase Register Report",
                "Vendor bills, input tax credit, and settlement balances", filterSummary, kpis, cols, rows, totals);
    }

    private ReportPreviewResponse buildPartySummary(Company company, ReportFilterRequest req, String filterSummary) {
        List<Object[]> partiesRaw = em.createQuery("""
                SELECT p.id, p.partyName, p.partyType, p.city, p.gstin, p.phone, p.email, p.active
                FROM Party p
                WHERE p.company.id = :cid
                ORDER BY p.partyName ASC
                """, Object[].class)
                .setParameter("cid", company.getId())
                .getResultList();

        List<Object[]> salesAgg = em.createQuery("""
                SELECT s.customer.id, s.invoiceDate, s.grandTotal, s.outstandingAmount
                FROM Sale s
                WHERE s.company.id = :cid AND s.status <> 'CANCELLED' AND s.isTemporary = false
                """, Object[].class)
                .setParameter("cid", company.getId())
                .getResultList();

        List<Object[]> purAgg = em.createQuery("""
                SELECT p.supplier.id, p.purchaseDate, p.grandTotal, p.outstandingAmount
                FROM Purchase p
                WHERE p.company.id = :cid AND p.status <> 'CANCELLED'
                """, Object[].class)
                .setParameter("cid", company.getId())
                .getResultList();

        Map<UUID, BigDecimal[]> partyNumbers = new HashMap<>(); // [salesTotal, salesDue, purTotal, purDue]
        Map<UUID, LocalDate> lastDateMap = new HashMap<>();

        for (Object[] r : salesAgg) {
            UUID pid = (UUID) r[0];
            LocalDate dt = (LocalDate) r[1];
            if (pid == null) continue;
            BigDecimal[] arr = partyNumbers.computeIfAbsent(pid, k -> new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO});
            arr[1] = arr[1].add(bd(r[3]));
            if (inDateRange(dt, req.getStartDate(), req.getEndDate())) {
                arr[0] = arr[0].add(bd(r[2]));
            }
            if (dt != null && (!lastDateMap.containsKey(pid) || dt.isAfter(lastDateMap.get(pid)))) {
                lastDateMap.put(pid, dt);
            }
        }
        for (Object[] r : purAgg) {
            UUID pid = (UUID) r[0];
            LocalDate dt = (LocalDate) r[1];
            if (pid == null) continue;
            BigDecimal[] arr = partyNumbers.computeIfAbsent(pid, k -> new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO});
            arr[3] = arr[3].add(bd(r[3]));
            if (inDateRange(dt, req.getStartDate(), req.getEndDate())) {
                arr[2] = arr[2].add(bd(r[2]));
            }
            if (dt != null && (!lastDateMap.containsKey(pid) || dt.isAfter(lastDateMap.get(pid)))) {
                lastDateMap.put(pid, dt);
            }
        }

        String pTypeFilter = normUpper(req.getPartyType());
        String statusFilter = normUpper(req.getStatus());
        String search = norm(req.getSearch());

        List<Map<String, Object>> rows = new ArrayList<>();
        BigDecimal sumSales = BigDecimal.ZERO;
        BigDecimal sumRec = BigDecimal.ZERO;
        BigDecimal sumPur = BigDecimal.ZERO;
        BigDecimal sumPay = BigDecimal.ZERO;

        for (Object[] r : partiesRaw) {
            UUID pid = (UUID) r[0];
            String name = str(r[1]);
            String pType = str(r[2]);
            String city = str(r[3]);
            String gstin = str(r[4]);
            String phone = str(r[5]);
            boolean active = Boolean.TRUE.equals(r[7]);

            if (req.getPartyId() != null && !req.getPartyId().equals(pid)) continue;
            if (pTypeFilter != null) {
                if ("CUSTOMER".equals(pTypeFilter) && !("CUSTOMER".equalsIgnoreCase(pType) || "BOTH".equalsIgnoreCase(pType))) continue;
                if ("SUPPLIER".equals(pTypeFilter) && !("SUPPLIER".equalsIgnoreCase(pType) || "BOTH".equalsIgnoreCase(pType))) continue;
                if ("BOTH".equals(pTypeFilter) && !"BOTH".equalsIgnoreCase(pType)) continue;
            }
            if ("ACTIVE".equals(statusFilter) && !active) continue;
            if ("INACTIVE".equals(statusFilter) && active) continue;

            BigDecimal[] arr = partyNumbers.getOrDefault(pid, new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO});
            if (Boolean.TRUE.equals(req.getOnlyWithDue()) && arr[1].compareTo(BigDecimal.ZERO) <= 0 && arr[3].compareTo(BigDecimal.ZERO) <= 0) {
                continue;
            }
            if (!matchesSearch(search, name, pType, city, gstin, phone)) continue;

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("partyName", name);
            row.put("partyType", pType);
            row.put("city", blankDash(city));
            row.put("gstin", blankDash(gstin));
            row.put("phone", blankDash(phone));
            row.put("salesTotal", scale2(arr[0]));
            row.put("purchasesTotal", scale2(arr[2]));
            row.put("receivableDue", scale2(arr[1]));
            row.put("payableDue", scale2(arr[3]));
            row.put("lastActivityDate", formatDate(lastDateMap.get(pid)));
            row.put("activeStatus", active ? "ACTIVE" : "INACTIVE");
            rows.add(row);

            sumSales = sumSales.add(arr[0]);
            sumRec = sumRec.add(arr[1]);
            sumPur = sumPur.add(arr[2]);
            sumPay = sumPay.add(arr[3]);
        }

        List<ReportColumn> cols = List.of(
                col("partyName", "Party Name", "left", "text"),
                col("partyType", "Role", "center", "badge"),
                col("city", "City", "left", "text"),
                col("gstin", "GSTIN", "left", "text"),
                col("phone", "Phone", "left", "text"),
                col("salesTotal", "Sales (₹)", "right", "currency"),
                col("purchasesTotal", "Purchases (₹)", "right", "currency"),
                col("receivableDue", "Receivable (₹)", "right", "currency"),
                col("payableDue", "Payable (₹)", "right", "currency"),
                col("lastActivityDate", "Last Activity", "left", "date"),
                col("activeStatus", "Status", "center", "badge")
        );

        Map<String, Object> totals = new LinkedHashMap<>();
        totals.put("partyName", "TOTAL (" + rows.size() + " parties)");
        totals.put("salesTotal", scale2(sumSales));
        totals.put("purchasesTotal", scale2(sumPur));
        totals.put("receivableDue", scale2(sumRec));
        totals.put("payableDue", scale2(sumPay));

        List<ReportKpi> kpis = List.of(
                kpi("Parties Listed", String.valueOf(rows.size()), "blue"),
                kpi("Period Sales Turnover", formatInr(sumSales), "emerald"),
                kpi("Total Receivables", formatInr(sumRec), "amber"),
                kpi("Total Payables", formatInr(sumPay), "rose")
        );

        return baseResponse(company, ReportType.PARTY_SUMMARY, "Party Turnover & Outstanding Report",
                "Customer and Supplier trading totals, receivables, and payables", filterSummary, kpis, cols, rows, totals);
    }

    private ReportPreviewResponse buildProductPerformance(Company company, ReportFilterRequest req, String filterSummary) {
        List<Product> products = em.createQuery("""
                SELECT p FROM Product p
                LEFT JOIN FETCH p.unit
                LEFT JOIN FETCH p.category
                WHERE p.company.id = :cid
                ORDER BY p.productName ASC
                """, Product.class)
                .setParameter("cid", company.getId())
                .getResultList();

        List<Object[]> soldRaw = em.createQuery("""
                SELECT si.product.id, SUM(si.quantity), SUM(si.totalAmount)
                FROM SaleItem si
                JOIN si.sale s
                WHERE s.company.id = :cid AND s.status <> 'CANCELLED' AND s.isTemporary = false
                  AND (:startDate IS NULL OR s.invoiceDate >= :startDate)
                  AND (:endDate IS NULL OR s.invoiceDate <= :endDate)
                  AND (:partyId IS NULL OR s.customer.id = :partyId)
                GROUP BY si.product.id
                """, Object[].class)
                .setParameter("cid", company.getId())
                .setParameter("startDate", req.getStartDate())
                .setParameter("endDate", req.getEndDate())
                .setParameter("partyId", req.getPartyId())
                .getResultList();

        List<Object[]> purRaw = em.createQuery("""
                SELECT pi.product.id, SUM(pi.quantity), SUM(pi.totalAmount)
                FROM PurchaseItem pi
                JOIN pi.purchase p
                WHERE p.company.id = :cid AND p.status <> 'CANCELLED'
                  AND (:startDate IS NULL OR p.purchaseDate >= :startDate)
                  AND (:endDate IS NULL OR p.purchaseDate <= :endDate)
                  AND (:partyId IS NULL OR p.supplier.id = :partyId)
                GROUP BY pi.product.id
                """, Object[].class)
                .setParameter("cid", company.getId())
                .setParameter("startDate", req.getStartDate())
                .setParameter("endDate", req.getEndDate())
                .setParameter("partyId", req.getPartyId())
                .getResultList();

        Map<UUID, BigDecimal[]> soldMap = new HashMap<>();
        for (Object[] r : soldRaw) {
            soldMap.put((UUID) r[0], new BigDecimal[]{bd(r[1]), bd(r[2])});
        }
        Map<UUID, BigDecimal[]> purMap = new HashMap<>();
        for (Object[] r : purRaw) {
            purMap.put((UUID) r[0], new BigDecimal[]{bd(r[1]), bd(r[2])});
        }

        String statusFilter = normUpper(req.getStatus());
        String search = norm(req.getSearch());
        List<Map<String, Object>> rows = new ArrayList<>();

        BigDecimal sumQtySold = BigDecimal.ZERO;
        BigDecimal sumSalesRev = BigDecimal.ZERO;
        BigDecimal sumQtyPur = BigDecimal.ZERO;
        BigDecimal sumPurSpend = BigDecimal.ZERO;
        BigDecimal sumStockVal = BigDecimal.ZERO;

        for (Product p : products) {
            if (req.getProductId() != null && !req.getProductId().equals(p.getId())) continue;
            String stockStatus = resolveStockStatus(p);
            if (statusFilter != null && !statusFilter.equalsIgnoreCase(stockStatus)) continue;
            if (!matchesSearch(search, p.getProductCode(), p.getProductName(), p.getHsnCode(), p.getBrand())) continue;

            BigDecimal[] sold = soldMap.getOrDefault(p.getId(), new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO});
            BigDecimal[] pur = purMap.getOrDefault(p.getId(), new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO});
            BigDecimal stock = bd(p.getCurrentStock());
            BigDecimal stockCost = stock.max(BigDecimal.ZERO).multiply(bd(p.getPurchasePrice())).setScale(2, RoundingMode.HALF_UP);
            String unitCode = p.getUnit() != null ? p.getUnit().getShortCode() : "PCS";

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("productCode", p.getProductCode());
            row.put("productName", p.getProductName());
            row.put("hsnCode", blankDash(p.getHsnCode()));
            row.put("unitShortCode", unitCode);
            row.put("qtySold", sold[0].setScale(2, RoundingMode.HALF_UP));
            row.put("salesRevenue", scale2(sold[1]));
            row.put("qtyPurchased", pur[0].setScale(2, RoundingMode.HALF_UP));
            row.put("purchaseSpend", scale2(pur[1]));
            row.put("currentStock", stock.setScale(2, RoundingMode.HALF_UP));
            row.put("sellingPrice", scale2(bd(p.getSellingPrice())));
            row.put("stockCostValue", stockCost);
            row.put("stockStatus", stockStatus);
            rows.add(row);

            sumQtySold = sumQtySold.add(sold[0]);
            sumSalesRev = sumSalesRev.add(sold[1]);
            sumQtyPur = sumQtyPur.add(pur[0]);
            sumPurSpend = sumPurSpend.add(pur[1]);
            sumStockVal = sumStockVal.add(stockCost);
        }

        // Sort highest revenue first
        rows.sort((a, b) -> ((BigDecimal) b.get("salesRevenue")).compareTo((BigDecimal) a.get("salesRevenue")));

        List<ReportColumn> cols = List.of(
                col("productCode", "SKU Code", "left", "text"),
                col("productName", "Product Name", "left", "text"),
                col("hsnCode", "HSN", "left", "text"),
                col("unitShortCode", "Unit", "center", "text"),
                col("qtySold", "Qty Sold", "right", "number"),
                col("salesRevenue", "Sales Rev (₹)", "right", "currency"),
                col("qtyPurchased", "Qty Bought", "right", "number"),
                col("purchaseSpend", "Purchase (₹)", "right", "currency"),
                col("currentStock", "In Stock", "right", "number"),
                col("sellingPrice", "Sell Rate (₹)", "right", "currency"),
                col("stockCostValue", "Stock Val (₹)", "right", "currency"),
                col("stockStatus", "Stock Status", "center", "badge")
        );

        Map<String, Object> totals = new LinkedHashMap<>();
        totals.put("productCode", "TOTAL (" + rows.size() + " SKUs)");
        totals.put("qtySold", sumQtySold.setScale(2, RoundingMode.HALF_UP));
        totals.put("salesRevenue", scale2(sumSalesRev));
        totals.put("qtyPurchased", sumQtyPur.setScale(2, RoundingMode.HALF_UP));
        totals.put("purchaseSpend", scale2(sumPurSpend));
        totals.put("stockCostValue", scale2(sumStockVal));

        List<ReportKpi> kpis = List.of(
                kpi("Products Analyzed", String.valueOf(rows.size()), "blue"),
                kpi("Total Units Sold", sumQtySold.setScale(2, RoundingMode.HALF_UP).toPlainString(), "indigo"),
                kpi("Product Sales Revenue", formatInr(sumSalesRev), "emerald"),
                kpi("Stock Cost Valuation", formatInr(sumStockVal), "slate")
        );

        return baseResponse(company, ReportType.PRODUCT_PERFORMANCE, "Product Sales & Stock Report",
                "Product-wise sales velocity, purchase inflow, and current warehouse valuation", filterSummary, kpis, cols, rows, totals);
    }

    private ReportPreviewResponse buildStockSummary(Company company, ReportFilterRequest req, String filterSummary) {
        List<Product> products = em.createQuery("""
                SELECT p FROM Product p
                LEFT JOIN FETCH p.unit
                LEFT JOIN FETCH p.category
                WHERE p.company.id = :cid
                ORDER BY p.currentStock ASC, p.productName ASC
                """, Product.class)
                .setParameter("cid", company.getId())
                .getResultList();

        String statusFilter = normUpper(req.getStatus());
        String search = norm(req.getSearch());
        List<Map<String, Object>> rows = new ArrayList<>();

        BigDecimal sumUnits = BigDecimal.ZERO;
        BigDecimal sumCostVal = BigDecimal.ZERO;
        BigDecimal sumRetailVal = BigDecimal.ZERO;
        long lowOrOutCount = 0;

        for (Product p : products) {
            if (req.getProductId() != null && !req.getProductId().equals(p.getId())) continue;
            String stockStatus = resolveStockStatus(p);
            if (statusFilter != null && !statusFilter.equalsIgnoreCase(stockStatus)) continue;
            String catName = p.getCategory() != null ? p.getCategory().getName() : "—";
            if (!matchesSearch(search, p.getProductCode(), p.getProductName(), p.getHsnCode(), catName)) continue;

            BigDecimal stock = bd(p.getCurrentStock());
            BigDecimal pPrice = bd(p.getPurchasePrice());
            BigDecimal sPrice = bd(p.getSellingPrice());
            BigDecimal costVal = stock.max(BigDecimal.ZERO).multiply(pPrice).setScale(2, RoundingMode.HALF_UP);
            BigDecimal retailVal = stock.max(BigDecimal.ZERO).multiply(sPrice).setScale(2, RoundingMode.HALF_UP);
            if (!"IN_STOCK".equals(stockStatus)) lowOrOutCount++;

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("productCode", p.getProductCode());
            row.put("productName", p.getProductName());
            row.put("categoryName", catName);
            row.put("hsnCode", blankDash(p.getHsnCode()));
            row.put("unitShortCode", p.getUnit() != null ? p.getUnit().getShortCode() : "PCS");
            row.put("currentStock", stock.setScale(2, RoundingMode.HALF_UP));
            row.put("reorderLevel", bd(p.getReorderLevel()).max(bd(p.getMinimumStock())).setScale(2, RoundingMode.HALF_UP));
            row.put("purchasePrice", scale2(pPrice));
            row.put("sellingPrice", scale2(sPrice));
            row.put("stockCostValue", costVal);
            row.put("stockRetailValue", retailVal);
            row.put("stockStatus", stockStatus);
            rows.add(row);

            sumUnits = sumUnits.add(stock);
            sumCostVal = sumCostVal.add(costVal);
            sumRetailVal = sumRetailVal.add(retailVal);
        }

        List<ReportColumn> cols = List.of(
                col("productCode", "SKU Code", "left", "text"),
                col("productName", "Product Name", "left", "text"),
                col("categoryName", "Category", "left", "text"),
                col("hsnCode", "HSN", "left", "text"),
                col("unitShortCode", "Unit", "center", "text"),
                col("currentStock", "Current Stock", "right", "number"),
                col("reorderLevel", "Min / Reorder", "right", "number"),
                col("purchasePrice", "Buy Rate (₹)", "right", "currency"),
                col("sellingPrice", "Sell Rate (₹)", "right", "currency"),
                col("stockCostValue", "Cost Value (₹)", "right", "currency"),
                col("stockRetailValue", "Retail Value (₹)", "right", "currency"),
                col("stockStatus", "Status", "center", "badge")
        );

        Map<String, Object> totals = new LinkedHashMap<>();
        totals.put("productCode", "TOTAL (" + rows.size() + " SKUs)");
        totals.put("currentStock", sumUnits.setScale(2, RoundingMode.HALF_UP));
        totals.put("stockCostValue", scale2(sumCostVal));
        totals.put("stockRetailValue", scale2(sumRetailVal));

        List<ReportKpi> kpis = List.of(
                kpi("Total SKUs", String.valueOf(rows.size()), "blue"),
                kpi("Stock Cost Value", formatInr(sumCostVal), "emerald"),
                kpi("Potential Retail Value", formatInr(sumRetailVal), "indigo"),
                kpi("Low / Out of Stock", String.valueOf(lowOrOutCount), lowOrOutCount > 0 ? "rose" : "emerald")
        );

        return baseResponse(company, ReportType.STOCK_SUMMARY, "Stock Valuation & Inventory Report",
                "Current inventory quantities, reorder thresholds, cost & retail valuation", filterSummary, kpis, cols, rows, totals);
    }

    private ReportPreviewResponse buildGstSummary(Company company, ReportFilterRequest req, String filterSummary) {
        String txFilter = normUpper(req.getTransactionType());
        String search = norm(req.getSearch());
        List<Map<String, Object>> rows = new ArrayList<>();

        BigDecimal outTaxTotal = BigDecimal.ZERO;
        BigDecimal inTaxTotal = BigDecimal.ZERO;
        BigDecimal sumTaxable = BigDecimal.ZERO;
        BigDecimal sumCgst = BigDecimal.ZERO;
        BigDecimal sumSgst = BigDecimal.ZERO;
        BigDecimal sumIgst = BigDecimal.ZERO;
        BigDecimal sumGrand = BigDecimal.ZERO;

        if (!"INPUT_PURCHASES".equals(txFilter)) {
            List<Object[]> sales = em.createQuery("""
                    SELECT s.invoiceNumber, s.invoiceDate, p.id, p.partyName, p.gstin,
                           s.taxableAmount, s.cgstAmount, s.sgstAmount, s.igstAmount, s.grandTotal
                    FROM Sale s LEFT JOIN s.customer p
                    WHERE s.company.id = :cid AND s.status <> 'CANCELLED' AND s.isTemporary = false
                      AND UPPER(s.transactionType) = 'GST'
                    ORDER BY s.invoiceDate DESC
                    """, Object[].class)
                    .setParameter("cid", company.getId())
                    .getResultList();

            for (Object[] r : sales) {
                LocalDate dt = (LocalDate) r[1];
                UUID pid = (UUID) r[2];
                String docNo = str(r[0]);
                String party = r[3] != null ? str(r[3]) : "Customer";
                String gstin = str(r[4]);
                if (!inDateRange(dt, req.getStartDate(), req.getEndDate())) continue;
                if (req.getPartyId() != null && !req.getPartyId().equals(pid)) continue;
                if (!matchesSearch(search, docNo, party, gstin, "OUTPUT")) continue;

                BigDecimal taxable = bd(r[5]);
                BigDecimal cgst = bd(r[6]);
                BigDecimal sgst = bd(r[7]);
                BigDecimal igst = bd(r[8]);
                BigDecimal tax = cgst.add(sgst).add(igst);
                BigDecimal grand = bd(r[9]);

                rows.add(gstRow("OUTPUT SALES", docNo, formatDate(dt), party, blankDash(gstin),
                        taxable, cgst, sgst, igst, tax, grand));
                outTaxTotal = outTaxTotal.add(tax);
                sumTaxable = sumTaxable.add(taxable);
                sumCgst = sumCgst.add(cgst);
                sumSgst = sumSgst.add(sgst);
                sumIgst = sumIgst.add(igst);
                sumGrand = sumGrand.add(grand);
            }
        }

        if (!"OUTPUT_SALES".equals(txFilter)) {
            List<Object[]> purchases = em.createQuery("""
                    SELECT p.purchaseNumber, p.purchaseDate, s.id, s.partyName, s.gstin,
                           p.taxableAmount, p.cgstAmount, p.sgstAmount, p.igstAmount, p.grandTotal
                    FROM Purchase p LEFT JOIN p.supplier s
                    WHERE p.company.id = :cid AND p.status <> 'CANCELLED'
                      AND UPPER(p.transactionType) = 'GST'
                    ORDER BY p.purchaseDate DESC
                    """, Object[].class)
                    .setParameter("cid", company.getId())
                    .getResultList();

            for (Object[] r : purchases) {
                LocalDate dt = (LocalDate) r[1];
                UUID pid = (UUID) r[2];
                String docNo = str(r[0]);
                String party = r[3] != null ? str(r[3]) : "Supplier";
                String gstin = str(r[4]);
                if (!inDateRange(dt, req.getStartDate(), req.getEndDate())) continue;
                if (req.getPartyId() != null && !req.getPartyId().equals(pid)) continue;
                if (!matchesSearch(search, docNo, party, gstin, "INPUT")) continue;

                BigDecimal taxable = bd(r[5]);
                BigDecimal cgst = bd(r[6]);
                BigDecimal sgst = bd(r[7]);
                BigDecimal igst = bd(r[8]);
                BigDecimal tax = cgst.add(sgst).add(igst);
                BigDecimal grand = bd(r[9]);

                rows.add(gstRow("INPUT PURCHASE", docNo, formatDate(dt), party, blankDash(gstin),
                        taxable, cgst, sgst, igst, tax, grand));
                inTaxTotal = inTaxTotal.add(tax);
                sumTaxable = sumTaxable.add(taxable);
                sumCgst = sumCgst.add(cgst);
                sumSgst = sumSgst.add(sgst);
                sumIgst = sumIgst.add(igst);
                sumGrand = sumGrand.add(grand);
            }
        }

        List<ReportColumn> cols = List.of(
                col("channel", "GST Channel", "center", "badge"),
                col("documentNumber", "Document #", "left", "text"),
                col("documentDate", "Date", "left", "date"),
                col("partyName", "Party Name", "left", "text"),
                col("partyGstin", "Party GSTIN", "left", "text"),
                col("taxableAmount", "Taxable (₹)", "right", "currency"),
                col("cgstAmount", "CGST (₹)", "right", "currency"),
                col("sgstAmount", "SGST (₹)", "right", "currency"),
                col("igstAmount", "IGST (₹)", "right", "currency"),
                col("totalGst", "Total GST (₹)", "right", "currency"),
                col("grandTotal", "Invoice Total (₹)", "right", "currency")
        );

        Map<String, Object> totals = new LinkedHashMap<>();
        totals.put("channel", "TOTAL (" + rows.size() + " docs)");
        totals.put("taxableAmount", scale2(sumTaxable));
        totals.put("cgstAmount", scale2(sumCgst));
        totals.put("sgstAmount", scale2(sumSgst));
        totals.put("igstAmount", scale2(sumIgst));
        totals.put("totalGst", scale2(outTaxTotal.add(inTaxTotal)));
        totals.put("grandTotal", scale2(sumGrand));

        BigDecimal netGst = outTaxTotal.subtract(inTaxTotal);
        List<ReportKpi> kpis = List.of(
                kpi("GST Documents", String.valueOf(rows.size()), "blue"),
                kpi("Output Tax (Sales)", formatInr(outTaxTotal), "emerald"),
                kpi("Input Credit (ITC)", formatInr(inTaxTotal), "indigo"),
                kpi(netGst.compareTo(BigDecimal.ZERO) >= 0 ? "Net GST Payable" : "Excess ITC Credit",
                        formatInr(netGst.abs()), netGst.compareTo(BigDecimal.ZERO) >= 0 ? "amber" : "emerald")
        );

        return baseResponse(company, ReportType.GST_SUMMARY, "GST Output vs Input Tax Report",
                "GSTR-style invoice & purchase GST tax register with net liability calculation", filterSummary, kpis, cols, rows, totals);
    }

    private ReportPreviewResponse buildFinanceTransactions(Company company, ReportFilterRequest req, String filterSummary) {
        List<Object[]> txRows = em.createQuery("""
                SELECT ft.voucherNumber, ft.transactionDate, ft.transactionType, ft.paymentMode,
                       ft.amount, ft.referenceInvoiceNumber, ft.status,
                       p.id, p.partyName, ec.categoryName, fa.accountName, ta.accountName
                FROM FinancialTransaction ft
                LEFT JOIN ft.party p
                LEFT JOIN ft.expenseCategory ec
                LEFT JOIN ft.fromAccount fa
                LEFT JOIN ft.toAccount ta
                WHERE ft.company.id = :cid
                ORDER BY ft.transactionDate DESC, ft.createdAt DESC
                """, Object[].class)
                .setParameter("cid", company.getId())
                .getResultList();

        String txFilter = normUpper(req.getTransactionType());
        String statusFilter = normUpper(req.getStatus());
        String search = norm(req.getSearch());
        List<Map<String, Object>> rows = new ArrayList<>();

        BigDecimal receipts = BigDecimal.ZERO;
        BigDecimal payments = BigDecimal.ZERO;
        BigDecimal expenses = BigDecimal.ZERO;
        BigDecimal totalAmt = BigDecimal.ZERO;

        for (Object[] r : txRows) {
            String voucher = str(r[0]);
            LocalDate dt = (LocalDate) r[1];
            String txType = str(r[2]);
            String payMode = str(r[3]);
            BigDecimal amount = bd(r[4]);
            String refInv = str(r[5]);
            String status = str(r[6]);
            UUID pid = (UUID) r[7];
            String partyName = str(r[8]);
            String expCat = str(r[9]);
            String fromAcc = str(r[10]);
            String toAcc = str(r[11]);

            String particulars = !partyName.isBlank() ? partyName : (!expCat.isBlank() ? expCat : "Internal Transfer");

            if (!inDateRange(dt, req.getStartDate(), req.getEndDate())) continue;
            if (req.getPartyId() != null && !req.getPartyId().equals(pid)) continue;
            if (txFilter != null && !txFilter.equalsIgnoreCase(txType)) continue;
            if (statusFilter != null && !statusFilter.equalsIgnoreCase(status)) continue;
            if (!matchesSearch(search, voucher, particulars, refInv, fromAcc, toAcc, payMode)) continue;

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("voucherNumber", voucher);
            row.put("transactionDate", formatDate(dt));
            row.put("transactionType", txType);
            row.put("paymentMode", payMode);
            row.put("partyOrCategory", particulars);
            row.put("fromAccount", blankDash(fromAcc));
            row.put("toAccount", blankDash(toAcc));
            row.put("referenceInvoiceNumber", blankDash(refInv));
            row.put("amount", scale2(amount));
            row.put("status", status);
            rows.add(row);

            if (!"CANCELLED".equalsIgnoreCase(status)) {
                totalAmt = totalAmt.add(amount);
                if ("RECEIPT".equalsIgnoreCase(txType)) receipts = receipts.add(amount);
                else if ("PAYMENT".equalsIgnoreCase(txType)) payments = payments.add(amount);
                else if ("EXPENSE".equalsIgnoreCase(txType)) expenses = expenses.add(amount);
            }
        }

        List<ReportColumn> cols = List.of(
                col("voucherNumber", "Voucher #", "left", "text"),
                col("transactionDate", "Date", "left", "date"),
                col("transactionType", "Type", "center", "badge"),
                col("paymentMode", "Mode", "center", "text"),
                col("partyOrCategory", "Party / Category", "left", "text"),
                col("fromAccount", "From Account", "left", "text"),
                col("toAccount", "To Account", "left", "text"),
                col("referenceInvoiceNumber", "Linked Invoice", "left", "text"),
                col("amount", "Amount (₹)", "right", "currency"),
                col("status", "Status", "center", "badge")
        );

        Map<String, Object> totals = new LinkedHashMap<>();
        totals.put("voucherNumber", "TOTAL (" + rows.size() + " vouchers)");
        totals.put("amount", scale2(totalAmt));

        List<ReportKpi> kpis = List.of(
                kpi("Vouchers Listed", String.valueOf(rows.size()), "blue"),
                kpi("Receipts Inflow", formatInr(receipts), "emerald"),
                kpi("Vendor Payments", formatInr(payments), "indigo"),
                kpi("Direct Expenses", formatInr(expenses), "rose")
        );

        return baseResponse(company, ReportType.FINANCE_TRANSACTIONS, "Finance Vouchers & Cash/Bank Report",
                "Complete audit register of Receipts, Supplier Payments, Expenses, and Contra transfers", filterSummary, kpis, cols, rows, totals);
    }

    private ReportPreviewResponse buildChinaImports(Company company, ReportFilterRequest req, String filterSummary) {
        List<Object[]> impRows = em.createQuery("""
                SELECT i.importNumber, i.orderDate, s.id, s.partyName, i.totalRmb, i.exchangeRate,
                       i.totalPurchaseValue, i.agentCharges, i.transportationExpense,
                       i.landedCost, i.customsStatus, i.status, i.shipmentMode
                FROM ImportShipment i
                LEFT JOIN i.supplier s
                WHERE i.company.id = :cid
                ORDER BY i.orderDate DESC NULLS LAST, i.createdAt DESC
                """, Object[].class)
                .setParameter("cid", company.getId())
                .getResultList();

        String statusFilter = normUpper(req.getStatus());
        String search = norm(req.getSearch());
        List<Map<String, Object>> rows = new ArrayList<>();

        BigDecimal sumRmb = BigDecimal.ZERO;
        BigDecimal sumBaseInr = BigDecimal.ZERO;
        BigDecimal sumAgent = BigDecimal.ZERO;
        BigDecimal sumTransport = BigDecimal.ZERO;
        BigDecimal sumLanded = BigDecimal.ZERO;

        for (Object[] r : impRows) {
            String impNo = str(r[0]);
            LocalDate dt = (LocalDate) r[1];
            UUID sid = (UUID) r[2];
            String supName = r[3] != null ? str(r[3]) : "Import Supplier";
            BigDecimal rmb = bd(r[4]);
            BigDecimal exRate = bd(r[5]);
            BigDecimal purVal = bd(r[6]);
            BigDecimal agent = bd(r[7]);
            BigDecimal transport = bd(r[8]);
            BigDecimal landed = bd(r[9]);
            String customs = str(r[10]);
            String status = str(r[11]);
            String mode = r[12] != null ? str(r[12]) : "LCL";

            if (!inDateRange(dt, req.getStartDate(), req.getEndDate())) continue;
            if (req.getPartyId() != null && !req.getPartyId().equals(sid)) continue;
            if (statusFilter != null && !statusFilter.equalsIgnoreCase(status) && !statusFilter.equalsIgnoreCase(customs)) continue;
            if (!matchesSearch(search, impNo, supName, customs, status, mode)) continue;

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("importNumber", impNo);
            row.put("shipmentMode", mode);
            row.put("orderDate", formatDate(dt));
            row.put("supplierName", supName);
            row.put("totalRmb", scale2(rmb));
            row.put("exchangeRate", exRate.setScale(2, RoundingMode.HALF_UP));
            row.put("totalPurchaseValue", scale2(purVal));
            row.put("agentCharges", scale2(agent));
            row.put("transportationExpense", scale2(transport));
            row.put("landedCost", scale2(landed));
            row.put("customsStatus", blankDash(customs));
            row.put("status", blankDash(status));
            rows.add(row);

            sumRmb = sumRmb.add(rmb);
            sumBaseInr = sumBaseInr.add(purVal);
            sumAgent = sumAgent.add(agent);
            sumTransport = sumTransport.add(transport);
            sumLanded = sumLanded.add(landed);
        }

        List<ReportColumn> cols = List.of(
                col("importNumber", "Import #", "left", "text"),
                col("shipmentMode", "Mode", "center", "badge"),
                col("orderDate", "Order Date", "left", "date"),
                col("supplierName", "Supplier", "left", "text"),
                col("totalRmb", "Total (RMB ¥)", "right", "number"),
                col("exchangeRate", "FX Rate", "right", "number"),
                col("totalPurchaseValue", "Base Value (₹)", "right", "currency"),
                col("agentCharges", "Agent Fee (₹)", "right", "currency"),
                col("transportationExpense", "Freight (₹)", "right", "currency"),
                col("landedCost", "Landed Cost (₹)", "right", "currency"),
                col("customsStatus", "Customs", "center", "badge"),
                col("status", "Status", "center", "badge")
        );

        Map<String, Object> totals = new LinkedHashMap<>();
        totals.put("importNumber", "TOTAL (" + rows.size() + " shipments)");
        totals.put("totalRmb", scale2(sumRmb));
        totals.put("totalPurchaseValue", scale2(sumBaseInr));
        totals.put("agentCharges", scale2(sumAgent));
        totals.put("transportationExpense", scale2(sumTransport));
        totals.put("landedCost", scale2(sumLanded));

        List<ReportKpi> kpis = List.of(
                kpi("Import Shipments", String.valueOf(rows.size()), "blue"),
                kpi("Total RMB Value", "¥" + scale2(sumRmb).toPlainString(), "amber"),
                kpi("Freight & Agent Fees", formatInr(sumAgent.add(sumTransport)), "indigo"),
                kpi("Total Landed Cost", formatInr(sumLanded), "emerald")
        );

        return baseResponse(company, ReportType.CHINA_IMPORTS, "Import Shipments (LCL & FCL) Landed Cost Report",
                "Shipment tracking, LCL/FCL mode, RMB conversion, freight/agent expenses, and landed cost summary", filterSummary, kpis, cols, rows, totals);
    }

    private List<ReportCatalogItem> buildCatalog() {
        return List.of(
                ReportCatalogItem.builder().type(ReportType.SALES_REGISTER).title("Sales Register")
                        .category("Sales").icon("💰").description("GST, Non-GST & Proforma invoices with tax & dues").build(),
                ReportCatalogItem.builder().type(ReportType.PURCHASE_REGISTER).title("Purchase Register")
                        .category("Purchases").icon("🧾").description("Vendor bills, ITC GST breakdown & payables").build(),
                ReportCatalogItem.builder().type(ReportType.PARTY_SUMMARY).title("Party Outstanding")
                        .category("Parties").icon("🤝").description("Customer receivables & Supplier payables by party").build(),
                ReportCatalogItem.builder().type(ReportType.PRODUCT_PERFORMANCE).title("Product Sales & Stock")
                        .category("Products").icon("📦").description("Top selling SKUs, qty sold, revenue & stock value").build(),
                ReportCatalogItem.builder().type(ReportType.STOCK_SUMMARY).title("Stock Valuation")
                        .category("Inventory").icon("🏭").description("Live warehouse stock levels, reorder alerts & value").build(),
                ReportCatalogItem.builder().type(ReportType.GST_SUMMARY).title("GST Tax Summary")
                        .category("Taxation").icon("🏛️").description("Output GST vs Input ITC credit register").build(),
                ReportCatalogItem.builder().type(ReportType.FINANCE_TRANSACTIONS).title("Finance Vouchers")
                        .category("Finance").icon("🏦").description("Receipts, Payments, Expenses & Contra entries").build(),
                ReportCatalogItem.builder().type(ReportType.CHINA_IMPORTS).title("Import Shipments")
                        .category("Imports").icon("🚢").description("LCL & FCL shipments, RMB costs, freight & landed INR valuation").build()
        );
    }

    private Map<String, Object> gstRow(String channel, String docNo, String date, String party, String gstin,
                                       BigDecimal taxable, BigDecimal cgst, BigDecimal sgst, BigDecimal igst,
                                       BigDecimal totalGst, BigDecimal grandTotal) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("channel", channel);
        row.put("documentNumber", docNo);
        row.put("documentDate", date);
        row.put("partyName", party);
        row.put("partyGstin", gstin);
        row.put("taxableAmount", scale2(taxable));
        row.put("cgstAmount", scale2(cgst));
        row.put("sgstAmount", scale2(sgst));
        row.put("igstAmount", scale2(igst));
        row.put("totalGst", scale2(totalGst));
        row.put("grandTotal", scale2(grandTotal));
        return row;
    }

    private ReportPreviewResponse baseResponse(Company company, ReportType type, String title, String subtitle,
                                               String filterSummary, List<ReportKpi> kpis, List<ReportColumn> cols,
                                               List<Map<String, Object>> rows, Map<String, Object> totals) {
        return ReportPreviewResponse.builder()
                .reportType(type)
                .reportTitle(title)
                .reportSubtitle(subtitle)
                .companyId(company.getId())
                .companyName(company.getCompanyName())
                .companyCode(company.getCompanyCode())
                .gstin(company.getGstin())
                .filterSummary(filterSummary)
                .generatedAt(LocalDate.now())
                .totalRecords(rows.size())
                .kpis(kpis)
                .columns(cols)
                .rows(rows)
                .totalsRow(totals)
                .build();
    }

    private String resolveStockStatus(Product p) {
        BigDecimal stock = bd(p.getCurrentStock());
        BigDecimal threshold = bd(p.getMinimumStock()).max(bd(p.getReorderLevel()));
        if (stock.compareTo(BigDecimal.ZERO) <= 0) return "OUT_OF_STOCK";
        if (threshold.compareTo(BigDecimal.ZERO) > 0 && stock.compareTo(threshold) <= 0) return "LOW_STOCK";
        return "IN_STOCK";
    }

    private String buildFilterSummary(ReportFilterRequest req) {
        List<String> parts = new ArrayList<>();
        if (req.getStartDate() != null || req.getEndDate() != null) {
            parts.add("Period: " + (req.getStartDate() != null ? formatDate(req.getStartDate()) : "Start")
                    + " to " + (req.getEndDate() != null ? formatDate(req.getEndDate()) : "Today"));
        } else {
            parts.add("Period: All Time");
        }
        if (normUpper(req.getTransactionType()) != null) parts.add("Type: " + req.getTransactionType());
        if (normUpper(req.getPartyType()) != null) parts.add("Party Role: " + req.getPartyType());
        if (normUpper(req.getStatus()) != null) parts.add("Status: " + req.getStatus());
        if (Boolean.TRUE.equals(req.getOnlyWithDue())) parts.add("Only With Due");
        if (norm(req.getSearch()) != null) parts.add("Search: \"" + req.getSearch().trim() + "\"");
        return String.join("  |  ", parts);
    }

    private static ReportColumn col(String key, String label, String align, String type) {
        return ReportColumn.builder().key(key).label(label).align(align).type(type).build();
    }

    private static ReportKpi kpi(String label, String value, String tone) {
        return ReportKpi.builder().label(label).value(value).tone(tone).build();
    }

    private static boolean inDateRange(LocalDate date, LocalDate start, LocalDate end) {
        if (start == null && end == null) return true;
        if (date == null) return false;
        if (start != null && date.isBefore(start)) return false;
        return end == null || !date.isAfter(end);
    }

    private static boolean matchesSearch(String search, String... candidates) {
        if (search == null) return true;
        for (String c : candidates) {
            if (c != null && c.toLowerCase(Locale.ENGLISH).contains(search)) return true;
        }
        return false;
    }

    private static String norm(String val) {
        return (val == null || val.trim().isEmpty()) ? null : val.trim().toLowerCase(Locale.ENGLISH);
    }

    private static String normUpper(String val) {
        if (val == null || val.trim().isEmpty() || "ALL".equalsIgnoreCase(val.trim())) return null;
        return val.trim().toUpperCase(Locale.ENGLISH);
    }

    private static String str(Object o) {
        return o == null ? "" : o.toString().trim();
    }

    private static String blankDash(String val) {
        return (val == null || val.isBlank()) ? "—" : val.trim();
    }

    private static BigDecimal bd(Object val) {
        if (val == null) return BigDecimal.ZERO;
        if (val instanceof BigDecimal b) return b;
        return new BigDecimal(val.toString());
    }

    private static BigDecimal scale2(BigDecimal val) {
        return (val == null ? BigDecimal.ZERO : val).setScale(2, RoundingMode.HALF_UP);
    }

    private static String formatDate(LocalDate d) {
        return d == null ? "—" : d.format(DATE_FMT);
    }

    private static String formatInr(BigDecimal val) {
        BigDecimal v = scale2(val);
        return "₹" + String.format(Locale.ENGLISH, "%,.2f", v);
    }
}

