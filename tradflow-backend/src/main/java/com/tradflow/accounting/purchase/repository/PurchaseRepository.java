package com.tradflow.accounting.purchase.repository;

import com.tradflow.accounting.purchase.entity.Purchase;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface PurchaseRepository extends JpaRepository<Purchase, UUID>, JpaSpecificationExecutor<Purchase> {

    boolean existsByCompanyIdAndPurchaseNumberIgnoreCase(UUID companyId, String purchaseNumber);

    Optional<Purchase> findByCompanyIdAndPurchaseNumber(UUID companyId, String purchaseNumber);

    Page<Purchase> findByCompanyId(UUID companyId, Pageable pageable);

    List<Purchase> findByImportShipmentId(UUID importId);

    List<Purchase> findByCompanyIdOrderByPurchaseDateDesc(UUID companyId);

    List<Purchase> findByCompanyIdAndSupplierIdOrderByPurchaseDateDesc(UUID companyId, UUID supplierId);

    @org.springframework.data.jpa.repository.Query("SELECT COALESCE(SUM(p.outstandingAmount), 0) FROM Purchase p " +
           "WHERE p.company.id = :companyId AND p.status = 'CONFIRMED'")
    java.math.BigDecimal sumOutstandingAmountByCompanyId(@org.springframework.data.repository.query.Param("companyId") UUID companyId);

    @org.springframework.data.jpa.repository.Query("SELECT COALESCE(SUM(p.grandTotal), 0) FROM Purchase p " +
           "WHERE p.company.id = :companyId AND p.status = 'CONFIRMED' " +
           "AND p.purchaseDate BETWEEN :startDate AND :endDate")
    java.math.BigDecimal sumCostByCompanyIdAndDateRange(
            @org.springframework.data.repository.query.Param("companyId") UUID companyId,
            @org.springframework.data.repository.query.Param("startDate") java.time.LocalDate startDate,
            @org.springframework.data.repository.query.Param("endDate") java.time.LocalDate endDate
    );

    @org.springframework.data.jpa.repository.Query("SELECT p FROM Purchase p " +
           "WHERE p.company.id = :companyId AND p.supplier.id = :supplierId AND p.status = 'CONFIRMED' " +
           "AND p.purchaseDate BETWEEN :startDate AND :endDate " +
           "ORDER BY p.purchaseDate ASC, p.createdAt ASC")
    List<Purchase> findConfirmedPurchasesForParty(
            @org.springframework.data.repository.query.Param("companyId") UUID companyId,
            @org.springframework.data.repository.query.Param("supplierId") UUID supplierId,
            @org.springframework.data.repository.query.Param("startDate") java.time.LocalDate startDate,
            @org.springframework.data.repository.query.Param("endDate") java.time.LocalDate endDate
    );
}

