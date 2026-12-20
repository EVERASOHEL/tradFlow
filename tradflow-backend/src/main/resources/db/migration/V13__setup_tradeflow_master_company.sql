-- V13__setup_tradeflow_master_company.sql
-- Master Data Reset: Establishes single master company "TradeFlow Technologies",
-- purges old dummy companies and transactions, preserves global product catalog with 0 stock.

-- 1. Purge all transactional records
DELETE FROM sales_items;
DELETE FROM sales;
DELETE FROM purchase_items;
DELETE FROM purchases;
DELETE FROM imports;
DELETE FROM stock_movements;
DELETE FROM financial_transactions;

-- 2. Purge old company-specific child data
DELETE FROM user_companies;
DELETE FROM bank_accounts;
DELETE FROM expense_categories;
DELETE FROM parties;

-- 3. Purge company-scoped products, prices and categories (leaves global products intact)
DELETE FROM product_prices WHERE product_id IN (SELECT id FROM products WHERE company_id IS NOT NULL);
DELETE FROM products WHERE company_id IS NOT NULL;
DELETE FROM price_lists WHERE company_id IS NOT NULL;
DELETE FROM tax_rates WHERE company_id IS NOT NULL;
DELETE FROM units WHERE company_id IS NOT NULL;
DELETE FROM product_subcategories WHERE company_id IS NOT NULL;
DELETE FROM product_categories WHERE company_id IS NOT NULL;

-- 4. Purge ALL old companies (ABC Technologies, Demo Trading, and the 500 dummy seeded companies)
DELETE FROM companies;

-- 5. Insert the Single Master Company: TradeFlow Technologies Private Limited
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
);

-- 6. Associate all existing users (including admin) with the TradeFlow Master Company
INSERT INTO user_companies (id, user_id, company_id, is_default, active)
SELECT gen_random_uuid(), u.id, '10000000-0000-0000-0000-000000000001', TRUE, TRUE
FROM users u
ON CONFLICT (user_id, company_id) DO NOTHING;

-- 7. Reset all global product stocks to 0.00
UPDATE products SET current_stock = 0.000;

-- 8. Create default Bank & Cash Treasury accounts for TradeFlow
INSERT INTO bank_accounts (id, company_id, account_name, account_type, bank_name, account_number, ifsc_code, branch_name, opening_balance, current_balance, is_default, active)
VALUES 
    (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', 'State Bank of India (Operating)', 'BANK', 'State Bank of India', '30987654321', 'SBIN0001234', 'SG Highway Corporate Branch', 0.00, 0.00, TRUE, TRUE),
    (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', 'HDFC Bank (Secondary Current)', 'BANK', 'HDFC Bank', '50100234567890', 'HDFC0000123', 'Bodakdev Branch', 0.00, 0.00, FALSE, TRUE),
    (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', 'Petty Cash in Hand', 'CASH', 'Cash Treasury', NULL, NULL, 'Head Office Cash Drawer', 0.00, 0.00, FALSE, TRUE);

-- 9. Create standard Operating Expense categories for TradeFlow
INSERT INTO expense_categories (id, company_id, category_name, category_code, description, active)
VALUES
    (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', 'Office Rent & Utilities', 'RENT', 'Premises rent, electricity, water, and building maintenance', TRUE),
    (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', 'Logistics, Shipping & Freight', 'FREIGHT', 'Inward transport, delivery charges, and port handling', TRUE),
    (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', 'Staff Salaries & Wages', 'SALARY', 'Payroll, employee benefits, and security staff', TRUE),
    (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', 'Packaging & Consumables', 'PACKING', 'Packing boxes, tape, labels, and protective wrapping', TRUE),
    (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', 'Bank Charges & Audit Fees', 'FEES', 'Bank transaction charges, CA fees, legal compliance', TRUE);

-- 10. Seed standard Party Ledgers (1 Customer and 1 Supplier) under TradeFlow
INSERT INTO parties (id, company_id, party_type, party_name, contact_person, email, phone, country, currency_code, address, gstin, active)
VALUES 
    (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', 'CUSTOMER', 'Apex Electricals Ltd', 'Rajesh Sharma', 'rajesh@apexelectricals.in', '+91 98765 43210', 'India', 'INR', 'Plot 42, Industrial Area, New Delhi', '07AAAAA0000A1Z5', TRUE),
    (gen_random_uuid(), '10000000-0000-0000-0000-000000000001', 'SUPPLIER', 'Vexon Components Factory', 'Lin Wei', 'sales@vexon-china.com', '+86 577 6277 8899', 'China', 'CNY', 'No. 88 Liushi Industrial Zone, Yueqing, Zhejiang, China', NULL, TRUE);

