package com.tradflow.accounting.sale.repository;

import com.tradflow.accounting.sale.entity.Sale;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface SaleRepository extends JpaRepository<Sale, UUID>, JpaSpecificationExecutor<Sale> {

    boolean existsByCompanyIdAndInvoiceNumberIgnoreCase(UUID companyId, String invoiceNumber);

    Optional<Sale> findByCompanyIdAndInvoiceNumberIgnoreCase(UUID companyId, String invoiceNumber);

    Page<Sale> findByCompanyIdOrderByInvoiceDateDesc(UUID companyId, Pageable pageable);

    @org.springframework.data.jpa.repository.Query("SELECT COALESCE(SUM(s.outstandingAmount), 0) FROM Sale s " +
           "WHERE s.company.id = :companyId AND s.status = 'CONFIRMED' AND (s.isTemporary IS NULL OR s.isTemporary = false)")
    java.math.BigDecimal sumOutstandingAmountByCompanyId(@org.springframework.data.repository.query.Param("companyId") UUID companyId);

    @org.springframework.data.jpa.repository.Query("SELECT COALESCE(SUM(s.grandTotal), 0) FROM Sale s " +
           "WHERE s.company.id = :companyId AND s.status = 'CONFIRMED' AND (s.isTemporary IS NULL OR s.isTemporary = false) " +
           "AND s.invoiceDate BETWEEN :startDate AND :endDate")
    java.math.BigDecimal sumRevenueByCompanyIdAndDateRange(
            @org.springframework.data.repository.query.Param("companyId") UUID companyId,
            @org.springframework.data.repository.query.Param("startDate") java.time.LocalDate startDate,
            @org.springframework.data.repository.query.Param("endDate") java.time.LocalDate endDate
    );

    @org.springframework.data.jpa.repository.Query("SELECT s FROM Sale s " +
           "WHERE s.company.id = :companyId AND s.customer.id = :customerId AND s.status = 'CONFIRMED' " +
           "AND (s.isTemporary IS NULL OR s.isTemporary = false) " +
           "AND s.invoiceDate BETWEEN :startDate AND :endDate " +
           "ORDER BY s.invoiceDate ASC, s.createdAt ASC")
    List<Sale> findConfirmedSalesForParty(
            @org.springframework.data.repository.query.Param("companyId") UUID companyId,
            @org.springframework.data.repository.query.Param("customerId") UUID customerId,
            @org.springframework.data.repository.query.Param("startDate") java.time.LocalDate startDate,
            @org.springframework.data.repository.query.Param("endDate") java.time.LocalDate endDate
    );
}

