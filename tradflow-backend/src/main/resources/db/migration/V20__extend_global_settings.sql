-- Expand global_settings beyond email to general ERP, invoicing, stock, and import defaults
ALTER TABLE global_settings
    ADD COLUMN IF NOT EXISTS default_currency VARCHAR(10) NOT NULL DEFAULT 'INR',
    ADD COLUMN IF NOT EXISTS date_format VARCHAR(20) NOT NULL DEFAULT 'dd-MM-yyyy',
    ADD COLUMN IF NOT EXISTS financial_year_start_month INTEGER NOT NULL DEFAULT 4,
    ADD COLUMN IF NOT EXISTS default_credit_days INTEGER NOT NULL DEFAULT 30,
    ADD COLUMN IF NOT EXISTS default_gst_rate NUMERIC(5, 2) NOT NULL DEFAULT 18.00,
    ADD COLUMN IF NOT EXISTS auto_round_off BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS allow_negative_stock BOOLEAN NOT NULL DEFAULT TRUE,
    ADD COLUMN IF NOT EXISTS low_stock_alert_threshold INTEGER NOT NULL DEFAULT 5,
    ADD COLUMN IF NOT EXISTS invoice_prefix VARCHAR(20) NOT NULL DEFAULT 'INV-',
    ADD COLUMN IF NOT EXISTS non_gst_prefix VARCHAR(20) NOT NULL DEFAULT 'BOS-',
    ADD COLUMN IF NOT EXISTS purchase_prefix VARCHAR(20) NOT NULL DEFAULT 'PUR-',
    ADD COLUMN IF NOT EXISTS import_prefix VARCHAR(20) NOT NULL DEFAULT 'IMP-',
    ADD COLUMN IF NOT EXISTS default_import_mode VARCHAR(10) NOT NULL DEFAULT 'LCL',
    ADD COLUMN IF NOT EXISTS default_import_advance_pct NUMERIC(5, 2) NOT NULL DEFAULT 30.00,
    ADD COLUMN IF NOT EXISTS extra_config_json TEXT;

-- Email is optional until configured; keep disabled on unconfigured default row
UPDATE global_settings
SET email_enabled = FALSE
WHERE setting_key = 'DEFAULT'
  AND (smtp_username IS NULL OR TRIM(smtp_username) = '');
