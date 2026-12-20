-- V17__add_report_permissions.sql
-- Add dedicated REPORT_VIEW and REPORT_EXPORT permissions and grant to ADMIN role.

INSERT INTO permissions (id, code, name, module, description, active)
VALUES
    (gen_random_uuid(), 'REPORT_VIEW', 'View Reports Center', 'REPORTS', 'View all business reports with filters (Sales, Purchase, Party, Product, Stock, GST, Finance, Imports)', TRUE),
    (gen_random_uuid(), 'REPORT_EXPORT', 'Export Reports', 'REPORTS', 'Download reports in PDF, Excel (.xlsx), CSV, and JSON formats', TRUE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO role_permissions (id, role_id, permission_id)
SELECT gen_random_uuid(), r.id, p.id
FROM roles r, permissions p
WHERE r.code = 'ADMIN'
  AND p.code IN ('REPORT_VIEW', 'REPORT_EXPORT')
  AND NOT EXISTS (
      SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );

