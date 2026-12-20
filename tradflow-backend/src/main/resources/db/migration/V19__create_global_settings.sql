CREATE TABLE IF NOT EXISTS global_settings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    setting_key VARCHAR(40) NOT NULL UNIQUE,
    email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
    smtp_host VARCHAR(150),
    smtp_port INTEGER NOT NULL DEFAULT 587,
    smtp_username VARCHAR(150),
    smtp_password VARCHAR(255),
    sender_name VARCHAR(150),
    reply_to_email VARCHAR(150),
    default_cc_email VARCHAR(255),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO global_settings (setting_key, email_enabled, smtp_host, smtp_port)
VALUES ('DEFAULT', TRUE, 'smtp.gmail.com', 587)
ON CONFLICT (setting_key) DO NOTHING;
