package com.tradflow.accounting.finance.repository;

import com.tradflow.accounting.finance.entity.BankAccount;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface BankAccountRepository extends JpaRepository<BankAccount, UUID> {

    List<BankAccount> findByCompanyId(UUID companyId);

    List<BankAccount> findByCompanyIdAndActiveTrueOrderByAccountNameAsc(UUID companyId);

    Optional<BankAccount> findByCompanyIdAndIsDefaultTrue(UUID companyId);

    boolean existsByCompanyIdAndAccountNameIgnoreCase(UUID companyId, String accountName);

    boolean existsByCompanyIdAndAccountNameIgnoreCaseAndIdNot(UUID companyId, String accountName, UUID id);

    @Query("SELECT COALESCE(SUM(ba.currentBalance), 0) FROM BankAccount ba WHERE ba.company.id = :companyId AND ba.active = true")
    BigDecimal sumCurrentBalanceByCompanyId(@Param("companyId") UUID companyId);
}
