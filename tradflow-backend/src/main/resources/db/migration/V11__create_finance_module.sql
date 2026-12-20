-- V11__create_finance_module.sql
-- Finance & Treasury Module: Bank/Cash Accounts, Expense Categories, Financial Transactions (Payments, Receipts, Expenses, Contra)

-- 1. Bank and Cash Accounts Table
CREATE TABLE IF NOT EXISTS bank_accounts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    account_name VARCHAR(150) NOT NULL,
    account_type VARCHAR(30) NOT NULL CHECK (account_type IN ('BANK', 'CASH', 'UPI', 'CREDIT_CARD')),
    bank_name VARCHAR(150),
    account_number VARCHAR(60),
    ifsc_code VARCHAR(25),
    branch_name VARCHAR(150),
    opening_balance NUMERIC(18,2) NOT NULL DEFAULT 0.00,
    current_balance NUMERIC(18,2) NOT NULL DEFAULT 0.00,
    currency_code VARCHAR(10) NOT NULL DEFAULT 'INR',
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_company_account_name UNIQUE (company_id, account_name)
);

CREATE INDEX IF NOT EXISTS idx_bank_accounts_company ON bank_accounts(company_id);
CREATE INDEX IF NOT EXISTS idx_bank_accounts_type ON bank_accounts(account_type);
CREATE INDEX IF NOT EXISTS idx_bank_accounts_active ON bank_accounts(active);

-- 2. Expense Categories Table
CREATE TABLE IF NOT EXISTS expense_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES companies(id) ON DELETE CASCADE,
    category_name VARCHAR(150) NOT NULL,
    category_code VARCHAR(50),
    description TEXT,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_expense_categories_company ON expense_categories(company_id);

-- 3. Financial Transactions (Payments, Receipts, Direct Expenses, Contra Transfers)
CREATE TABLE IF NOT EXISTS financial_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    voucher_number VARCHAR(60) NOT NULL,
    transaction_date DATE NOT NULL,
    transaction_type VARCHAR(30) NOT NULL CHECK (transaction_type IN ('PAYMENT', 'RECEIPT', 'EXPENSE', 'CONTRA')),
    payment_mode VARCHAR(30) NOT NULL DEFAULT 'BANK_TRANSFER' CHECK (payment_mode IN ('CASH', 'BANK_TRANSFER', 'CHEQUE', 'UPI', 'NEFT_RTGS', 'OTHER')),
    amount NUMERIC(18,2) NOT NULL CHECK (amount > 0),
    from_account_id UUID REFERENCES bank_accounts(id) ON DELETE RESTRICT,
    to_account_id UUID REFERENCES bank_accounts(id) ON DELETE RESTRICT,
    party_id UUID REFERENCES parties(id) ON DELETE SET NULL,
    party_type VARCHAR(30),
    expense_category_id UUID REFERENCES expense_categories(id) ON DELETE SET NULL,
    reference_number VARCHAR(120),
    reference_invoice_type VARCHAR(30) CHECK (reference_invoice_type IN ('SALE', 'PURCHASE', 'NONE')),
    reference_invoice_id UUID,
    reference_invoice_number VARCHAR(100),
    status VARCHAR(30) NOT NULL DEFAULT 'COMPLETED' CHECK (status IN ('COMPLETED', 'PENDING', 'CANCELLED')),
    notes TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_fin_txn_voucher UNIQUE (company_id, voucher_number)
);

CREATE INDEX IF NOT EXISTS idx_fin_txn_company ON financial_transactions(company_id);
CREATE INDEX IF NOT EXISTS idx_fin_txn_date ON financial_transactions(transaction_date);
CREATE INDEX IF NOT EXISTS idx_fin_txn_type ON financial_transactions(transaction_type);
CREATE INDEX IF NOT EXISTS idx_fin_txn_party ON financial_transactions(party_id);
CREATE INDEX IF NOT EXISTS idx_fin_txn_from_acc ON financial_transactions(from_account_id);
CREATE INDEX IF NOT EXISTS idx_fin_txn_to_acc ON financial_transactions(to_account_id);
CREATE INDEX IF NOT EXISTS idx_fin_txn_ref_inv ON financial_transactions(reference_invoice_id);

