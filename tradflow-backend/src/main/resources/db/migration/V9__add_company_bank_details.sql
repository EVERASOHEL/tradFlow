-- V9__add_company_bank_details.sql
-- Add Bank & Payment details to companies table
-- These fields appear on printed Sales Invoices for customer payment remittance.

ALTER TABLE companies
    ADD COLUMN IF NOT EXISTS bank_name     VARCHAR(100),
    ADD COLUMN IF NOT EXISTS account_number VARCHAR(30),
    ADD COLUMN IF NOT EXISTS ifsc_code     VARCHAR(15),
    ADD COLUMN IF NOT EXISTS upi_id        VARCHAR(100);

COMMENT ON COLUMN companies.bank_name      IS 'Primary bank name (e.g. State Bank of India) — printed on invoices';
COMMENT ON COLUMN companies.account_number IS 'Bank account number for customer remittance';
COMMENT ON COLUMN companies.ifsc_code      IS 'IFSC code of bank branch';
COMMENT ON COLUMN companies.upi_id         IS 'UPI ID or VPA for instant payment collection (e.g. company@ybl)';
