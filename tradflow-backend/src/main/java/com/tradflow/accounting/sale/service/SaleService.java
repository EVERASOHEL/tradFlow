package com.tradflow.accounting.sale.service;

import com.tradflow.accounting.common.exception.DuplicateResourceException;
import com.tradflow.accounting.common.exception.ResourceNotFoundException;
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
import com.tradflow.accounting.sale.dto.SaleDtos.*;
import com.tradflow.accounting.sale.entity.Sale;
import com.tradflow.accounting.sale.entity.SaleItem;
import com.tradflow.accounting.sale.repository.SaleItemRepository;
import com.tradflow.accounting.sale.repository.SaleRepository;
import com.tradflow.accounting.stock.service.StockService;
import com.tradflow.accounting.user.entity.User;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class SaleService {

    private final SaleRepository saleRepository;
    private final SaleItemRepository saleItemRepository;
    private final CompanyRepository companyRepository;
    private final PartyRepository partyRepository;
    private final ProductRepository productRepository;
    private final StockService stockService;
    private final FinancialTransactionRepository financialTransactionRepository;
    private final BankAccountRepository bankAccountRepository;

    @Transactional(readOnly = true)
    public Page<SaleResponse> getPage(
            UUID companyId,
            UUID customerId,
            String transactionType,
            String status,
            String search,
            Boolean isTemporary,
            Pageable pageable
    ) {
        Specification<Sale> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (companyId != null) {
                predicates.add(cb.equal(root.get("company").get("id"), companyId));
            }

            if (customerId != null) {
                predicates.add(cb.equal(root.get("customer").get("id"), customerId));
            }

            if (transactionType != null && !transactionType.trim().isEmpty()) {
                predicates.add(cb.equal(cb.upper(root.get("transactionType")), transactionType.trim().toUpperCase()));
            }

            if (status != null && !status.trim().isEmpty()) {
                predicates.add(cb.equal(cb.upper(root.get("status")), status.trim().toUpperCase()));
            }

            if (isTemporary != null) {
                predicates.add(cb.equal(root.get("isTemporary"), isTemporary));
            }

            if (search != null && !search.trim().isEmpty()) {
                String pattern = "%" + search.trim().toLowerCase() + "%";
                Predicate numMatch = cb.like(cb.lower(root.get("invoiceNumber")), pattern);
                Predicate custMatch = cb.like(cb.lower(root.get("customer").get("partyName")), pattern);
                predicates.add(cb.or(numMatch, custMatch));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Pageable effectivePageable = pageable.getSort().isSorted()
                ? pageable
                : PageRequest.of(
                        pageable.getPageNumber(),
                        pageable.getPageSize(),
                        Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("invoiceDate"))
                );

        return saleRepository.findAll(spec, effectivePageable).map(this::toResponse);
    }

    @Transactional(readOnly = true)
    public SaleResponse getById(UUID id) {
        Sale sale = saleRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sale invoice not found: " + id));
        return toResponse(sale);
    }

    @Transactional
    public SaleResponse create(SaleRequest request, User currentUser) {
        Company company = companyRepository.findById(request.getCompanyId())
                .orElseThrow(() -> new ResourceNotFoundException("Company not found: " + request.getCompanyId()));

        String normalizedInvoiceNo = request.getInvoiceNumber().trim();
        if (saleRepository.existsByCompanyIdAndInvoiceNumberIgnoreCase(company.getId(), normalizedInvoiceNo)) {
            throw new DuplicateResourceException("Invoice number already exists: " + normalizedInvoiceNo);
        }

        Party customer = resolveCustomer(request.getCustomerId());
        String txType = normalizeTransactionType(request.getTransactionType());
        boolean isGst = "GST".equals(txType);
        boolean isTemp = Boolean.TRUE.equals(request.getIsTemporary());

        ComputedSale computed = computeSale(company, customer, request, isGst);

        Sale sale = Sale.builder()
                .company(company)
                .invoiceNumber(normalizedInvoiceNo)
                .invoiceDate(request.getInvoiceDate())
                .customer(customer)
                .transactionType(txType)
                .paymentMode(computed.paymentMode())
                .subtotal(computed.subtotal())
                .discountAmount(computed.totalDiscount())
                .taxableAmount(computed.taxableAmount())
                .cgstAmount(computed.totalCgst())
                .sgstAmount(computed.totalSgst())
                .igstAmount(computed.totalIgst())
                .otherCharges(computed.otherCharges())
                .roundOff(computed.roundOff())
                .grandTotal(computed.grandTotal())
                .paidAmount(computed.paidAmount())
                .outstandingAmount(computed.outstandingAmount())
                .status("CONFIRMED")
                .isTemporary(isTemp)
                .remarks(request.getRemarks())
                .createdBy(currentUser)
                .build();

        for (SaleItem item : computed.items()) {
            item.setSale(sale);
        }
        sale.setItems(computed.items());

        Sale savedSale = saleRepository.save(sale);

        // Deduct stock ONLY IF not a temporary / proforma invoice (applies to both GST & Non-GST real invoices)
        if (!isTemp) {
            adjustStockForSale(
                    company,
                    savedSale,
                    "OUT",
                    (isGst ? "GST" : "Non-GST") + " Sale Invoice #" + savedSale.getInvoiceNumber(),
                    currentUser
            );
            log.info("{} Sale Invoice #{} created successfully. Deducted stock for {} items.",
                    txType, savedSale.getInvoiceNumber(), savedSale.getItems().size());

            if (computed.paidAmount().compareTo(BigDecimal.ZERO) > 0) {
                recordInitialSaleReceipt(savedSale, computed.paidAmount(), currentUser);
            }
        } else {
            log.info("{} Sale Invoice #{} created as TEMPORARY/PROFORMA. Stock deduction SKIPPED.",
                    txType, savedSale.getInvoiceNumber());
        }

        return toResponse(savedSale);
    }

    @Transactional
    public SaleResponse update(UUID id, SaleRequest request, User currentUser) {
        Sale sale = saleRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sale invoice not found: " + id));

        if ("CANCELLED".equalsIgnoreCase(sale.getStatus())) {
            throw new IllegalStateException("Cannot edit a cancelled sales invoice");
        }

        Company company = sale.getCompany();

        String normalizedInvoiceNo = request.getInvoiceNumber().trim();
        if (!sale.getInvoiceNumber().equalsIgnoreCase(normalizedInvoiceNo)) {
            if (saleRepository.existsByCompanyIdAndInvoiceNumberIgnoreCase(company.getId(), normalizedInvoiceNo)) {
                throw new DuplicateResourceException("Invoice number already exists: " + normalizedInvoiceNo);
            }
            sale.setInvoiceNumber(normalizedInvoiceNo);
        }

        Party customer = resolveCustomer(request.getCustomerId());
        String txType = normalizeTransactionType(request.getTransactionType());
        boolean isGst = "GST".equals(txType);

        boolean wasTemp = Boolean.TRUE.equals(sale.getIsTemporary());
        boolean willBeTemp = Boolean.TRUE.equals(request.getIsTemporary());
        String previousTxLabel = "GST".equalsIgnoreCase(sale.getTransactionType()) ? "GST" : "Non-GST";

        // --- STEP 1: AUTO ADJUST STOCK - RESTORE PREVIOUS SALE ITEMS' STOCK (ONLY IF WAS REAL SALE) ---
        if (!wasTemp) {
            adjustStockForSale(
                    company,
                    sale,
                    "IN",
                    "Stock reversal prior to amendment of " + previousTxLabel + " Sale Invoice #" + sale.getInvoiceNumber(),
                    currentUser
            );
        }

        // --- STEP 2: REBUILD SALE ITEMS & TOTALS ---
        ComputedSale computed = computeSale(company, customer, request, isGst);

        sale.setInvoiceDate(request.getInvoiceDate());
        sale.setCustomer(customer);
        sale.setTransactionType(txType);
        sale.setPaymentMode(computed.paymentMode());
        sale.setSubtotal(computed.subtotal());
        sale.setDiscountAmount(computed.totalDiscount());
        sale.setTaxableAmount(computed.taxableAmount());
        sale.setCgstAmount(computed.totalCgst());
        sale.setSgstAmount(computed.totalSgst());
        sale.setIgstAmount(computed.totalIgst());
        sale.setOtherCharges(computed.otherCharges());
        sale.setRoundOff(computed.roundOff());
        sale.setGrandTotal(computed.grandTotal());
        sale.setPaidAmount(computed.paidAmount());
        sale.setOutstandingAmount(computed.outstandingAmount());
        sale.setIsTemporary(willBeTemp);
        sale.setRemarks(request.getRemarks());

        sale.getItems().clear();
        for (SaleItem item : computed.items()) {
            item.setSale(sale);
            sale.getItems().add(item);
        }

        Sale savedSale = saleRepository.save(sale);

        // --- STEP 3: AUTO ADJUST STOCK & RECEIPT SYNC ---
        if (!willBeTemp) {
            adjustStockForSale(
                    company,
                    savedSale,
                    "OUT",
                    (isGst ? "GST" : "Non-GST") + " Sale Invoice #" + savedSale.getInvoiceNumber() + " (amended)",
                    currentUser
            );
            log.info("{} Sale Invoice #{} updated successfully. Auto-adjusted stock for {} items.",
                    txType, savedSale.getInvoiceNumber(), savedSale.getItems().size());

            if (wasTemp && computed.paidAmount().compareTo(BigDecimal.ZERO) > 0) {
                List<FinancialTransaction> existingReceipts = financialTransactionRepository
                        .findByCompanyIdAndReferenceInvoiceIdAndStatus(company.getId(), savedSale.getId(), "COMPLETED");
                if (existingReceipts.isEmpty()) {
                    recordInitialSaleReceipt(savedSale, computed.paidAmount(), currentUser);
                }
            }
        } else {
            log.info("{} Sale Invoice #{} updated as TEMPORARY/PROFORMA. Stock deduction SKIPPED.",
                    txType, savedSale.getInvoiceNumber());
            if (!wasTemp) {
                reverseLinkedSaleReceipts(savedSale);
            }
        }

        return toResponse(savedSale);
    }

    @Transactional
    public SaleResponse cancel(UUID id, User currentUser) {
        Sale sale = saleRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sale invoice not found: " + id));

        if ("CANCELLED".equalsIgnoreCase(sale.getStatus())) {
            throw new IllegalStateException("Sale invoice is already cancelled");
        }

        sale.setStatus("CANCELLED");
        Sale saved = saleRepository.save(sale);

        // Restore stock for cancelled sales (ONLY IF WAS REAL SALE)
        if (!Boolean.TRUE.equals(saved.getIsTemporary())) {
            adjustStockForSale(
                    saved.getCompany(),
                    saved,
                    "IN",
                    "Reversal for Cancelled Sale #" + saved.getInvoiceNumber(),
                    currentUser
            );
            log.info("Sale Invoice #{} cancelled. Restored stock for {} items.",
                    saved.getInvoiceNumber(), saved.getItems() != null ? saved.getItems().size() : 0);

            // Reverse any linked completed financial receipts
            reverseLinkedSaleReceipts(saved);
        } else {
            log.info("Sale Invoice #{} was TEMPORARY/PROFORMA. Stock reversal SKIPPED.",
                    saved.getInvoiceNumber());
        }

        return toResponse(saved);
    }

    private Party resolveCustomer(UUID customerId) {
        return partyRepository.findById(customerId)
                .orElseGet(() -> {
                    Company comp = companyRepository.findById(customerId).orElse(null);
                    if (comp != null) {
                        return partyRepository.findAll().stream()
                                .filter(p -> "CUSTOMER".equalsIgnoreCase(p.getPartyType()) && comp.getCompanyName().equalsIgnoreCase(p.getPartyName()))
                                .findFirst()
                                .orElseGet(() -> partyRepository.save(Party.builder()
                                        .company(comp)
                                        .partyType("CUSTOMER")
                                        .partyName(comp.getCompanyName())
                                        .gstin(comp.getGstin())
                                        .address(comp.getAddressLine1())
                                        .email(comp.getEmail())
                                        .phone(comp.getPhone())
                                        .country(comp.getCountry() != null ? comp.getCountry() : "India")
                                        .currencyCode(comp.getCurrencyCode() != null ? comp.getCurrencyCode() : "INR")
                                        .active(true)
                                        .build()));
                    }
                    throw new ResourceNotFoundException("Customer party not found: " + customerId);
                });
    }

    private String normalizeTransactionType(String rawType) {
        if (rawType == null || rawType.isBlank()) {
            throw new IllegalArgumentException("Transaction type is required (GST or NON_GST)");
        }
        String normalized = rawType.trim().toUpperCase().replace('-', '_').replace(' ', '_');
        if ("NONGST".equals(normalized)) {
            normalized = "NON_GST";
        }
        if (!"GST".equals(normalized) && !"NON_GST".equals(normalized)) {
            throw new IllegalArgumentException("Unsupported transaction type: " + rawType + ". Allowed values: GST, NON_GST");
        }
        return normalized;
    }

    private ComputedSale computeSale(Company company, Party customer, SaleRequest request, boolean isGst) {
        if (request.getItems() == null || request.getItems().isEmpty()) {
            throw new IllegalArgumentException("At least one product line is required");
        }

        boolean isInterState = isGst && isInterStateSupply(company, customer);

        BigDecimal subtotal = BigDecimal.ZERO;
        BigDecimal totalDiscount = BigDecimal.ZERO;
        BigDecimal taxableAmount = BigDecimal.ZERO;
        BigDecimal totalCgst = BigDecimal.ZERO;
        BigDecimal totalSgst = BigDecimal.ZERO;
        BigDecimal totalIgst = BigDecimal.ZERO;

        List<SaleItem> items = new ArrayList<>();

        for (SaleItemRequest itemReq : request.getItems()) {
            Product product = productRepository.findById(itemReq.getProductId())
                    .orElseThrow(() -> new ResourceNotFoundException("Product not found: " + itemReq.getProductId()));

            if (product.getCompany() != null && !product.getCompany().getId().equals(company.getId())) {
                throw new IllegalArgumentException("Product " + product.getProductName() + " does not belong to the active company");
            }

            BigDecimal qty = itemReq.getQuantity() != null ? itemReq.getQuantity() : BigDecimal.ZERO;
            if (qty.compareTo(BigDecimal.ZERO) <= 0) {
                throw new IllegalArgumentException("Quantity must be greater than zero for product: " + product.getProductName());
            }

            BigDecimal price = itemReq.getUnitPrice() != null ? itemReq.getUnitPrice() : BigDecimal.ZERO;
            if (price.compareTo(BigDecimal.ZERO) < 0) {
                throw new IllegalArgumentException("Unit price cannot be negative for product: " + product.getProductName());
            }

            BigDecimal discPct = itemReq.getDiscountPercent() != null ? itemReq.getDiscountPercent() : BigDecimal.ZERO;
            if (discPct.compareTo(BigDecimal.ZERO) < 0 || discPct.compareTo(BigDecimal.valueOf(100)) > 0) {
                throw new IllegalArgumentException("Discount percent must be between 0 and 100 for product: " + product.getProductName());
            }

            BigDecimal lineGross = qty.multiply(price).setScale(2, RoundingMode.HALF_UP);
            BigDecimal lineDisc = lineGross.multiply(discPct).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
            BigDecimal lineTaxable = lineGross.subtract(lineDisc).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

            BigDecimal taxRate = BigDecimal.ZERO;
            BigDecimal cgst = BigDecimal.ZERO;
            BigDecimal sgst = BigDecimal.ZERO;
            BigDecimal igst = BigDecimal.ZERO;

            if (isGst) {
                taxRate = itemReq.getTaxRate() != null ? itemReq.getTaxRate() :
                        (product.getTaxRate() != null ? product.getTaxRate().getGstRate() : BigDecimal.ZERO);

                if (taxRate.compareTo(BigDecimal.ZERO) < 0) {
                    throw new IllegalArgumentException("Tax rate cannot be negative");
                }

                if (isInterState) {
                    igst = lineTaxable.multiply(taxRate).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
                } else {
                    BigDecimal halfRate = taxRate.divide(BigDecimal.valueOf(2), 2, RoundingMode.HALF_UP);
                    cgst = lineTaxable.multiply(halfRate).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
                    sgst = lineTaxable.multiply(halfRate).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
                }
            }

            BigDecimal lineTotal = lineTaxable.add(cgst).add(sgst).add(igst);

            subtotal = subtotal.add(lineGross);
            totalDiscount = totalDiscount.add(lineDisc);
            taxableAmount = taxableAmount.add(lineTaxable);
            totalCgst = totalCgst.add(cgst);
            totalSgst = totalSgst.add(sgst);
            totalIgst = totalIgst.add(igst);

            items.add(SaleItem.builder()
                    .product(product)
                    .quantity(qty)
                    .unitPrice(price)
                    .discountPercent(discPct)
                    .discountAmount(lineDisc)
                    .taxableAmount(lineTaxable)
                    .taxRate(taxRate)
                    .cgstAmount(cgst)
                    .sgstAmount(sgst)
                    .igstAmount(igst)
                    .totalAmount(lineTotal)
                    .build());
        }

        BigDecimal otherCharges = request.getOtherCharges() != null
                ? request.getOtherCharges().setScale(2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;
        if (otherCharges.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Other charges cannot be negative");
        }

        BigDecimal preRoundTotal = taxableAmount.add(totalCgst).add(totalSgst).add(totalIgst).add(otherCharges);
        BigDecimal roundOff = request.getRoundOff() != null
                ? request.getRoundOff().setScale(2, RoundingMode.HALF_UP)
                : preRoundTotal.setScale(0, RoundingMode.HALF_UP).subtract(preRoundTotal).setScale(2, RoundingMode.HALF_UP);

        BigDecimal grandTotal = preRoundTotal.add(roundOff).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        String paymentMode = request.getPaymentMode() != null && !request.getPaymentMode().isBlank()
                ? request.getPaymentMode().trim().toUpperCase()
                : "CREDIT";

        BigDecimal paidAmount = "CREDIT".equals(paymentMode)
                ? BigDecimal.ZERO
                : (request.getPaidAmount() != null ? request.getPaidAmount().setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO);

        if (paidAmount.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Paid amount cannot be negative");
        }
        if (paidAmount.compareTo(grandTotal) > 0) {
            throw new IllegalArgumentException("Paid amount cannot exceed invoice grand total");
        }

        BigDecimal outstandingAmount = grandTotal.subtract(paidAmount).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);

        return new ComputedSale(
                items,
                paymentMode,
                subtotal,
                totalDiscount,
                taxableAmount,
                totalCgst,
                totalSgst,
                totalIgst,
                otherCharges,
                roundOff,
                grandTotal,
                paidAmount,
                outstandingAmount
        );
    }

    private void adjustStockForSale(Company company, Sale sale, String direction, String note, User currentUser) {
        if (sale.getItems() == null) return;
        for (SaleItem item : sale.getItems()) {
            if (item.getProduct() != null && item.getQuantity() != null && item.getQuantity().compareTo(BigDecimal.ZERO) > 0) {
                stockService.recordMovement(
                        company,
                        item.getProduct(),
                        direction,
                        "SALE",
                        sale.getId(),
                        item.getQuantity(),
                        item.getUnitPrice(),
                        note,
                        currentUser
                );
            }
        }
    }

    private record ComputedSale(
            List<SaleItem> items,
            String paymentMode,
            BigDecimal subtotal,
            BigDecimal totalDiscount,
            BigDecimal taxableAmount,
            BigDecimal totalCgst,
            BigDecimal totalSgst,
            BigDecimal totalIgst,
            BigDecimal otherCharges,
            BigDecimal roundOff,
            BigDecimal grandTotal,
            BigDecimal paidAmount,
            BigDecimal outstandingAmount
    ) {}

    private void recordInitialSaleReceipt(Sale sale, BigDecimal paidAmount, User currentUser) {
        try {
            Company company = sale.getCompany();
            BankAccount targetAccount = null;

            if ("CASH".equalsIgnoreCase(sale.getPaymentMode())) {
                targetAccount = bankAccountRepository.findByCompanyIdAndActiveTrueOrderByAccountNameAsc(company.getId())
                        .stream().filter(a -> "CASH".equalsIgnoreCase(a.getAccountType())).findFirst().orElse(null);
            }

            if (targetAccount == null) {
                targetAccount = bankAccountRepository.findByCompanyIdAndIsDefaultTrue(company.getId())
                        .orElseGet(() -> bankAccountRepository.findByCompanyIdAndActiveTrueOrderByAccountNameAsc(company.getId())
                                .stream().findFirst().orElse(null));
            }

            if (targetAccount != null) {
                targetAccount.setCurrentBalance(targetAccount.getCurrentBalance().add(paidAmount));
                bankAccountRepository.save(targetAccount);

                long rctCount = financialTransactionRepository.countByCompanyIdAndTransactionType(company.getId(), "RECEIPT") + 1;
                String vNum = String.format("RCT-%s-%04d", DateTimeFormatter.ofPattern("yyMM").format(LocalDate.now()), rctCount);

                FinancialTransaction ft = FinancialTransaction.builder()
                        .company(company)
                        .voucherNumber(vNum)
                        .transactionDate(sale.getInvoiceDate())
                        .transactionType("RECEIPT")
                        .paymentMode(sale.getPaymentMode() != null ? sale.getPaymentMode() : "BANK_TRANSFER")
                        .amount(paidAmount)
                        .toAccount(targetAccount)
                        .party(sale.getCustomer())
                        .partyType("CUSTOMER")
                        .referenceInvoiceType("SALE")
                        .referenceInvoiceId(sale.getId())
                        .referenceInvoiceNumber(sale.getInvoiceNumber())
                        .status("COMPLETED")
                        .notes("Initial customer receipt recorded upon creating Sale Invoice #" + sale.getInvoiceNumber())
                        .createdBy(currentUser)
                        .build();

                financialTransactionRepository.save(ft);
                log.info("Recorded financial receipt voucher #{} for Sale Invoice #{}", vNum, sale.getInvoiceNumber());
            }
        } catch (Exception ex) {
            log.error("Failed to auto-record financial receipt for Sale #{}: {}", sale.getInvoiceNumber(), ex.getMessage(), ex);
        }
    }

    private void reverseLinkedSaleReceipts(Sale sale) {
        try {
            List<FinancialTransaction> txns = financialTransactionRepository.findByCompanyIdAndReferenceInvoiceIdAndStatus(
                    sale.getCompany().getId(), sale.getId(), "COMPLETED"
            );
            for (FinancialTransaction txn : txns) {
                if (txn.getToAccount() != null) {
                    BankAccount toAcc = txn.getToAccount();
                    toAcc.setCurrentBalance(toAcc.getCurrentBalance().subtract(txn.getAmount()));
                    bankAccountRepository.save(toAcc);
                }
                txn.setStatus("CANCELLED");
                txn.setNotes((txn.getNotes() != null ? txn.getNotes() + " | " : "") + "Cancelled via Sale #" + sale.getInvoiceNumber() + " cancellation");
                financialTransactionRepository.save(txn);
                log.info("Reversed financial receipt voucher #{} for cancelled Sale #{}", txn.getVoucherNumber(), sale.getInvoiceNumber());
            }
        } catch (Exception ex) {
            log.error("Failed to reverse linked financial receipts for Sale #{}: {}", sale.getInvoiceNumber(), ex.getMessage(), ex);
        }
    }

    private boolean isInterStateSupply(Company company, Party customer) {
        Long sellerState = resolveStateId(company.getStateId(), company.getGstin());
        Long buyerState = resolveStateId(customer.getStateId(), customer.getGstin());
        if (sellerState != null && buyerState != null) {
            return !sellerState.equals(buyerState);
        }
        return false;
    }

    private Long resolveStateId(Long stateId, String gstin) {
        if (stateId != null) {
            return stateId;
        }
        if (gstin != null) {
            String clean = gstin.trim();
            if (clean.length() >= 2 && Character.isDigit(clean.charAt(0)) && Character.isDigit(clean.charAt(1))) {
                try {
                    return Long.parseLong(clean.substring(0, 2));
                } catch (NumberFormatException ignored) {
                }
            }
        }
        return null;
    }

    private SaleResponse toResponse(Sale s) {
        List<SaleItemResponse> itemResponses = s.getItems() != null ? s.getItems().stream().map(i -> {
            Product p = i.getProduct();
            return SaleItemResponse.builder()
                    .id(i.getId())
                    .productId(p != null ? p.getId() : null)
                    .productCode(p != null ? p.getProductCode() : null)
                    .productName(p != null ? p.getProductName() : null)
                    .hsnCode(p != null ? p.getHsnCode() : null)
                    .unitName(p != null && p.getUnit() != null ? p.getUnit().getName() : "Pieces")
                    .unitShortCode(p != null && p.getUnit() != null ? p.getUnit().getShortCode() : "PCS")
                    .quantity(i.getQuantity())
                    .unitPrice(i.getUnitPrice())
                    .discountPercent(i.getDiscountPercent())
                    .discountAmount(i.getDiscountAmount())
                    .taxableAmount(i.getTaxableAmount())
                    .taxRate(i.getTaxRate())
                    .cgstAmount(i.getCgstAmount())
                    .sgstAmount(i.getSgstAmount())
                    .igstAmount(i.getIgstAmount())
                    .totalAmount(i.getTotalAmount())
                    .build();
        }).collect(Collectors.toList()) : new ArrayList<>();

        Party c = s.getCustomer();
        var comp = s.getCompany();

        String resolvedCustomerAddress = null;
        if (c != null) {
            if (c.getAddress() != null && !c.getAddress().isBlank()) {
                resolvedCustomerAddress = c.getAddress().trim();
            } else {
                List<String> parts = new ArrayList<>();
                if (c.getAddressLine1() != null && !c.getAddressLine1().isBlank()) parts.add(c.getAddressLine1().trim());
                if (c.getAddressLine2() != null && !c.getAddressLine2().isBlank()) parts.add(c.getAddressLine2().trim());
                if (c.getCity() != null && !c.getCity().isBlank()) parts.add(c.getCity().trim());
                if (c.getPincode() != null && !c.getPincode().isBlank()) parts.add(c.getPincode().trim());
                resolvedCustomerAddress = String.join(", ", parts);
            }
        }

        return SaleResponse.builder()
                .id(s.getId())
                .companyId(comp.getId())
                .companyName(comp.getCompanyName())
                .companyTradeName(comp.getTradeName())
                .companyGstin(comp.getGstin())
                .companyPan(comp.getPan())
                .companyPhone(comp.getPhone())
                .companyEmail(comp.getEmail())
                .companyAddressLine1(comp.getAddressLine1())
                .companyAddressLine2(comp.getAddressLine2())
                .companyCity(comp.getCity())
                .companyStateId(comp.getStateId())
                .companyPincode(comp.getPincode())
                .companyBankName(comp.getBankName())
                .companyAccountNumber(comp.getAccountNumber())
                .companyIfscCode(comp.getIfscCode())
                .companyUpiId(comp.getUpiId())
                .invoiceNumber(s.getInvoiceNumber())
                .invoiceDate(s.getInvoiceDate())
                .customerId(c != null ? c.getId() : null)
                .customerName(c != null ? c.getPartyName() : null)
                .customerTradeName(c != null ? c.getTradeName() : null)
                .customerGstin(c != null ? c.getGstin() : null)
                .customerPhone(c != null ? c.getPhone() : null)
                .customerEmail(c != null ? c.getEmail() : null)
                .customerContactPerson(c != null ? c.getContactPerson() : null)
                .customerAddress(resolvedCustomerAddress)
                .customerAddressLine1(c != null ? c.getAddressLine1() : null)
                .customerAddressLine2(c != null ? c.getAddressLine2() : null)
                .customerCity(c != null ? c.getCity() : null)
                .customerStateId(c != null ? c.getStateId() : null)
                .customerPincode(c != null ? c.getPincode() : null)
                .transactionType(s.getTransactionType())
                .paymentMode(s.getPaymentMode())
                .subtotal(s.getSubtotal())
                .discountAmount(s.getDiscountAmount())
                .taxableAmount(s.getTaxableAmount())
                .cgstAmount(s.getCgstAmount())
                .sgstAmount(s.getSgstAmount())
                .igstAmount(s.getIgstAmount())
                .otherCharges(s.getOtherCharges())
                .roundOff(s.getRoundOff())
                .grandTotal(s.getGrandTotal())
                .paidAmount(s.getPaidAmount())
                .outstandingAmount(s.getOutstandingAmount())
                .status(s.getStatus())
                .isTemporary(Boolean.TRUE.equals(s.getIsTemporary()))
                .remarks(s.getRemarks())
                .createdByName(s.getCreatedBy() != null ? s.getCreatedBy().getFullName() : null)
                .createdAt(s.getCreatedAt())
                .items(itemResponses)
                .build();
    }
}