-- 4. Seed Standard Default Expense Categories
INSERT INTO expense_categories (id, company_id, category_name, category_code, description, active) VALUES
    (gen_random_uuid(), NULL, 'Freight & Inland Logistics', 'EXP-LOGISTICS', 'Domestic freight, transport, cargo, and courier charges', TRUE),
    (gen_random_uuid(), NULL, 'China Agent & Shipping Charges', 'EXP-AGENT', 'Overseas agent procurement commissions, shipping, container stuffing', TRUE),
    (gen_random_uuid(), NULL, 'Customs Duty & Port Clearance', 'EXP-CUSTOMS', 'Import customs duty, CHA clearance, port terminal handling', TRUE),
    (gen_random_uuid(), NULL, 'Warehouse & Office Rent', 'EXP-RENT', 'Premises rental, warehouse storage leasing', TRUE),
    (gen_random_uuid(), NULL, 'Electricity, Power & Utilities', 'EXP-UTILITIES', 'Electricity bills, water charges, office internet and utilities', TRUE),
    (gen_random_uuid(), NULL, 'Salaries, Wages & Staff Welfare', 'EXP-PAYROLL', 'Employee salaries, contractor wages, staff welfare', TRUE),
    (gen_random_uuid(), NULL, 'Packaging & Materials', 'EXP-PACKAGING', 'Cartons, bubble rolls, tape, wooden palleting', TRUE),
    (gen_random_uuid(), NULL, 'Banking Charges & Forex Fees', 'EXP-BANK', 'Bank transaction charges, inward/outward remittance fees', TRUE),
    (gen_random_uuid(), NULL, 'General & Miscellaneous', 'EXP-MISC', 'Office maintenance, tea, printing, stationary and misc expenses', TRUE)
ON CONFLICT DO NOTHING;

-- 5. Seed Permissions for Finance Module
INSERT INTO permissions (id, code, name, module, description) VALUES
    (gen_random_uuid(), 'FINANCE_VIEW',        'View Finance & Accounts', 'FINANCE', 'View bank balances, transactions, and cash/bank book'),
    (gen_random_uuid(), 'FINANCE_TRANSACT',    'Record Transactions',    'FINANCE', 'Record payments, customer receipts, expenses, and contra'),
    (gen_random_uuid(), 'FINANCE_MANAGE',      'Manage Bank Accounts',   'FINANCE', 'Create and configure bank accounts and expense categories'),
    (gen_random_uuid(), 'FINANCE_REPORT_VIEW', 'View Financial Reports',  'FINANCE', 'Access P&L overview, cash flow, and party ledger statements')
ON CONFLICT (code) DO NOTHING;

-- Grant permissions to ADMIN
INSERT INTO role_permissions (id, role_id, permission_id)
SELECT gen_random_uuid(), '31111111-1111-1111-1111-111111111101', p.id
FROM permissions p
WHERE p.module = 'FINANCE'
ON CONFLICT DO NOTHING;

-- Grant permissions to ACCOUNTANT
INSERT INTO role_permissions (id, role_id, permission_id)
SELECT gen_random_uuid(), '31111111-1111-1111-1111-111111111102', p.id
FROM permissions p
WHERE p.module = 'FINANCE'
ON CONFLICT DO NOTHING;

-- 6. Automatically initialize default Cash & Primary Bank accounts for existing companies
INSERT INTO bank_accounts (id, company_id, account_name, account_type, bank_name, account_number, ifsc_code, opening_balance, current_balance, is_default, active)
SELECT 
    gen_random_uuid(), 
    c.id, 
    'Main Cash Account', 
    'CASH', 
    'Cash on Hand', 
    'CASH-001', 
    NULL, 
    10000.00, 
    10000.00, 
    FALSE, 
    TRUE
FROM companies c
WHERE NOT EXISTS (
    SELECT 1 FROM bank_accounts ba WHERE ba.company_id = c.id AND ba.account_type = 'CASH'
);

INSERT INTO bank_accounts (id, company_id, account_name, account_type, bank_name, account_number, ifsc_code, opening_balance, current_balance, is_default, active)
SELECT 
    gen_random_uuid(), 
    c.id, 
    COALESCE(c.bank_name, 'Primary Current Account') || ' - ' || c.company_code, 
    'BANK', 
    COALESCE(c.bank_name, 'HDFC Bank'), 
    COALESCE(c.account_number, '502000' || substring(c.id::text, 1, 6)), 
    COALESCE(c.ifsc_code, 'HDFC0001234'), 
    50000.00, 
    50000.00, 
    TRUE, 
    TRUE
FROM companies c
WHERE NOT EXISTS (
    SELECT 1 FROM bank_accounts ba WHERE ba.company_id = c.id AND ba.account_type = 'BANK'
);
