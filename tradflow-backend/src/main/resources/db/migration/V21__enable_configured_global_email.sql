-- Enable Global Email Sending automatically when valid SMTP credentials have already been saved
UPDATE global_settings
SET email_enabled = TRUE,
    updated_at = CURRENT_TIMESTAMP
WHERE setting_key = 'DEFAULT'
  AND email_enabled = FALSE
  AND smtp_host IS NOT NULL AND TRIM(smtp_host) <> ''
  AND smtp_username IS NOT NULL AND TRIM(smtp_username) <> ''
  AND smtp_password IS NOT NULL AND TRIM(smtp_password) <> '';
