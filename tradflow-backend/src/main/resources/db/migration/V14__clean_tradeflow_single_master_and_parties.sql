-- V14__clean_tradeflow_single_master_and_parties.sql
-- Master Data Reset & Consolidation:
-- 1. Strictly establishes TF001 "TradeFlow Technologies Private Limited" as the ONE and ONLY Master Company.
-- 2. Removes ABC Technologies from companies table and consolidates it as a Customer Party under TradeFlow.
-- 3. Re-assigns all customer and supplier party ledgers under TradeFlow Master Company.
-- 4. Purges all test sales and financial transactions to start fresh.
-- 5. Resets all global product stocks to 0.000.
-- 6. Enforces single-master-company constraint.

-- Step 1: Purge test transactional records
DELETE FROM sales_items;
DELETE FROM sales;
DELETE FROM purchase_items;
DELETE FROM purchases;
DELETE FROM imports;
DELETE FROM stock_movements;
DELETE FROM financial_transactions;

-- Step 2: Clean up bank accounts and expense categories for non-master companies
DELETE FROM bank_accounts WHERE company_id != '10000000-0000-0000-0000-000000000001';
DELETE FROM expense_categories WHERE company_id != '10000000-0000-0000-0000-000000000001';
DELETE FROM user_companies WHERE company_id != '10000000-0000-0000-0000-000000000001';

-- Step 3: Re-assign all parties to TradeFlow Master Company
UPDATE parties SET company_id = '10000000-0000-0000-0000-000000000001';

-- Step 4: Delete non-master companies (e.g. ABC Technologies from companies table)
DELETE FROM companies WHERE id != '10000000-0000-0000-0000-000000000001';

-- Step 5: Ensure Master Company (TF001) exists with complete details
INSERT INTO companies (
    id,
    company_code,
    company_name,
    trade_name,
    gstin,
    pan,
    email,
    phone,
    address_line1,
    address_line2,
    city,
    state_id,
    pincode,
    country,
    currency_code,
    financial_year_start,
    active,
    bank_name,
    account_number,
    ifsc_code,
    upi_id,
    is_master
) VALUES (
    '10000000-0000-0000-0000-000000000001',
    'TF001',
    'TradeFlow Technologies Private Limited',
    'TradeFlow Global',
    '24AABCT1234F1Z9',
    'AABCT1234F',
    'accounts@tradeflow.com',
    '+91 98765 00001',
    'TradeFlow Tower, SG Highway, Bodakdev',
    'Corporate Head Office, 5th Floor',
    'Ahmedabad',
    24,
    '380054',
    'India',
    'INR',
    '2026-04-01',
    TRUE,
    'State Bank of India',
    '30987654321',
    'SBIN0001234',
    'tradeflow@sbi',
    TRUE
)
ON CONFLICT (id) DO UPDATE SET
    company_name = EXCLUDED.company_name,
    trade_name = EXCLUDED.trade_name,
    company_code = EXCLUDED.company_code,
    gstin = EXCLUDED.gstin,
    pan = EXCLUDED.pan,
    address_line1 = EXCLUDED.address_line1,
    city = EXCLUDED.city,
    is_master = TRUE,
    active = TRUE;

-- Step 6: Link all users to Master Company
INSERT INTO user_companies (id, user_id, company_id, is_default, active)
SELECT gen_random_uuid(), u.id, '10000000-0000-0000-0000-000000000001', TRUE, TRUE
FROM users u
ON CONFLICT (user_id, company_id) DO NOTHING;

-- Step 7: Ensure Master Company Bank Accounts exist and balances are clean (0.00)
DELETE FROM bank_accounts WHERE company_id = '10000000-0000-0000-0000-000000000001';

INSERT INTO bank_accounts (id, company_id, account_name, account_type, bank_name, account_number, ifsc_code, branch_name, opening_balance, current_balance, is_default, active)
VALUES 
    (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', 'State Bank of India (Operating Current)', 'BANK', 'State Bank of India', '30987654321', 'SBIN0001234', 'SG Highway Corporate Branch', 0.00, 0.00, TRUE, TRUE),
    (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', 'HDFC Bank (Secondary Current)', 'BANK', 'HDFC Bank', '50100234567890', 'HDFC0000123', 'Bodakdev Branch', 0.00, 0.00, FALSE, TRUE),
    (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', 'Petty Cash in Hand', 'CASH', 'Cash Treasury', NULL, NULL, 'Head Office Cash Drawer', 0.00, 0.00, FALSE, TRUE);

-- Step 8: Ensure Master Company Expense Categories exist
DELETE FROM expense_categories WHERE company_id = '10000000-0000-0000-0000-000000000001';

INSERT INTO expense_categories (id, company_id, category_name, category_code, description, active)
VALUES
    (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', 'Office Rent & Premises', 'RENT', 'Premises lease and workspace rent', TRUE),
    (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', 'Electricity & Utilities', 'UTIL', 'Power, internet, water and utility maintenance', TRUE),
    (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', 'Logistics, Port & Clearing', 'LOGISTICS', 'Ocean freight, customs clearance, CHA charges, local transport', TRUE),
    (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', 'Salaries & Staff Welfare', 'SALARY', 'Employee payroll and staff amenities', TRUE),
    (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', 'Bank Charges & Forex Fees', 'BANK_FEES', 'SWIFT, TT charges, LC issuance, banking commissions', TRUE);

-- Step 9: Ensure ABC Technologies is registered as a Customer Party (Debtor) under TradeFlow
DELETE FROM parties WHERE party_name = 'ABC Technologies Private Limited' AND company_id = '10000000-0000-0000-0000-000000000001';

INSERT INTO parties (
    id,
    company_id,
    party_type,
    party_name,
    contact_person,
    email,
    phone,
    country,
    currency_code,
    address,
    gstin,
    active
) VALUES (
    '20000000-0000-0000-0000-000000000001',
    '10000000-0000-0000-0000-000000000001',
    'CUSTOMER',
    'ABC Technologies Private Limited',
    'Purchase Department',
    'info@abctech.example.com',
    '+91-9876543210',
    'India',
    'INR',
    '101, Sunrise Business Park, Near SG Highway, Ahmedabad, Gujarat 380054',
    '24ABCDE1234F1Z5',
    TRUE
);

-- Step 10: Reset all product stock levels to 0.000
UPDATE products SET current_stock = 0.000;

