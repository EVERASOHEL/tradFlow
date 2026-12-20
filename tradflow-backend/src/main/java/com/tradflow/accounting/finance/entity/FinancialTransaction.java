package com.tradflow.accounting.finance.entity;

import com.tradflow.accounting.common.audit.Auditable;
import com.tradflow.accounting.company.entity.Company;
import com.tradflow.accounting.purchase.entity.Party;
import com.tradflow.accounting.user.entity.User;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.UuidGenerator;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
@Entity
@Table(name = "financial_transactions")
public class FinancialTransaction extends Auditable {

    @Id
    @UuidGenerator
    @Column(name = "id", updatable = false, nullable = false)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "company_id", nullable = false)
    private Company company;

    @Column(name = "voucher_number", nullable = false, length = 60)
    private String voucherNumber;

    @Column(name = "transaction_date", nullable = false)
    private LocalDate transactionDate;

    @Column(name = "transaction_type", nullable = false, length = 30)
    private String transactionType; // 'PAYMENT', 'RECEIPT', 'EXPENSE', 'CONTRA'

    @Builder.Default
    @Column(name = "payment_mode", nullable = false, length = 30)
    private String paymentMode = "BANK_TRANSFER"; // 'CASH', 'BANK_TRANSFER', 'CHEQUE', 'UPI', 'NEFT_RTGS', 'OTHER'

    @Column(name = "amount", nullable = false, precision = 18, scale = 2)
    private BigDecimal amount;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "from_account_id")
    private BankAccount fromAccount;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "to_account_id")
    private BankAccount toAccount;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "party_id")
    private Party party;

    @Column(name = "party_type", length = 30)
    private String partyType; // 'CUSTOMER', 'SUPPLIER', 'OTHER'

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "expense_category_id")
    private ExpenseCategory expenseCategory;

    @Column(name = "reference_number", length = 120)
    private String referenceNumber; // Cheque number, UTR, transaction ref

    @Column(name = "reference_invoice_type", length = 30)
    private String referenceInvoiceType; // 'SALE', 'PURCHASE', 'NONE'

    @Column(name = "reference_invoice_id")
    private UUID referenceInvoiceId;

    @Column(name = "reference_invoice_number", length = 100)
    private String referenceInvoiceNumber;

    @Builder.Default
    @Column(name = "status", nullable = false, length = 30)
    private String status = "COMPLETED"; // 'COMPLETED', 'PENDING', 'CANCELLED'

    @Column(name = "notes")
    private String notes;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;
}
