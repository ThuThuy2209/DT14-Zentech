-- Per-company mail config (shared login + explicit IMAP/SMTP host/port/secure)
-- and email_logs.company_id scoping (Step 3 - email).

-- 1. Add shared encrypted_password plus explicit IMAP and SMTP server columns.
ALTER TABLE "email_accounts" ADD COLUMN IF NOT EXISTS "encrypted_password" VARCHAR(255);
ALTER TABLE "email_accounts" ADD COLUMN IF NOT EXISTS "imap_host" VARCHAR(120);
ALTER TABLE "email_accounts" ADD COLUMN IF NOT EXISTS "imap_port" INTEGER;
ALTER TABLE "email_accounts" ADD COLUMN IF NOT EXISTS "imap_secure" BOOLEAN;
ALTER TABLE "email_accounts" ADD COLUMN IF NOT EXISTS "smtp_host" VARCHAR(120);
ALTER TABLE "email_accounts" ADD COLUMN IF NOT EXISTS "smtp_port" INTEGER;
ALTER TABLE "email_accounts" ADD COLUMN IF NOT EXISTS "smtp_secure" BOOLEAN;

-- 2. Migrate any existing packed v1|host|port|secure|secret values into explicit columns.
UPDATE "email_accounts"
SET
  "imap_host" = COALESCE("imap_host", NULLIF(split_part("credential_reference", '|', 2), '')),
  "imap_port" = COALESCE("imap_port", NULLIF(split_part("credential_reference", '|', 3), '')::INTEGER),
  "imap_secure" = COALESCE("imap_secure", split_part("credential_reference", '|', 4) = '1'),
  "encrypted_password" = COALESCE("encrypted_password", NULLIF(split_part("credential_reference", '|', 5), ''))
WHERE "credential_reference" LIKE 'v1|%|%|%|%';

-- 3. Drop legacy packed column.
ALTER TABLE "email_accounts" DROP COLUMN IF EXISTS "credential_reference";

-- 4. Scope email_address per company (aligning with quotation_code / contract_code /
--    acceptance_code / invoice_number / account_number).
CREATE UNIQUE INDEX IF NOT EXISTS "email_accounts_company_id_email_address_key"
  ON "email_accounts"("company_id", "email_address");

-- 5. Add company_id to email_logs so outbound email history is scoped per company.
ALTER TABLE "email_logs" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;

-- 6. Backfill email_logs.company_id from the parent approval request.
UPDATE "email_logs" e
SET "company_id" = a."company_id"
FROM "approval_requests" a
WHERE e."approval_id" = a."approval_id"
  AND e."company_id" IS NULL;

-- 7. Foreign key + index for email_logs.company_id.
ALTER TABLE "email_logs" ADD CONSTRAINT "email_logs_company_id_fkey"
  FOREIGN KEY ("company_id") REFERENCES "companies"("company_id")
  ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX IF NOT EXISTS "email_logs_company_id_idx" ON "email_logs"("company_id");
