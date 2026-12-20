package com.tradflow.accounting.finance.repository;

import com.tradflow.accounting.finance.entity.FinancialTransaction;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface FinancialTransactionRepository extends JpaRepository<FinancialTransaction, UUID>, JpaSpecificationExecutor<FinancialTransaction> {

    Optional<FinancialTransaction> findByCompanyIdAndVoucherNumber(UUID companyId, String voucherNumber);

    List<FinancialTransaction> findByCompanyIdAndReferenceInvoiceIdAndStatus(UUID companyId, UUID referenceInvoiceId, String status);

    long countByCompanyIdAndTransactionType(UUID companyId, String transactionType);

    @Query("SELECT COALESCE(SUM(ft.amount), 0) FROM FinancialTransaction ft " +
           "WHERE ft.company.id = :companyId " +
           "AND ft.transactionType = :transactionType " +
           "AND ft.status = 'COMPLETED' " +
           "AND ft.transactionDate BETWEEN :startDate AND :endDate")
    BigDecimal sumAmountByCompanyIdAndTypeAndDateRange(
            @Param("companyId") UUID companyId,
            @Param("transactionType") String transactionType,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    @Query("SELECT ft FROM FinancialTransaction ft " +
           "WHERE ft.company.id = :companyId " +
           "AND (ft.fromAccount.id = :accountId OR ft.toAccount.id = :accountId) " +
           "AND ft.status = 'COMPLETED' " +
           "AND ft.transactionDate BETWEEN :startDate AND :endDate " +
           "ORDER BY ft.transactionDate ASC, ft.createdAt ASC")
    List<FinancialTransaction> findAccountLedgerEntries(
            @Param("companyId") UUID companyId,
            @Param("accountId") UUID accountId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    @Query("SELECT ft FROM FinancialTransaction ft " +
           "WHERE ft.company.id = :companyId " +
           "AND ft.party.id = :partyId " +
           "AND ft.status = 'COMPLETED' " +
           "AND ft.transactionDate BETWEEN :startDate AND :endDate " +
           "ORDER BY ft.transactionDate ASC, ft.createdAt ASC")
    List<FinancialTransaction> findPartyLedgerEntries(
            @Param("companyId") UUID companyId,
            @Param("partyId") UUID partyId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );

    @Query("SELECT ft.expenseCategory.categoryName, COALESCE(SUM(ft.amount), 0) " +
           "FROM FinancialTransaction ft " +
           "WHERE ft.company.id = :companyId " +
           "AND ft.transactionType = 'EXPENSE' " +
           "AND ft.status = 'COMPLETED' " +
           "AND ft.transactionDate BETWEEN :startDate AND :endDate " +
           "GROUP BY ft.expenseCategory.categoryName")
    List<Object[]> sumExpensesByCategoryAndDateRange(
            @Param("companyId") UUID companyId,
            @Param("startDate") LocalDate startDate,
            @Param("endDate") LocalDate endDate
    );
}
