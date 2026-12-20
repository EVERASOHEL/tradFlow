package com.tradflow.accounting.finance.controller;

import com.tradflow.accounting.common.response.CommonResponse;
import com.tradflow.accounting.common.response.ResultJson;
import com.tradflow.accounting.finance.dto.FinanceDtos.*;
import com.tradflow.accounting.finance.service.FinanceService;
import com.tradflow.accounting.security.context.SecurityUser;
import com.tradflow.accounting.user.entity.User;
import com.tradflow.accounting.user.repository.UserRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/finance")
@RequiredArgsConstructor
@Tag(name = "Finance & Treasury", description = "Bank/Cash management, Payments, Customer Receipts, Operating Expenses, Contra, Cashbook, Party Statements, P&L")
public class FinanceController {

    private final FinanceService financeService;
    private final UserRepository userRepository;

    // =========================================================================
    // 1. BANK ACCOUNTS
    // =========================================================================

    @GetMapping("/accounts")
    @PreAuthorize("hasAuthority('FINANCE_VIEW') or hasRole('ADMIN')")
    @Operation(summary = "Get list of bank and cash accounts for company")
    public ResponseEntity<ResultJson<List<BankAccountResponse>>> getBankAccounts(@RequestParam UUID companyId) {
        List<BankAccountResponse> list = financeService.getBankAccounts(companyId);
        return CommonResponse.getData(list, "Bank accounts retrieved successfully");
    }

    @GetMapping("/accounts/{id}")
    @PreAuthorize("hasAuthority('FINANCE_VIEW') or hasRole('ADMIN')")
    @Operation(summary = "Get bank account by ID")
    public ResponseEntity<ResultJson<BankAccountResponse>> getBankAccountById(@PathVariable UUID id) {
        BankAccountResponse res = financeService.getBankAccountById(id);
        return CommonResponse.getData(res, "Bank account retrieved");
    }

    @PostMapping("/accounts")
    @PreAuthorize("hasAuthority('FINANCE_MANAGE') or hasRole('ADMIN')")
    @Operation(summary = "Create a new bank or cash account")
    public ResponseEntity<ResultJson<BankAccountResponse>> createBankAccount(@Valid @RequestBody BankAccountRequest request) {
        BankAccountResponse res = financeService.createBankAccount(request);
        return CommonResponse.created(res, "Bank account created successfully");
    }

    @PutMapping("/accounts/{id}")
    @PreAuthorize("hasAuthority('FINANCE_MANAGE') or hasRole('ADMIN')")
    @Operation(summary = "Update an existing bank or cash account")
    public ResponseEntity<ResultJson<BankAccountResponse>> updateBankAccount(
            @PathVariable UUID id,
            @Valid @RequestBody BankAccountRequest request
    ) {
        BankAccountResponse res = financeService.updateBankAccount(id, request);
        return CommonResponse.getData(res, "Bank account updated successfully");
    }

    // =========================================================================
    // 2. EXPENSE CATEGORIES
    // =========================================================================

    @GetMapping("/expense-categories")
    @PreAuthorize("hasAuthority('FINANCE_VIEW') or hasRole('ADMIN')")
    @Operation(summary = "Get active expense categories for company")
    public ResponseEntity<ResultJson<List<ExpenseCategoryResponse>>> getExpenseCategories(@RequestParam(required = false) UUID companyId) {
        List<ExpenseCategoryResponse> list = financeService.getExpenseCategories(companyId);
        return CommonResponse.getData(list, "Expense categories retrieved");
    }

    @PostMapping("/expense-categories")
    @PreAuthorize("hasAuthority('FINANCE_MANAGE') or hasRole('ADMIN')")
    @Operation(summary = "Create custom expense category")
    public ResponseEntity<ResultJson<ExpenseCategoryResponse>> createExpenseCategory(@Valid @RequestBody ExpenseCategoryRequest request) {
        ExpenseCategoryResponse res = financeService.createExpenseCategory(request);
        return CommonResponse.created(res, "Expense category created successfully");
    }

    // =========================================================================
    // 3. FINANCIAL TRANSACTIONS
    // =========================================================================

