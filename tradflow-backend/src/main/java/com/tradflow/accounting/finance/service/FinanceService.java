package com.tradflow.accounting.finance.service;

import com.tradflow.accounting.common.exception.DuplicateResourceException;
import com.tradflow.accounting.common.exception.ResourceNotFoundException;
import com.tradflow.accounting.company.entity.Company;
import com.tradflow.accounting.company.repository.CompanyRepository;
import com.tradflow.accounting.finance.dto.FinanceDtos.*;
import com.tradflow.accounting.finance.entity.BankAccount;
import com.tradflow.accounting.finance.entity.ExpenseCategory;
import com.tradflow.accounting.finance.entity.FinancialTransaction;
import com.tradflow.accounting.finance.repository.BankAccountRepository;
import com.tradflow.accounting.finance.repository.ExpenseCategoryRepository;
import com.tradflow.accounting.finance.repository.FinancialTransactionRepository;
import com.tradflow.accounting.purchase.entity.Party;
import com.tradflow.accounting.purchase.entity.Purchase;
import com.tradflow.accounting.purchase.repository.PartyRepository;
import com.tradflow.accounting.purchase.repository.PurchaseRepository;
import com.tradflow.accounting.sale.entity.Sale;
import com.tradflow.accounting.sale.repository.SaleRepository;
import com.tradflow.accounting.user.entity.User;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class FinanceService {

    private final BankAccountRepository bankAccountRepository;
    private final ExpenseCategoryRepository expenseCategoryRepository;
    private final FinancialTransactionRepository financialTransactionRepository;
    private final CompanyRepository companyRepository;
    private final PartyRepository partyRepository;
    private final SaleRepository saleRepository;
    private final PurchaseRepository purchaseRepository;

    // =========================================================================
    // 1. BANK ACCOUNTS
    // =========================================================================

    @Transactional(readOnly = true)
    public List<BankAccountResponse> getBankAccounts(UUID companyId) {
        return bankAccountRepository.findByCompanyIdAndActiveTrueOrderByAccountNameAsc(companyId)
                .stream()
                .map(this::mapToAccountResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public BankAccountResponse getBankAccountById(UUID id) {
        BankAccount account = bankAccountRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Bank account not found with id: " + id));
        return mapToAccountResponse(account);
    }

    @Transactional
    public BankAccountResponse createBankAccount(BankAccountRequest request) {
        Company company = companyRepository.findById(request.getCompanyId())
                .orElseThrow(() -> new ResourceNotFoundException("Company not found with id: " + request.getCompanyId()));

        if (bankAccountRepository.existsByCompanyIdAndAccountNameIgnoreCase(company.getId(), request.getAccountName())) {
            throw new DuplicateResourceException("Account with name '" + request.getAccountName() + "' already exists");
        }

        if (Boolean.TRUE.equals(request.getIsDefault())) {
            unsetDefaultAccounts(company.getId());
        }

        BigDecimal opening = request.getOpeningBalance() != null ? request.getOpeningBalance() : BigDecimal.ZERO;

        BankAccount account = BankAccount.builder()
                .company(company)
                .accountName(request.getAccountName().trim())
                .accountType(request.getAccountType().toUpperCase())
                .bankName(request.getBankName())
                .accountNumber(request.getAccountNumber())
                .ifscCode(request.getIfscCode())
                .branchName(request.getBranchName())
                .openingBalance(opening)
                .currentBalance(opening)
                .currencyCode(request.getCurrencyCode() != null ? request.getCurrencyCode() : "INR")
                .isDefault(Boolean.TRUE.equals(request.getIsDefault()))
                .active(request.getActive() != null ? request.getActive() : true)
                .build();

        return mapToAccountResponse(bankAccountRepository.save(account));
    }

    @Transactional
    public BankAccountResponse updateBankAccount(UUID id, BankAccountRequest request) {
        BankAccount account = bankAccountRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Bank account not found with id: " + id));

        if (bankAccountRepository.existsByCompanyIdAndAccountNameIgnoreCaseAndIdNot(
                account.getCompany().getId(), request.getAccountName(), id)) {
            throw new DuplicateResourceException("Another account with name '" + request.getAccountName() + "' already exists");
        }

        if (Boolean.TRUE.equals(request.getIsDefault()) && !Boolean.TRUE.equals(account.getIsDefault())) {
            unsetDefaultAccounts(account.getCompany().getId());
        }

        account.setAccountName(request.getAccountName().trim());
        account.setAccountType(request.getAccountType().toUpperCase());
        account.setBankName(request.getBankName());
        account.setAccountNumber(request.getAccountNumber());
        account.setIfscCode(request.getIfscCode());
        account.setBranchName(request.getBranchName());
        if (request.getCurrencyCode() != null) {
            account.setCurrencyCode(request.getCurrencyCode());
        }
        if (request.getIsDefault() != null) {
            account.setIsDefault(request.getIsDefault());
        }
        if (request.getActive() != null) {
            account.setActive(request.getActive());
        }
        if (request.getOpeningBalance() != null) {
            BigDecimal oldOpening = account.getOpeningBalance() != null ? account.getOpeningBalance() : BigDecimal.ZERO;
            BigDecimal newOpening = request.getOpeningBalance();
            if (newOpening.compareTo(oldOpening) != 0) {
                BigDecimal diff = newOpening.subtract(oldOpening);
                BigDecimal current = account.getCurrentBalance() != null ? account.getCurrentBalance() : BigDecimal.ZERO;
                account.setOpeningBalance(newOpening);
                account.setCurrentBalance(current.add(diff));
            }
        }

        return mapToAccountResponse(bankAccountRepository.save(account));
    }

    private void unsetDefaultAccounts(UUID companyId) {
        bankAccountRepository.findByCompanyIdAndIsDefaultTrue(companyId).ifPresent(acc -> {
            acc.setIsDefault(false);
            bankAccountRepository.save(acc);
        });
    }

    private BankAccountResponse mapToAccountResponse(BankAccount ba) {
        return BankAccountResponse.builder()
                .id(ba.getId())
                .companyId(ba.getCompany().getId())
                .companyName(ba.getCompany().getCompanyName())
                .accountName(ba.getAccountName())
                .accountType(ba.getAccountType())
                .bankName(ba.getBankName())
                .accountNumber(ba.getAccountNumber())
                .ifscCode(ba.getIfscCode())
                .branchName(ba.getBranchName())
                .openingBalance(ba.getOpeningBalance())
                .currentBalance(ba.getCurrentBalance())
                .currencyCode(ba.getCurrencyCode())
                .isDefault(ba.getIsDefault())
                .active(ba.getActive())
                .createdAt(ba.getCreatedAt())
                .updatedAt(ba.getUpdatedAt())
                .build();
    }

    // =========================================================================
    // 2. EXPENSE CATEGORIES
    // =========================================================================

    @Transactional(readOnly = true)
    public List<ExpenseCategoryResponse> getExpenseCategories(UUID companyId) {
        return expenseCategoryRepository.findActiveCategoriesForCompany(companyId)
                .stream()
                .map(this::mapToCategoryResponse)
                .collect(Collectors.toList());
    }

    @Transactional
    public ExpenseCategoryResponse createExpenseCategory(ExpenseCategoryRequest request) {
        Company company = null;
        if (request.getCompanyId() != null) {
            company = companyRepository.findById(request.getCompanyId())
                    .orElseThrow(() -> new ResourceNotFoundException("Company not found with id: " + request.getCompanyId()));
            if (expenseCategoryRepository.existsByCompanyIdAndCategoryNameIgnoreCase(company.getId(), request.getCategoryName())) {
                throw new DuplicateResourceException("Category '" + request.getCategoryName() + "' already exists");
            }
        }

        ExpenseCategory category = ExpenseCategory.builder()
                .company(company)
                .categoryName(request.getCategoryName().trim())
                .categoryCode(request.getCategoryCode())
                .description(request.getDescription())
                .active(request.getActive() != null ? request.getActive() : true)
                .build();

        return mapToCategoryResponse(expenseCategoryRepository.save(category));
    }

    private ExpenseCategoryResponse mapToCategoryResponse(ExpenseCategory cat) {
        return ExpenseCategoryResponse.builder()
                .id(cat.getId())
                .companyId(cat.getCompany() != null ? cat.getCompany().getId() : null)
                .categoryName(cat.getCategoryName())
                .categoryCode(cat.getCategoryCode())
                .description(cat.getDescription())
                .active(cat.getActive())
                .createdAt(cat.getCreatedAt())
                .build();
    }

    // =========================================================================
    // 3. FINANCIAL TRANSACTIONS
    // =========================================================================

    @Transactional(readOnly = true)
    public Page<TransactionResponse> getTransactionPage(
            UUID companyId,
            String transactionType,
            String paymentMode,
            String status,
            UUID accountId,
            UUID partyId,
            LocalDate startDate,
            LocalDate endDate,
            String search,
            Pageable pageable
    ) {
        Specification<FinancialTransaction> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (companyId != null) {
                predicates.add(cb.equal(root.get("company").get("id"), companyId));
            }
            if (transactionType != null && !transactionType.isBlank()) {
                predicates.add(cb.equal(root.get("transactionType"), transactionType.toUpperCase()));
            }
            if (paymentMode != null && !paymentMode.isBlank()) {
                predicates.add(cb.equal(root.get("paymentMode"), paymentMode.toUpperCase()));
            }
            if (status != null && !status.isBlank()) {
                predicates.add(cb.equal(root.get("status"), status.toUpperCase()));
            }
            if (accountId != null) {
                predicates.add(cb.or(
                        cb.equal(root.get("fromAccount").get("id"), accountId),
                        cb.equal(root.get("toAccount").get("id"), accountId)
                ));
            }
            if (partyId != null) {
                predicates.add(cb.equal(root.get("party").get("id"), partyId));
            }
            if (startDate != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("transactionDate"), startDate));
            }
            if (endDate != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("transactionDate"), endDate));
            }
            if (search != null && !search.isBlank()) {
                String pattern = "%" + search.trim().toLowerCase() + "%";
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("voucherNumber")), pattern),
                        cb.like(cb.lower(root.get("referenceNumber")), pattern),
                        cb.like(cb.lower(root.get("referenceInvoiceNumber")), pattern),
                        cb.like(cb.lower(root.get("notes")), pattern)
                ));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };

        return financialTransactionRepository.findAll(spec, pageable).map(this::mapToTransactionResponse);
    }

    @Transactional(readOnly = true)
    public TransactionResponse getTransactionById(UUID id) {
        FinancialTransaction txn = financialTransactionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Transaction not found with id: " + id));
        return mapToTransactionResponse(txn);
    }

    @Transactional
    public TransactionResponse recordTransaction(TransactionRequest request, User currentUser) {
        Company company = companyRepository.findById(request.getCompanyId())
                .orElseThrow(() -> new ResourceNotFoundException("Company not found with id: " + request.getCompanyId()));

        String type = request.getTransactionType().toUpperCase();
        BigDecimal amount = request.getAmount();
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Transaction amount must be greater than zero");
        }

        // Voucher number generation
        String voucherNumber = request.getVoucherNumber();
        if (voucherNumber == null || voucherNumber.isBlank()) {
            voucherNumber = generateVoucherNumber(company.getId(), type);
        }

        BankAccount fromAccount = null;
        BankAccount toAccount = null;
        Party party = null;
        ExpenseCategory category = null;

        // Resolve Party if provided
        if (request.getPartyId() != null) {
            party = partyRepository.findById(request.getPartyId())
                    .orElseThrow(() -> new ResourceNotFoundException("Party not found with id: " + request.getPartyId()));
        }

        // Resolve Expense Category if provided
        if (request.getExpenseCategoryId() != null) {
            category = expenseCategoryRepository.findById(request.getExpenseCategoryId())
                    .orElseThrow(() -> new ResourceNotFoundException("Expense category not found with id: " + request.getExpenseCategoryId()));
        }

        // Execute transaction accounting logic
        switch (type) {
            case "PAYMENT": {
                if (request.getFromAccountId() == null) {
                    throw new IllegalArgumentException("Source bank/cash account (fromAccountId) is required for PAYMENT");
                }
                fromAccount = bankAccountRepository.findById(request.getFromAccountId())
                        .orElseThrow(() -> new ResourceNotFoundException("From account not found"));
                fromAccount.setCurrentBalance(fromAccount.getCurrentBalance().subtract(amount));
                bankAccountRepository.save(fromAccount);

                // If linked to a purchase invoice, settle purchase balance
                if ("PURCHASE".equalsIgnoreCase(request.getReferenceInvoiceType()) && request.getReferenceInvoiceId() != null) {
                    purchaseRepository.findById(request.getReferenceInvoiceId()).ifPresent(purchase -> {
                        BigDecimal newPaid = (purchase.getPaidAmount() != null ? purchase.getPaidAmount() : BigDecimal.ZERO).add(amount);
                        purchase.setPaidAmount(newPaid);
                        purchase.setOutstandingAmount(purchase.getGrandTotal().subtract(newPaid));
                        purchaseRepository.save(purchase);
                    });
                }
                break;
            }
            case "RECEIPT": {
                if (request.getToAccountId() == null) {
                    throw new IllegalArgumentException("Destination bank/cash account (toAccountId) is required for RECEIPT");
                }
                toAccount = bankAccountRepository.findById(request.getToAccountId())
                        .orElseThrow(() -> new ResourceNotFoundException("To account not found"));
                toAccount.setCurrentBalance(toAccount.getCurrentBalance().add(amount));
                bankAccountRepository.save(toAccount);

                // If linked to a sales invoice, settle sale balance
                if ("SALE".equalsIgnoreCase(request.getReferenceInvoiceType()) && request.getReferenceInvoiceId() != null) {
                    saleRepository.findById(request.getReferenceInvoiceId()).ifPresent(sale -> {
                        BigDecimal newPaid = (sale.getPaidAmount() != null ? sale.getPaidAmount() : BigDecimal.ZERO).add(amount);
                        sale.setPaidAmount(newPaid);
                        sale.setOutstandingAmount(sale.getGrandTotal().subtract(newPaid));
                        saleRepository.save(sale);
                    });
                }
                break;
            }
            case "EXPENSE": {
                if (request.getFromAccountId() == null) {
                    throw new IllegalArgumentException("Source bank/cash account (fromAccountId) is required for EXPENSE");
                }
                fromAccount = bankAccountRepository.findById(request.getFromAccountId())
                        .orElseThrow(() -> new ResourceNotFoundException("From account not found"));
                fromAccount.setCurrentBalance(fromAccount.getCurrentBalance().subtract(amount));
                bankAccountRepository.save(fromAccount);
                break;
            }
            case "CONTRA": {
                if (request.getFromAccountId() == null || request.getToAccountId() == null) {
                    throw new IllegalArgumentException("Both fromAccountId and toAccountId are required for CONTRA transfer");
                }
                if (request.getFromAccountId().equals(request.getToAccountId())) {
                    throw new IllegalArgumentException("From and To accounts must be different for CONTRA transfer");
                }
                fromAccount = bankAccountRepository.findById(request.getFromAccountId())
                        .orElseThrow(() -> new ResourceNotFoundException("From account not found"));
                toAccount = bankAccountRepository.findById(request.getToAccountId())
                        .orElseThrow(() -> new ResourceNotFoundException("To account not found"));

                fromAccount.setCurrentBalance(fromAccount.getCurrentBalance().subtract(amount));
                toAccount.setCurrentBalance(toAccount.getCurrentBalance().add(amount));
                bankAccountRepository.save(fromAccount);
                bankAccountRepository.save(toAccount);
                break;
            }
            default:
                throw new IllegalArgumentException("Unsupported transaction type: " + type);
        }

        FinancialTransaction txn = FinancialTransaction.builder()
                .company(company)
                .voucherNumber(voucherNumber)
                .transactionDate(request.getTransactionDate())
                .transactionType(type)
                .paymentMode(request.getPaymentMode() != null ? request.getPaymentMode().toUpperCase() : "BANK_TRANSFER")
                .amount(amount)
                .fromAccount(fromAccount)
                .toAccount(toAccount)
                .party(party)
                .partyType(request.getPartyType())
                .expenseCategory(category)
                .referenceNumber(request.getReferenceNumber())
                .referenceInvoiceType(request.getReferenceInvoiceType())
                .referenceInvoiceId(request.getReferenceInvoiceId())
                .referenceInvoiceNumber(request.getReferenceInvoiceNumber())
                .status("COMPLETED")
                .notes(request.getNotes())
                .createdBy(currentUser)
                .build();

        FinancialTransaction saved = financialTransactionRepository.save(txn);
        log.info("Financial transaction recorded: {} - Amount: {} - Company: {}", saved.getVoucherNumber(), saved.getAmount(), company.getCompanyName());
        return mapToTransactionResponse(saved);
    }

    @Transactional
    public TransactionResponse cancelTransaction(UUID id, User currentUser) {
        FinancialTransaction txn = financialTransactionRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Transaction not found with id: " + id));

        if ("CANCELLED".equalsIgnoreCase(txn.getStatus())) {
            throw new IllegalStateException("Transaction is already cancelled");
        }

        BigDecimal amount = txn.getAmount();

        // Reverse accounting effects
        switch (txn.getTransactionType()) {
            case "PAYMENT": {
                if (txn.getFromAccount() != null) {
                    BankAccount from = txn.getFromAccount();
                    from.setCurrentBalance(from.getCurrentBalance().add(amount));
                    bankAccountRepository.save(from);
                }
                if ("PURCHASE".equalsIgnoreCase(txn.getReferenceInvoiceType()) && txn.getReferenceInvoiceId() != null) {
                    purchaseRepository.findById(txn.getReferenceInvoiceId()).ifPresent(purchase -> {
                        BigDecimal newPaid = purchase.getPaidAmount().subtract(amount).max(BigDecimal.ZERO);
                        purchase.setPaidAmount(newPaid);
                        purchase.setOutstandingAmount(purchase.getGrandTotal().subtract(newPaid));
                        purchaseRepository.save(purchase);
                    });
                }
                break;
            }
            case "RECEIPT": {
                if (txn.getToAccount() != null) {
                    BankAccount to = txn.getToAccount();
                    to.setCurrentBalance(to.getCurrentBalance().subtract(amount));
                    bankAccountRepository.save(to);
                }
                if ("SALE".equalsIgnoreCase(txn.getReferenceInvoiceType()) && txn.getReferenceInvoiceId() != null) {
                    saleRepository.findById(txn.getReferenceInvoiceId()).ifPresent(sale -> {
                        BigDecimal newPaid = sale.getPaidAmount().subtract(amount).max(BigDecimal.ZERO);
                        sale.setPaidAmount(newPaid);
                        sale.setOutstandingAmount(sale.getGrandTotal().subtract(newPaid));
                        saleRepository.save(sale);
                    });
                }
                break;
            }
            case "EXPENSE": {
                if (txn.getFromAccount() != null) {
                    BankAccount from = txn.getFromAccount();
                    from.setCurrentBalance(from.getCurrentBalance().add(amount));
                    bankAccountRepository.save(from);
                }
                break;
            }
            case "CONTRA": {
                if (txn.getFromAccount() != null && txn.getToAccount() != null) {
                    BankAccount from = txn.getFromAccount();
                    BankAccount to = txn.getToAccount();
                    from.setCurrentBalance(from.getCurrentBalance().add(amount));
                    to.setCurrentBalance(to.getCurrentBalance().subtract(amount));
                    bankAccountRepository.save(from);
                    bankAccountRepository.save(to);
                }
                break;
            }
        }

        txn.setStatus("CANCELLED");
        txn.setNotes((txn.getNotes() != null ? txn.getNotes() + " | " : "") + "Cancelled by user on " + LocalDate.now());
        FinancialTransaction saved = financialTransactionRepository.save(txn);
        log.info("Financial transaction cancelled: {}", saved.getVoucherNumber());
        return mapToTransactionResponse(saved);
    }

    private String generateVoucherNumber(UUID companyId, String type) {
        String prefix = switch (type) {
            case "PAYMENT" -> "PMT";
            case "RECEIPT" -> "RCT";
            case "EXPENSE" -> "EXP";
            case "CONTRA" -> "CON";
            default -> "TXN";
        };
        long count = financialTransactionRepository.countByCompanyIdAndTransactionType(companyId, type) + 1;
        String year = DateTimeFormatter.ofPattern("yyMM").format(LocalDate.now());
        return String.format("%s-%s-%04d", prefix, year, count);
    }

    private TransactionResponse mapToTransactionResponse(FinancialTransaction t) {
        return TransactionResponse.builder()
                .id(t.getId())
                .companyId(t.getCompany().getId())
                .companyName(t.getCompany().getCompanyName())
                .voucherNumber(t.getVoucherNumber())
                .transactionDate(t.getTransactionDate())
                .transactionType(t.getTransactionType())
                .paymentMode(t.getPaymentMode())
                .amount(t.getAmount())
                .fromAccountId(t.getFromAccount() != null ? t.getFromAccount().getId() : null)
                .fromAccountName(t.getFromAccount() != null ? t.getFromAccount().getAccountName() : null)
                .fromAccountType(t.getFromAccount() != null ? t.getFromAccount().getAccountType() : null)
                .toAccountId(t.getToAccount() != null ? t.getToAccount().getId() : null)
                .toAccountName(t.getToAccount() != null ? t.getToAccount().getAccountName() : null)
                .toAccountType(t.getToAccount() != null ? t.getToAccount().getAccountType() : null)
                .partyId(t.getParty() != null ? t.getParty().getId() : null)
                .partyName(t.getParty() != null ? t.getParty().getPartyName() : null)
                .partyType(t.getPartyType())
                .expenseCategoryId(t.getExpenseCategory() != null ? t.getExpenseCategory().getId() : null)
                .expenseCategoryName(t.getExpenseCategory() != null ? t.getExpenseCategory().getCategoryName() : null)
                .referenceNumber(t.getReferenceNumber())
                .referenceInvoiceType(t.getReferenceInvoiceType())
                .referenceInvoiceId(t.getReferenceInvoiceId())
                .referenceInvoiceNumber(t.getReferenceInvoiceNumber())
                .status(t.getStatus())
                .notes(t.getNotes())
                .createdById(t.getCreatedBy() != null ? t.getCreatedBy().getId() : null)
                .createdByName(t.getCreatedBy() != null ? t.getCreatedBy().getFullName() : null)
                .createdAt(t.getCreatedAt())
                .updatedAt(t.getUpdatedAt())
                .build();
    }

    // =========================================================================
    // 4. FINANCIAL SUMMARY & KPIS
    // =========================================================================

    @Transactional(readOnly = true)
    public FinanceSummaryResponse getFinanceSummary(UUID companyId, LocalDate startDate, LocalDate endDate) {
        LocalDate start = startDate != null ? startDate : LocalDate.now().withDayOfMonth(1);
        LocalDate end = endDate != null ? endDate : LocalDate.now();

        BigDecimal liquid = bankAccountRepository.sumCurrentBalanceByCompanyId(companyId);
        BigDecimal receivables = saleRepository.sumOutstandingAmountByCompanyId(companyId);
        BigDecimal payables = purchaseRepository.sumOutstandingAmountByCompanyId(companyId);

        BigDecimal receipts = financialTransactionRepository.sumAmountByCompanyIdAndTypeAndDateRange(companyId, "RECEIPT", start, end);
        BigDecimal payments = financialTransactionRepository.sumAmountByCompanyIdAndTypeAndDateRange(companyId, "PAYMENT", start, end);
        BigDecimal expenses = financialTransactionRepository.sumAmountByCompanyIdAndTypeAndDateRange(companyId, "EXPENSE", start, end);

        BigDecimal outflow = payments.add(expenses);
        BigDecimal netCashFlow = receipts.subtract(outflow);

        List<BankAccountResponse> accounts = bankAccountRepository.findByCompanyIdAndActiveTrueOrderByAccountNameAsc(companyId)
                .stream().map(this::mapToAccountResponse).collect(Collectors.toList());

        return FinanceSummaryResponse.builder()
                .totalLiquidBalance(liquid)
                .totalReceivables(receivables)
                .totalPayables(payables)
                .totalPeriodInflow(receipts)
                .totalPeriodOutflow(outflow)
                .totalPeriodExpenses(expenses)
                .netPeriodCashFlow(netCashFlow)
                .accounts(accounts)
                .build();
    }

    // =========================================================================
    // 5. PROFIT AND LOSS STATEMENT
    // =========================================================================

    @Transactional(readOnly = true)
    public YearlyAnalyticsResponse getYearlyAnalytics(UUID companyId, Integer targetYear) {
        int year = (targetYear != null && targetYear > 2000) ? targetYear : LocalDate.now().getYear();
        List<MonthlyFinancialTrend> monthlyTrends = new ArrayList<>();

        BigDecimal totalSalesYear = BigDecimal.ZERO;
        BigDecimal totalPurchasesYear = BigDecimal.ZERO;
        BigDecimal totalExpensesYear = BigDecimal.ZERO;

        BigDecimal maxSalesAmt = BigDecimal.ZERO;
        String peakSalesMonth = "None";

        BigDecimal maxPurchaseAmt = BigDecimal.ZERO;
        String peakPurchaseMonth = "None";

        BigDecimal maxProfitAmt = BigDecimal.valueOf(-999999999);
        String peakProfitMonth = "None";

        for (int m = 1; m <= 12; m++) {
            LocalDate mStart = LocalDate.of(year, m, 1);
            LocalDate mEnd = mStart.withDayOfMonth(mStart.lengthOfMonth());

            BigDecimal mSales = saleRepository.sumRevenueByCompanyIdAndDateRange(companyId, mStart, mEnd);
            BigDecimal mPurchases = purchaseRepository.sumCostByCompanyIdAndDateRange(companyId, mStart, mEnd);
            BigDecimal mGrossProfit = mSales.subtract(mPurchases);

            BigDecimal mGrossMargin = BigDecimal.ZERO;
            if (mSales.compareTo(BigDecimal.ZERO) > 0) {
                mGrossMargin = mGrossProfit.multiply(BigDecimal.valueOf(100)).divide(mSales, 2, RoundingMode.HALF_UP);
            }

            BigDecimal mExpenses = BigDecimal.ZERO;
            List<Object[]> rawExpenses = financialTransactionRepository.sumExpensesByCategoryAndDateRange(companyId, mStart, mEnd);
            for (Object[] row : rawExpenses) {
                if (row[1] instanceof BigDecimal amt) {
                    mExpenses = mExpenses.add(amt);
                }
            }

            BigDecimal mNetProfit = mGrossProfit.subtract(mExpenses);
            BigDecimal mNetMargin = BigDecimal.ZERO;
            if (mSales.compareTo(BigDecimal.ZERO) > 0) {
                mNetMargin = mNetProfit.multiply(BigDecimal.valueOf(100)).divide(mSales, 2, RoundingMode.HALF_UP);
            }

            totalSalesYear = totalSalesYear.add(mSales);
            totalPurchasesYear = totalPurchasesYear.add(mPurchases);
            totalExpensesYear = totalExpensesYear.add(mExpenses);

            String monthName = mStart.getMonth().getDisplayName(java.time.format.TextStyle.SHORT, java.util.Locale.ENGLISH) + " " + year;

            if (mSales.compareTo(maxSalesAmt) > 0) {
                maxSalesAmt = mSales;
                peakSalesMonth = monthName;
            }
            if (mPurchases.compareTo(maxPurchaseAmt) > 0) {
                maxPurchaseAmt = mPurchases;
                peakPurchaseMonth = monthName;
            }
            if (mNetProfit.compareTo(maxProfitAmt) > 0) {
                maxProfitAmt = mNetProfit;
                peakProfitMonth = monthName;
            }

            monthlyTrends.add(MonthlyFinancialTrend.builder()
                    .month(String.format("%d-%02d", year, m))
                    .monthName(monthName)
                    .year(year)
                    .monthNumber(m)
                    .salesRevenue(mSales)
                    .purchaseCost(mPurchases)
                    .grossProfit(mGrossProfit)
                    .grossProfitMargin(mGrossMargin)
                    .operatingExpenses(mExpenses)
                    .netProfit(mNetProfit)
                    .netProfitMargin(mNetMargin)
                    .build());
        }

        for (MonthlyFinancialTrend trend : monthlyTrends) {
            trend.setHighestSales(maxSalesAmt.compareTo(BigDecimal.ZERO) > 0 && trend.getSalesRevenue().compareTo(maxSalesAmt) == 0);
            trend.setHighestPurchase(maxPurchaseAmt.compareTo(BigDecimal.ZERO) > 0 && trend.getPurchaseCost().compareTo(maxPurchaseAmt) == 0);
            trend.setHighestProfit(maxProfitAmt.compareTo(BigDecimal.ZERO) > 0 && trend.getNetProfit().compareTo(maxProfitAmt) == 0);
        }

        BigDecimal totalGrossYear = totalSalesYear.subtract(totalPurchasesYear);
        BigDecimal grossMarginYear = totalSalesYear.compareTo(BigDecimal.ZERO) > 0
                ? totalGrossYear.multiply(BigDecimal.valueOf(100)).divide(totalSalesYear, 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        BigDecimal totalNetYear = totalGrossYear.subtract(totalExpensesYear);
        BigDecimal netMarginYear = totalSalesYear.compareTo(BigDecimal.ZERO) > 0
                ? totalNetYear.multiply(BigDecimal.valueOf(100)).divide(totalSalesYear, 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        return YearlyAnalyticsResponse.builder()
                .year(year)
                .totalSales(totalSalesYear)
                .totalPurchases(totalPurchasesYear)
                .totalExpenses(totalExpensesYear)
                .totalGrossProfit(totalGrossYear)
                .grossProfitMargin(grossMarginYear)
                .totalNetProfit(totalNetYear)
                .netProfitMargin(netMarginYear)
                .peakSalesMonth(maxSalesAmt.compareTo(BigDecimal.ZERO) > 0 ? peakSalesMonth : "No Sales Recorded")
                .peakSalesAmount(maxSalesAmt)
                .peakPurchaseMonth(maxPurchaseAmt.compareTo(BigDecimal.ZERO) > 0 ? peakPurchaseMonth : "No Purchases Recorded")
                .peakPurchaseAmount(maxPurchaseAmt)
                .peakProfitMonth(maxProfitAmt.compareTo(BigDecimal.ZERO) > 0 ? peakProfitMonth : "N/A")
                .peakProfitAmount(maxProfitAmt.compareTo(BigDecimal.ZERO) > 0 ? maxProfitAmt : BigDecimal.ZERO)
                .monthlyTrends(monthlyTrends)
                .build();
    }

    @Transactional(readOnly = true)
    public ProfitLossResponse getProfitLoss(UUID companyId, LocalDate startDate, LocalDate endDate) {
        LocalDate start = startDate != null ? startDate : LocalDate.now().withDayOfMonth(1);
        LocalDate end = endDate != null ? endDate : LocalDate.now();

        BigDecimal salesRevenue = saleRepository.sumRevenueByCompanyIdAndDateRange(companyId, start, end);
        BigDecimal purchaseCost = purchaseRepository.sumCostByCompanyIdAndDateRange(companyId, start, end);
        BigDecimal grossProfit = salesRevenue.subtract(purchaseCost);

        BigDecimal grossMargin = BigDecimal.ZERO;
        if (salesRevenue.compareTo(BigDecimal.ZERO) > 0) {
            grossMargin = grossProfit.multiply(BigDecimal.valueOf(100)).divide(salesRevenue, 2, RoundingMode.HALF_UP);
        }

        List<Object[]> rawExpenses = financialTransactionRepository.sumExpensesByCategoryAndDateRange(companyId, start, end);
        List<ExpenseCategoryTotal> expenseTotals = new ArrayList<>();
        BigDecimal totalOperatingExpenses = BigDecimal.ZERO;

        for (Object[] row : rawExpenses) {
            String catName = row[0] != null ? row[0].toString() : "Uncategorized";
            BigDecimal amt = (BigDecimal) row[1];
            expenseTotals.add(new ExpenseCategoryTotal(catName, amt));
            totalOperatingExpenses = totalOperatingExpenses.add(amt);
        }

        BigDecimal netProfit = grossProfit.subtract(totalOperatingExpenses);
        BigDecimal netMargin = BigDecimal.ZERO;
        if (salesRevenue.compareTo(BigDecimal.ZERO) > 0) {
            netMargin = netProfit.multiply(BigDecimal.valueOf(100)).divide(salesRevenue, 2, RoundingMode.HALF_UP);
        }

        return ProfitLossResponse.builder()
                .fromDate(start)
                .toDate(end)
                .totalSalesRevenue(salesRevenue)
                .totalPurchaseCost(purchaseCost)
                .grossProfit(grossProfit)
                .grossProfitMargin(grossMargin)
                .expenseBreakdown(expenseTotals)
                .totalOperatingExpenses(totalOperatingExpenses)
                .netProfit(netProfit)
                .netProfitMargin(netMargin)
                .build();
    }

    // =========================================================================
    // 6. CASH & BANK BOOK LEDGER
    // =========================================================================

    @Transactional(readOnly = true)
    public CashBankBookResponse getCashBankBook(UUID companyId, UUID accountId, LocalDate startDate, LocalDate endDate) {
        BankAccount account = bankAccountRepository.findById(accountId)
                .orElseThrow(() -> new ResourceNotFoundException("Bank/Cash account not found"));

        LocalDate start = startDate != null ? startDate : LocalDate.now().withDayOfMonth(1);
        LocalDate end = endDate != null ? endDate : LocalDate.now();

        List<FinancialTransaction> txns = financialTransactionRepository.findAccountLedgerEntries(companyId, accountId, start, end);

        // Opening balance calculation: account's opening balance
        BigDecimal running = account.getOpeningBalance() != null ? account.getOpeningBalance() : BigDecimal.ZERO;
        BigDecimal totalDebits = BigDecimal.ZERO;
        BigDecimal totalCredits = BigDecimal.ZERO;

        List<CashBankBookEntry> entries = new ArrayList<>();

        for (FinancialTransaction txn : txns) {
            BigDecimal debit = BigDecimal.ZERO;
            BigDecimal credit = BigDecimal.ZERO;
            String particulars = "";

            boolean isToAccount = txn.getToAccount() != null && txn.getToAccount().getId().equals(accountId);
            boolean isFromAccount = txn.getFromAccount() != null && txn.getFromAccount().getId().equals(accountId);

            if (isToAccount) {
                // Inflow (Debit into Bank/Cash)
                debit = txn.getAmount();
                totalDebits = totalDebits.add(debit);
                running = running.add(debit);

                if ("RECEIPT".equalsIgnoreCase(txn.getTransactionType())) {
                    particulars = "Receipt: " + (txn.getParty() != null ? txn.getParty().getPartyName() : "Customer");
                    if (txn.getReferenceInvoiceNumber() != null) {
                        particulars += " (Inv: " + txn.getReferenceInvoiceNumber() + ")";
                    }
                } else if ("CONTRA".equalsIgnoreCase(txn.getTransactionType())) {
                    particulars = "Contra In: From " + (txn.getFromAccount() != null ? txn.getFromAccount().getAccountName() : "Account");
                }
            } else if (isFromAccount) {
                // Outflow (Credit out of Bank/Cash)
                credit = txn.getAmount();
                totalCredits = totalCredits.add(credit);
                running = running.subtract(credit);

                if ("PAYMENT".equalsIgnoreCase(txn.getTransactionType())) {
                    particulars = "Payment: " + (txn.getParty() != null ? txn.getParty().getPartyName() : "Supplier");
                    if (txn.getReferenceInvoiceNumber() != null) {
                        particulars += " (Bill: " + txn.getReferenceInvoiceNumber() + ")";
                    }
                } else if ("EXPENSE".equalsIgnoreCase(txn.getTransactionType())) {
                    particulars = "Expense: " + (txn.getExpenseCategory() != null ? txn.getExpenseCategory().getCategoryName() : "Operating");
                } else if ("CONTRA".equalsIgnoreCase(txn.getTransactionType())) {
                    particulars = "Contra Out: To " + (txn.getToAccount() != null ? txn.getToAccount().getAccountName() : "Account");
                }
            }

            entries.add(CashBankBookEntry.builder()
                    .date(txn.getTransactionDate())
                    .voucherNumber(txn.getVoucherNumber())
                    .transactionType(txn.getTransactionType())
                    .particulars(particulars)
                    .referenceNumber(txn.getReferenceNumber())
                    .paymentMode(txn.getPaymentMode())
                    .debit(debit)
                    .credit(credit)
                    .runningBalance(running)
                    .build());
        }

        return CashBankBookResponse.builder()
                .accountId(account.getId())
                .accountName(account.getAccountName())
                .accountType(account.getAccountType())
                .fromDate(start)
                .toDate(end)
                .openingBalance(account.getOpeningBalance())
                .totalDebits(totalDebits)
                .totalCredits(totalCredits)
                .closingBalance(running)
                .entries(entries)
                .build();
    }

    // =========================================================================
    // 7. PARTY STATEMENT OF ACCOUNT (Customer / Supplier Ledger)
    // =========================================================================

    @Transactional(readOnly = true)
    public PartyStatementResponse getPartyStatement(UUID companyId, UUID partyId, LocalDate startDate, LocalDate endDate) {
        Party party = partyRepository.findById(partyId)
                .orElseThrow(() -> new ResourceNotFoundException("Party not found"));

        LocalDate start = startDate != null ? startDate : LocalDate.now().minusMonths(3);
        LocalDate end = endDate != null ? endDate : LocalDate.now();

        List<PartyStatementEntry> entries = new ArrayList<>();
        BigDecimal totalDebits = BigDecimal.ZERO;
        BigDecimal totalCredits = BigDecimal.ZERO;
        BigDecimal runningBalance = BigDecimal.ZERO;

        // Fetch sales and purchases
        List<Sale> sales = saleRepository.findConfirmedSalesForParty(companyId, partyId, start, end);
        List<Purchase> purchases = purchaseRepository.findConfirmedPurchasesForParty(companyId, partyId, start, end);
        List<FinancialTransaction> txns = financialTransactionRepository.findPartyLedgerEntries(companyId, partyId, start, end);

        // Unified timeline record
        class TimelineItem implements Comparable<TimelineItem> {
            final LocalDate date;
            final LocalDateTime createdAt;
            final String type; // SALE, PURCHASE, PAYMENT, RECEIPT
            final Object payload;

            TimelineItem(LocalDate date, LocalDateTime createdAt, String type, Object payload) {
                this.date = date;
                this.createdAt = createdAt != null ? createdAt : LocalDateTime.MIN;
                this.type = type;
                this.payload = payload;
            }

            @Override
            public int compareTo(TimelineItem o) {
                int c = this.date.compareTo(o.date);
                return c != 0 ? c : this.createdAt.compareTo(o.createdAt);
            }
        }

        List<TimelineItem> timeline = new ArrayList<>();
        for (Sale s : sales) {
            timeline.add(new TimelineItem(s.getInvoiceDate(), s.getCreatedAt(), "SALE", s));
        }
        for (Purchase p : purchases) {
            timeline.add(new TimelineItem(p.getPurchaseDate(), p.getCreatedAt(), "PURCHASE", p));
        }
        for (FinancialTransaction t : txns) {
            timeline.add(new TimelineItem(t.getTransactionDate(), t.getCreatedAt(), t.getTransactionType(), t));
        }

        Collections.sort(timeline);

        for (TimelineItem item : timeline) {
            BigDecimal debit = BigDecimal.ZERO;
            BigDecimal credit = BigDecimal.ZERO;
            String ref = "";
            String desc = "";

            if ("SALE".equals(item.type)) {
                Sale s = (Sale) item.payload;
                debit = s.getGrandTotal();
                ref = s.getInvoiceNumber();
                desc = "Sales Invoice (" + s.getTransactionType() + ")";
                runningBalance = runningBalance.add(debit);
                totalDebits = totalDebits.add(debit);
            } else if ("PURCHASE".equals(item.type)) {
                Purchase p = (Purchase) item.payload;
                credit = p.getGrandTotal();
                ref = p.getPurchaseNumber();
                desc = "Purchase Bill " + (p.getSupplierInvoiceNumber() != null ? "(" + p.getSupplierInvoiceNumber() + ")" : "");
                runningBalance = runningBalance.subtract(credit);
                totalCredits = totalCredits.add(credit);
            } else if ("RECEIPT".equals(item.type)) {
                FinancialTransaction t = (FinancialTransaction) item.payload;
                credit = t.getAmount();
                ref = t.getVoucherNumber();
                desc = "Customer Receipt (" + t.getPaymentMode() + ")" + (t.getReferenceNumber() != null ? " Ref: " + t.getReferenceNumber() : "");
                runningBalance = runningBalance.subtract(credit);
                totalCredits = totalCredits.add(credit);
            } else if ("PAYMENT".equals(item.type)) {
                FinancialTransaction t = (FinancialTransaction) item.payload;
                debit = t.getAmount();
                ref = t.getVoucherNumber();
                desc = "Supplier Payment (" + t.getPaymentMode() + ")" + (t.getReferenceNumber() != null ? " Ref: " + t.getReferenceNumber() : "");
                runningBalance = runningBalance.add(debit);
                totalDebits = totalDebits.add(debit);
            }

            entries.add(PartyStatementEntry.builder()
                    .date(item.date)
                    .entryType(item.type)
                    .referenceNumber(ref)
                    .description(desc)
                    .debit(debit)
                    .credit(credit)
                    .runningBalance(runningBalance)
                    .build());
        }

        return PartyStatementResponse.builder()
                .partyId(party.getId())
                .partyName(party.getPartyName())
                .partyType(party.getPartyType())
                .contactPerson(party.getContactPerson())
                .phone(party.getPhone())
                .email(party.getEmail())
                .gstin(party.getGstin())
                .fromDate(start)
                .toDate(end)
                .openingBalance(BigDecimal.ZERO)
                .totalDebits(totalDebits)
                .totalCredits(totalCredits)
                .netBalance(runningBalance)
                .entries(entries)
                .build();
    }
}
