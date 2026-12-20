-- V15__multi_company_bootstrap_and_customer_party_fields.sql
-- Multi-Company ERP Upgrade:
-- 1. Clean all old transactional, master, company, and non-admin user data
--    so the system starts cleanly with ONLY the Admin user and 0 companies.
-- 2. Extend `parties` table with full Customer legal, GST/PAN, Indian state,
--    and bank/payment fields alongside existing Supplier fields.
-- 3. Ensure `DASHBOARD_VIEW` permission exists and ADMIN role has all permissions.

-- =========================================================================
-- 1. Purge all old transactional & company-scoped data
-- =========================================================================
DELETE FROM sales_items;
DELETE FROM sales;
DELETE FROM purchase_items;
DELETE FROM purchases;
DELETE FROM imports;
DELETE FROM stock_movements;
DELETE FROM financial_transactions;
DELETE FROM bank_accounts;
DELETE FROM expense_categories;
DELETE FROM parties;
DELETE FROM product_prices;
DELETE FROM products;
DELETE FROM price_lists;
DELETE FROM tax_rates;
DELETE FROM units;
DELETE FROM product_subcategories;
DELETE FROM product_categories;
DELETE FROM user_companies;
DELETE FROM companies;

-- Remove all non-admin users (keep only primary admin account)
DELETE FROM user_roles
WHERE user_id IN (SELECT id FROM users WHERE username <> 'admin');

DELETE FROM users
WHERE username <> 'admin';

-- =========================================================================
-- 2. Ensure Admin user & ADMIN role with complete permissions
-- =========================================================================
INSERT INTO permissions (id, code, name, module, description, active)
VALUES (
    gen_random_uuid(),
    'DASHBOARD_VIEW',
    'View Dashboard',
    'DASHBOARD',
    'Access the main workspace dashboard screen',
    TRUE
)
ON CONFLICT (code) DO NOTHING;

INSERT INTO roles (id, code, name, description, active)
VALUES (
    '31111111-1111-1111-1111-111111111101',
    'ADMIN',
    'Administrator',
    'Full system access across all companies, users, roles, and modules',
    TRUE
)
ON CONFLICT (code) DO NOTHING;

INSERT INTO users (id, username, email, password_hash, full_name, active, account_locked, failed_login_attempts)
VALUES (
    '41111111-1111-1111-1111-111111111101',
    'admin',
    'admin@demotraders.example',
    '$2b$10$r5Tib1zGFCz3LIH3eUreB.0c.8dl58VL36mb8IcKBcfGkPj0wZRue',
    'System Administrator',
    TRUE,
    FALSE,
    0
)
ON CONFLICT (username) DO UPDATE SET
    active = TRUE,
    account_locked = FALSE,
    failed_login_attempts = 0;

INSERT INTO user_roles (id, user_id, role_id, active)
SELECT gen_random_uuid(), u.id, r.id, TRUE
FROM users u, roles r
WHERE u.username = 'admin' AND r.code = 'ADMIN'
  AND NOT EXISTS (
      SELECT 1 FROM user_roles ur WHERE ur.user_id = u.id AND ur.role_id = r.id
  );

-- Grant every permission to ADMIN role
INSERT INTO role_permissions (id, role_id, permission_id)
SELECT gen_random_uuid(), r.id, p.id
FROM roles r, permissions p
WHERE r.code = 'ADMIN'
  AND NOT EXISTS (
      SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

-- =========================================================================
-- 3. Extend `parties` table for full Customer (Sales) & Supplier (Purchase)
-- =========================================================================
ALTER TABLE parties ADD COLUMN IF NOT EXISTS company_code VARCHAR(30);
ALTER TABLE parties ADD COLUMN IF NOT EXISTS trade_name VARCHAR(200);
ALTER TABLE parties ADD COLUMN IF NOT EXISTS pan VARCHAR(10);
ALTER TABLE parties ADD COLUMN IF NOT EXISTS city VARCHAR(100);
ALTER TABLE parties ADD COLUMN IF NOT EXISTS state_id BIGINT;
ALTER TABLE parties ADD COLUMN IF NOT EXISTS pincode VARCHAR(10);
ALTER TABLE parties ADD COLUMN IF NOT EXISTS address_line1 VARCHAR(255);
ALTER TABLE parties ADD COLUMN IF NOT EXISTS address_line2 VARCHAR(255);
ALTER TABLE parties ADD COLUMN IF NOT EXISTS financial_year_start DATE;
ALTER TABLE parties ADD COLUMN IF NOT EXISTS bank_name VARCHAR(100);
ALTER TABLE parties ADD COLUMN IF NOT EXISTS account_number VARCHAR(30);
ALTER TABLE parties ADD COLUMN IF NOT EXISTS ifsc_code VARCHAR(15);
ALTER TABLE parties ADD COLUMN IF NOT EXISTS upi_id VARCHAR(100);

CREATE INDEX IF NOT EXISTS idx_parties_company_type ON parties(company_id, party_type);
