package com.tradflow.accounting.company.service;

import com.tradflow.accounting.common.exception.DuplicateResourceException;
import com.tradflow.accounting.common.exception.ForbiddenException;
import com.tradflow.accounting.common.exception.ResourceNotFoundException;
import com.tradflow.accounting.company.dto.AssignUserCompanyRequest;
import com.tradflow.accounting.company.dto.CompanyRequest;
import com.tradflow.accounting.company.dto.CompanyResponse;
import com.tradflow.accounting.company.entity.Company;
import com.tradflow.accounting.company.entity.UserCompany;
import com.tradflow.accounting.company.repository.CompanyRepository;
import com.tradflow.accounting.company.repository.UserCompanyRepository;
import com.tradflow.accounting.finance.entity.BankAccount;
import com.tradflow.accounting.finance.entity.ExpenseCategory;
import com.tradflow.accounting.finance.repository.BankAccountRepository;
import com.tradflow.accounting.finance.repository.ExpenseCategoryRepository;
import com.tradflow.accounting.product.entity.TaxRate;
import com.tradflow.accounting.product.entity.Unit;
import com.tradflow.accounting.product.repository.TaxRateRepository;
import com.tradflow.accounting.product.repository.UnitRepository;
import com.tradflow.accounting.security.authorization.AuthorizationService;
import com.tradflow.accounting.user.entity.User;
import com.tradflow.accounting.user.repository.UserRepository;
import com.tradflow.accounting.user.repository.UserRoleRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class CompanyService {

    private final CompanyRepository companyRepository;
    private final UserCompanyRepository userCompanyRepository;
    private final UserRepository userRepository;
    private final UserRoleRepository userRoleRepository;
    private final AuthorizationService authorizationService;
    private final BankAccountRepository bankAccountRepository;
    private final ExpenseCategoryRepository expenseCategoryRepository;
    private final UnitRepository unitRepository;
    private final TaxRateRepository taxRateRepository;

    @Transactional
    public CompanyResponse create(CompanyRequest request) {
        if (companyRepository.existsByCompanyCode(request.getCompanyCode())) {
            throw new DuplicateResourceException("Company code already exists: " + request.getCompanyCode());
        }
        Company company = Company.builder()
                .companyCode(request.getCompanyCode().trim().toUpperCase())
                .companyName(request.getCompanyName().trim())
                .tradeName(request.getTradeName())
                .gstin(request.getGstin())
                .pan(request.getPan())
                .email(request.getEmail())
                .phone(request.getPhone())
                .addressLine1(request.getAddressLine1())
                .addressLine2(request.getAddressLine2())
                .city(request.getCity())
                .stateId(request.getStateId())
                .pincode(request.getPincode())
                .country(request.getCountry() == null || request.getCountry().isBlank() ? "India" : request.getCountry())
                .currencyCode(request.getCurrencyCode() == null || request.getCurrencyCode().isBlank() ? "INR" : request.getCurrencyCode())
                .financialYearStart(request.getFinancialYearStart())
                .active(request.getActive() == null ? Boolean.TRUE : request.getActive())
                .isMaster(false)
                .bankName(request.getBankName())
                .accountNumber(request.getAccountNumber())
                .ifscCode(request.getIfscCode())
                .upiId(request.getUpiId())
                .smtpHost(request.getSmtpHost())
                .smtpPort(request.getSmtpPort())
                .smtpUsername(request.getSmtpUsername())
                .smtpPassword(request.getSmtpPassword())
                .build();

        Company saved = companyRepository.save(company);
        linkAdminsToCompany(saved);
        seedStarterDefaultsForCompany(saved);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public CompanyResponse getById(UUID id) {
        Company company = findEntity(id);
        if (!authorizationService.hasRole("ADMIN")) {
            UUID currentUserId = authorizationService.getCurrentUserId();
            boolean hasAccess = userCompanyRepository.findByUserIdAndActiveTrue(currentUserId).stream()
                    .anyMatch(uc -> uc.getCompany().getId().equals(id));
            if (!hasAccess) {
                throw new ForbiddenException("You do not have access to this company");
            }
        }
        return toResponse(company);
    }

    @Transactional(readOnly = true)
    public List<CompanyResponse> getAll() {
        return companyRepository.findAll().stream().map(this::toResponse).collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<CompanyResponse> getMyCompanies() {
        if (authorizationService.hasRole("ADMIN")) {
            return companyRepository.findByActiveTrueOrderByCompanyNameAsc().stream()
                    .map(this::toResponse)
                    .collect(Collectors.toList());
        }
        UUID currentUserId = authorizationService.getCurrentUserId();
        return userCompanyRepository.findByUserIdAndActiveTrue(currentUserId).stream()
                .map(UserCompany::getCompany)
                .filter(c -> Boolean.TRUE.equals(c.getActive()))
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Page<CompanyResponse> getPage(String search, String company, String state, String city, String status, int page, int size) {
        int normalizedPage = Math.max(0, page);
        int normalizedSize = size <= 0 ? 50 : size;

        Specification<Company> spec = (root, query, cb) -> cb.conjunction();

        if (!authorizationService.hasRole("ADMIN")) {
            UUID currentUserId = authorizationService.getCurrentUserId();
            List<UUID> allowedIds = userCompanyRepository.findByUserIdAndActiveTrue(currentUserId).stream()
                    .map(uc -> uc.getCompany().getId())
                    .collect(Collectors.toList());
            if (allowedIds.isEmpty()) {
                return Page.empty(PageRequest.of(normalizedPage, normalizedSize));
            }
            spec = spec.and((root, query, cb) -> root.get("id").in(allowedIds));
        }

        if (search != null && !search.isBlank()) {
            String term = "%" + search.trim().toLowerCase() + "%";
            spec = spec.and((root, query, cb) -> cb.or(
                    cb.like(cb.lower(root.get("companyName")), term),
                    cb.like(cb.lower(root.get("companyCode")), term),
                    cb.like(cb.lower(cb.coalesce(root.get("tradeName"), "")), term),
                    cb.like(cb.lower(cb.coalesce(root.get("city"), "")), term),
                    cb.like(cb.lower(cb.coalesce(root.get("email"), "")), term),
                    cb.like(cb.lower(cb.coalesce(root.get("gstin"), "")), term),
                    cb.like(cb.lower(cb.coalesce(root.get("pan"), "")), term)
            ));
        }

        if (company != null && !company.isBlank()) {
            String term = "%" + company.trim().toLowerCase() + "%";
            spec = spec.and((root, query, cb) -> cb.or(
                    cb.like(cb.lower(root.get("companyName")), term),
                    cb.like(cb.lower(root.get("companyCode")), term),
                    cb.like(cb.lower(cb.coalesce(root.get("tradeName"), "")), term)
            ));
        }

        if (city != null && !city.isBlank()) {
            String term = "%" + city.trim().toLowerCase() + "%";
            spec = spec.and((root, query, cb) -> cb.like(cb.lower(cb.coalesce(root.get("city"), "")), term));
        }

        if (state != null && !state.isBlank()) {
            try {
                Long stateId = Long.parseLong(state.trim());
                spec = spec.and((root, query, cb) -> cb.equal(root.get("stateId"), stateId));
            } catch (NumberFormatException ignored) {
                // Keep non-numeric state filter values harmlessly ignored instead of failing the whole page.
            }
        }

        if (status != null && !status.isBlank()) {
            if ("active".equalsIgnoreCase(status.trim())) {
                spec = spec.and((root, query, cb) -> cb.isTrue(root.get("active")));
            } else if ("inactive".equalsIgnoreCase(status.trim())) {
                spec = spec.and((root, query, cb) -> cb.isFalse(root.get("active")));
            }
        }

        Pageable pageable = PageRequest.of(normalizedPage, normalizedSize, Sort.by("companyName").ascending());
        return companyRepository.findAll(spec, pageable).map(this::toResponse);
    }

    @Transactional(readOnly = true)
    public Page<CompanyResponse> getPage(String company, String state, String city, int page, int size) {
        return getPage(null, company, state, city, null, page, size);
    }

    @Transactional
    public CompanyResponse update(UUID id, CompanyRequest request) {
        Company company = findEntity(id);

        if (!company.getCompanyCode().equalsIgnoreCase(request.getCompanyCode())
                && companyRepository.existsByCompanyCode(request.getCompanyCode())) {
            throw new DuplicateResourceException("Company code already exists: " + request.getCompanyCode());
        }

        company.setCompanyCode(request.getCompanyCode().trim().toUpperCase());
        company.setCompanyName(request.getCompanyName().trim());
        company.setTradeName(request.getTradeName());
        company.setGstin(request.getGstin());
        company.setPan(request.getPan());
        company.setEmail(request.getEmail());
        company.setPhone(request.getPhone());
        company.setAddressLine1(request.getAddressLine1());
        company.setAddressLine2(request.getAddressLine2());
        company.setCity(request.getCity());
        company.setStateId(request.getStateId());
        company.setPincode(request.getPincode());
        if (request.getCountry() != null) company.setCountry(request.getCountry());
        if (request.getCurrencyCode() != null) company.setCurrencyCode(request.getCurrencyCode());
        company.setFinancialYearStart(request.getFinancialYearStart());
        if (request.getActive() != null) company.setActive(request.getActive());
        company.setBankName(request.getBankName());
        company.setAccountNumber(request.getAccountNumber());
        company.setIfscCode(request.getIfscCode());
        company.setUpiId(request.getUpiId());
        if (request.getSmtpHost() != null) company.setSmtpHost(request.getSmtpHost());
        if (request.getSmtpPort() != null) company.setSmtpPort(request.getSmtpPort());
        if (request.getSmtpUsername() != null) company.setSmtpUsername(request.getSmtpUsername());
        if (request.getSmtpPassword() != null && !request.getSmtpPassword().isBlank()) {
            company.setSmtpPassword(request.getSmtpPassword());
        }

        Company saved = companyRepository.save(company);
        return toResponse(saved);
    }

    @Transactional
    public void delete(UUID id) {
        Company company = findEntity(id);
        company.setActive(false);
        companyRepository.save(company);
    }

    @Transactional
    public void assignUserToCompany(AssignUserCompanyRequest request) {
        User user = userRepository.findById(request.getUserId())
                .orElseThrow(() -> ResourceNotFoundException.of("User", request.getUserId()));
        Company company = companyRepository.findById(request.getCompanyId())
                .orElseThrow(() -> ResourceNotFoundException.of("Company", request.getCompanyId()));

        UserCompany existing = userCompanyRepository.findByUserIdAndCompanyId(user.getId(), company.getId()).orElse(null);
        if (existing != null) {
            existing.setActive(true);
            existing.setIsDefault(request.getIsDefault() != null && request.getIsDefault());
            userCompanyRepository.save(existing);
            return;
        }

        UserCompany userCompany = UserCompany.builder()
                .user(user)
                .company(company)
                .isDefault(request.getIsDefault() != null && request.getIsDefault())
                .active(true)
                .build();

        userCompanyRepository.save(userCompany);
    }

    @Transactional(readOnly = true)
    public List<CompanyResponse> getCompaniesForUser(UUID userId) {
        return userCompanyRepository.findByUserIdAndActiveTrue(userId).stream()
                .map(UserCompany::getCompany)
                .filter(c -> Boolean.TRUE.equals(c.getActive()))
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    private void linkAdminsToCompany(Company company) {
        List<User> allUsers = userRepository.findAll();
        for (User u : allUsers) {
            boolean isAdmin = userRoleRepository.findByUserIdAndActiveTrue(u.getId()).stream()
                    .anyMatch(ur -> "ADMIN".equalsIgnoreCase(ur.getRole().getCode()));
            if (isAdmin && !userCompanyRepository.existsByUserIdAndCompanyId(u.getId(), company.getId())) {
                userCompanyRepository.save(UserCompany.builder()
                        .user(u)
                        .company(company)
                        .isDefault(false)
                        .active(true)
                        .build());
            }
        }
    }

    private void seedStarterDefaultsForCompany(Company company) {
        String curr = company.getCurrencyCode() != null ? company.getCurrencyCode() : "INR";

        // 1. Default Bank & Cash Accounts
        String primaryBankTitle = (company.getBankName() != null && !company.getBankName().isBlank())
                ? company.getBankName().trim() + " (Operating)"
                : "Primary Operating Bank";
        bankAccountRepository.save(BankAccount.builder()
                .company(company)
                .accountName(primaryBankTitle)
                .accountType("BANK")
                .bankName(company.getBankName())
                .accountNumber(company.getAccountNumber())
                .ifscCode(company.getIfscCode())
                .branchName(company.getCity())
                .openingBalance(BigDecimal.ZERO)
                .currentBalance(BigDecimal.ZERO)
                .currencyCode(curr)
                .isDefault(true)
                .active(true)
                .build());

        bankAccountRepository.save(BankAccount.builder()
                .company(company)
                .accountName("Petty Cash in Hand")
                .accountType("CASH")
                .bankName("Cash Treasury")
                .branchName(company.getCity())
                .openingBalance(BigDecimal.ZERO)
                .currentBalance(BigDecimal.ZERO)
                .currencyCode(curr)
                .isDefault(false)
                .active(true)
                .build());

        // 2. Starter Expense Categories
        List<String[]> defaultCategories = List.of(
                new String[]{"RENT", "Office Rent & Utilities", "Premises rent, electricity, water, and maintenance"},
                new String[]{"FREIGHT", "Freight & Logistics", "Transport, courier, port handling, and delivery charges"},
                new String[]{"SALARY", "Salaries & Wages", "Staff payroll and allowances"},
                new String[]{"MISC", "Miscellaneous Expenses", "General office and administrative expenses"}
        );
        for (String[] cat : defaultCategories) {
            expenseCategoryRepository.save(ExpenseCategory.builder()
                    .company(company)
                    .categoryCode(cat[0])
                    .categoryName(cat[1])
                    .description(cat[2])
                    .active(true)
                    .build());
        }

        // 3. Starter Units
        List<Object[]> defaultUnits = List.of(
                new Object[]{"Pieces", "PCS", false},
                new Object[]{"Box", "BOX", false},
                new Object[]{"Kilogram", "KG", true},
                new Object[]{"Meter", "MTR", true},
                new Object[]{"Set", "SET", false}
        );
        for (Object[] u : defaultUnits) {
            unitRepository.save(Unit.builder()
                    .company(company)
                    .name((String) u[0])
                    .shortCode((String) u[1])
                    .decimalAllowed((Boolean) u[2])
                    .active(true)
                    .build());
        }

        // 4. Starter GST Tax Rates
        List<String[]> defaultTaxes = List.of(
                new String[]{"GST 0% (Exempt)", "0", "0", "0", "0"},
                new String[]{"GST 5%", "5", "2.5", "2.5", "5"},
                new String[]{"GST 12%", "12", "6", "6", "12"},
                new String[]{"GST 18%", "18", "9", "9", "18"},
                new String[]{"GST 28%", "28", "14", "14", "28"}
        );
        for (String[] t : defaultTaxes) {
            taxRateRepository.save(TaxRate.builder()
                    .company(company)
                    .name(t[0])
                    .gstRate(new BigDecimal(t[1]))
                    .cgstRate(new BigDecimal(t[2]))
                    .sgstRate(new BigDecimal(t[3]))
                    .igstRate(new BigDecimal(t[4]))
                    .active(true)
                    .build());
        }
    }

    private Company findEntity(UUID id) {
        return companyRepository.findById(id)
                .orElseThrow(() -> ResourceNotFoundException.of("Company", id));
    }

    private CompanyResponse toResponse(Company c) {
        return CompanyResponse.builder()
                .id(c.getId())
                .companyCode(c.getCompanyCode())
                .companyName(c.getCompanyName())
                .tradeName(c.getTradeName())
                .gstin(c.getGstin())
                .pan(c.getPan())
                .email(c.getEmail())
                .phone(c.getPhone())
                .addressLine1(c.getAddressLine1())
                .addressLine2(c.getAddressLine2())
                .city(c.getCity())
                .stateId(c.getStateId())
                .pincode(c.getPincode())
                .country(c.getCountry())
                .currencyCode(c.getCurrencyCode())
                .financialYearStart(c.getFinancialYearStart())
                .active(c.getActive())
                .isMaster(false)
                .createdAt(c.getCreatedAt())
                .updatedAt(c.getUpdatedAt())
                .bankName(c.getBankName())
                .accountNumber(c.getAccountNumber())
                .ifscCode(c.getIfscCode())
                .upiId(c.getUpiId())
                .smtpHost(c.getSmtpHost())
                .smtpPort(c.getSmtpPort())
                .smtpUsername(c.getSmtpUsername())
                .smtpConfigured(
                        c.getSmtpHost() != null && !c.getSmtpHost().isBlank()
                        && c.getSmtpUsername() != null && !c.getSmtpUsername().isBlank()
                        && c.getSmtpPassword() != null && !c.getSmtpPassword().isBlank()
                )
                .build();
    }
}