    @GetMapping("/transactions")
    @PreAuthorize("hasAuthority('FINANCE_VIEW') or hasRole('ADMIN')")
    @Operation(summary = "Paginated list of transactions with filtering")
    public ResponseEntity<ResultJson<List<TransactionResponse>>> getTransactions(
            @RequestParam(required = false) UUID companyId,
            @RequestParam(required = false) String transactionType,
            @RequestParam(required = false) String paymentMode,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) UUID accountId,
            @RequestParam(required = false) UUID partyId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate,
            @RequestParam(required = false) String search,
            @PageableDefault(size = 20) Pageable pageable
    ) {
        Page<TransactionResponse> page = financeService.getTransactionPage(
                companyId, transactionType, paymentMode, status, accountId, partyId, startDate, endDate, search, pageable
        );
        return CommonResponse.getData(page, "Transactions retrieved successfully");
    }

    @GetMapping("/transactions/{id}")
    @PreAuthorize("hasAuthority('FINANCE_VIEW') or hasRole('ADMIN')")
    @Operation(summary = "Get transaction details by ID")
    public ResponseEntity<ResultJson<TransactionResponse>> getTransactionById(@PathVariable UUID id) {
        TransactionResponse res = financeService.getTransactionById(id);
        return CommonResponse.getData(res, "Transaction details retrieved");
    }

    @PostMapping("/transactions")
    @PreAuthorize("hasAuthority('FINANCE_TRANSACT') or hasRole('ADMIN')")
    @Operation(summary = "Record financial transaction (Payment, Receipt, Expense, Contra)")
    public ResponseEntity<ResultJson<TransactionResponse>> recordTransaction(
            @Valid @RequestBody TransactionRequest request,
            Authentication authentication
    ) {
        User user = resolveUser(authentication);
        TransactionResponse res = financeService.recordTransaction(request, user);
        return CommonResponse.created(res, "Transaction recorded successfully");
    }

    @PostMapping("/transactions/{id}/cancel")
    @PreAuthorize("hasAuthority('FINANCE_TRANSACT') or hasRole('ADMIN')")
    @Operation(summary = "Cancel financial transaction and reverse balances")
    public ResponseEntity<ResultJson<TransactionResponse>> cancelTransaction(
            @PathVariable UUID id,
            Authentication authentication
    ) {
        User user = resolveUser(authentication);
        TransactionResponse res = financeService.cancelTransaction(id, user);
        return CommonResponse.getData(res, "Transaction cancelled and account balances restored");
    }

    // =========================================================================
    // 4. SUMMARY, P&L, CASH BOOK, PARTY STATEMENT
    // =========================================================================

    @GetMapping("/summary")
    @PreAuthorize("hasAuthority('FINANCE_REPORT_VIEW') or hasAuthority('FINANCE_VIEW') or hasRole('ADMIN')")
    @Operation(summary = "Get overall financial KPIs and liquid balances")
    public ResponseEntity<ResultJson<FinanceSummaryResponse>> getFinanceSummary(
            @RequestParam UUID companyId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate
    ) {
        FinanceSummaryResponse summary = financeService.getFinanceSummary(companyId, startDate, endDate);
        return CommonResponse.getData(summary, "Finance summary retrieved");
    }

    @GetMapping("/profit-loss")
    @PreAuthorize("hasAuthority('FINANCE_REPORT_VIEW') or hasRole('ADMIN')")
    @Operation(summary = "Get Profit and Loss Statement with categorized expenses")
    public ResponseEntity<ResultJson<ProfitLossResponse>> getProfitLoss(
            @RequestParam UUID companyId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate
    ) {
        ProfitLossResponse pl = financeService.getProfitLoss(companyId, startDate, endDate);
        return CommonResponse.getData(pl, "Profit & Loss statement calculated successfully");
    }

    @GetMapping("/cash-book")
    @PreAuthorize("hasAuthority('FINANCE_VIEW') or hasRole('ADMIN')")
    @Operation(summary = "Get Cash / Bank Book Ledger for a specific account")
    public ResponseEntity<ResultJson<CashBankBookResponse>> getCashBankBook(
            @RequestParam UUID companyId,
            @RequestParam UUID accountId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate
    ) {
        CashBankBookResponse book = financeService.getCashBankBook(companyId, accountId, startDate, endDate);
        return CommonResponse.getData(book, "Cash / Bank book ledger retrieved");
    }

    @GetMapping("/party-statement")
    @PreAuthorize("hasAuthority('FINANCE_REPORT_VIEW') or hasAuthority('FINANCE_VIEW') or hasRole('ADMIN')")
    @Operation(summary = "Get Statement of Account for a Customer or Supplier")
    public ResponseEntity<ResultJson<PartyStatementResponse>> getPartyStatement(
            @RequestParam UUID companyId,
            @RequestParam UUID partyId,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate startDate,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate endDate
    ) {
        PartyStatementResponse stmt = financeService.getPartyStatement(companyId, partyId, startDate, endDate);
        return CommonResponse.getData(stmt, "Party statement of account generated successfully");
    }

    private User resolveUser(Authentication authentication) {
        if (authentication != null && authentication.getPrincipal() instanceof SecurityUser secUser) {
            return userRepository.findById(secUser.getUserId()).orElse(null);
        }
        return null;
    }
}
