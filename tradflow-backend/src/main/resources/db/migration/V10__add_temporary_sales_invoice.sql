-- V10__add_temporary_sales_invoice.sql
-- Add is_temporary flag for temporary / proforma invoices without stock or ledger impact
ALTER TABLE sales
ADD COLUMN IF NOT EXISTS is_temporary BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_sales_temporary ON sales(is_temporary);

