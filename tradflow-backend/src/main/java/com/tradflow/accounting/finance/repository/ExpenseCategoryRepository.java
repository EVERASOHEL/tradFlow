package com.tradflow.accounting.finance.repository;

import com.tradflow.accounting.finance.entity.ExpenseCategory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface ExpenseCategoryRepository extends JpaRepository<ExpenseCategory, UUID> {

    @Query("SELECT ec FROM ExpenseCategory ec WHERE ec.company.id = :companyId AND ec.active = true ORDER BY ec.categoryName ASC")
    List<ExpenseCategory> findActiveCategoriesForCompany(@Param("companyId") UUID companyId);

    @Query("SELECT ec FROM ExpenseCategory ec WHERE ec.company.id = :companyId ORDER BY ec.categoryName ASC")
    List<ExpenseCategory> findAllForCompany(@Param("companyId") UUID companyId);

    boolean existsByCompanyIdAndCategoryNameIgnoreCase(UUID companyId, String categoryName);
}
