-- Support both LCL (Less than Container Load) and FCL (Full Container Load) import shipments
ALTER TABLE imports
    ADD COLUMN IF NOT EXISTS shipment_mode VARCHAR(10) NOT NULL DEFAULT 'LCL',
    ADD COLUMN IF NOT EXISTS container_size VARCHAR(20),
    ADD COLUMN IF NOT EXISTS container_count INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN IF NOT EXISTS container_number VARCHAR(60),
    ADD COLUMN IF NOT EXISTS bl_number VARCHAR(60),
    ADD COLUMN IF NOT EXISTS total_cbm NUMERIC(12, 3),
    ADD COLUMN IF NOT EXISTS total_weight_kg NUMERIC(12, 2);

CREATE INDEX IF NOT EXISTS idx_imports_mode ON imports(shipment_mode);
