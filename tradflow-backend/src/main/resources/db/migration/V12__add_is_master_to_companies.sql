-- V12__add_is_master_to_companies.sql
-- Add is_master boolean column to designate the single primary master accounting organization.
-- Master companies cannot be deleted or deactivated.

ALTER TABLE companies
    ADD COLUMN IF NOT EXISTS is_master BOOLEAN NOT NULL DEFAULT false;

COMMENT ON COLUMN companies.is_master IS 'Designates the single primary master enterprise company. Cannot be deleted or deactivated.';

-- Set COMP001 as the default master company if it exists
UPDATE companies
SET is_master = true
WHERE company_code = 'COMP001';

-- Fallback: If no company has is_master = true yet, set the earliest created company as master
UPDATE companies
SET is_master = true
WHERE id = (
    SELECT id FROM companies WHERE active = true ORDER BY created_at ASC LIMIT 1
)
AND NOT EXISTS (SELECT 1 FROM companies WHERE is_master = true);

