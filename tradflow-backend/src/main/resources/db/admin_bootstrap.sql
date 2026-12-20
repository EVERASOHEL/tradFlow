-- Standalone Admin Bootstrap Script
-- Run this script if initializing a clean database with ONLY the Administrator user
-- and 0 companies. Everything else (companies, roles, users, parties, products) is managed inside the software.

INSERT INTO roles (id, code, name, description, active)
VALUES (
    '31111111-1111-1111-1111-111111111101',
    'ADMIN',
    'Administrator',
    'Full system access across all companies, users, roles, and modules',
    TRUE
)
ON CONFLICT (code) DO NOTHING;

-- Default Admin credentials: username = admin | password = Admin@123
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

INSERT INTO role_permissions (id, role_id, permission_id)
SELECT gen_random_uuid(), r.id, p.id
FROM roles r, permissions p
WHERE r.code = 'ADMIN'
  AND NOT EXISTS (
      SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );
