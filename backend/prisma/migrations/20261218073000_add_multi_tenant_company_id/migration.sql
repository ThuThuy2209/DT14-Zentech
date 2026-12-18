-- Multi-tenant foundation (Step 1): Add company_id to tenant tables & prepare per-company indexes
-- Note: Global unique indexes on quotation_code / contract_code / acceptance_code / invoice_number / account_number
-- are kept until Step 2 updates backend/src services to scope findFirst queries by companyId.

-- 1. Add company_id column to tenant tables
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;
ALTER TABLE "services" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;
ALTER TABLE "email_accounts" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;
ALTER TABLE "documents" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;
ALTER TABLE "purchase_invoices" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;
ALTER TABLE "quotations" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;
ALTER TABLE "contract_templates" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;
ALTER TABLE "contracts" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;
ALTER TABLE "acceptance_records" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;
ALTER TABLE "sales_invoices" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;
ALTER TABLE "bank_accounts" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;
ALTER TABLE "expenses" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;
ALTER TABLE "legal_obligations" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;
ALTER TABLE "approval_requests" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;
ALTER TABLE "activity_logs" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;
ALTER TABLE "ai_interactions" ADD COLUMN IF NOT EXISTS "company_id" INTEGER;

-- 3. Backfill existing records to the first existing company (Minh Software) if present
DO $$
DECLARE
  v_default_company_id INTEGER;
BEGIN
  SELECT "company_id" INTO v_default_company_id
  FROM "companies"
  ORDER BY "company_id" ASC
  LIMIT 1;

  IF v_default_company_id IS NOT NULL THEN
    UPDATE "users" SET "company_id" = v_default_company_id WHERE "company_id" IS NULL;
    UPDATE "customers" SET "company_id" = v_default_company_id WHERE "company_id" IS NULL;
    UPDATE "services" SET "company_id" = v_default_company_id WHERE "company_id" IS NULL;
    UPDATE "email_accounts" SET "company_id" = v_default_company_id WHERE "company_id" IS NULL;
    UPDATE "documents" SET "company_id" = v_default_company_id WHERE "company_id" IS NULL;
    UPDATE "purchase_invoices" SET "company_id" = v_default_company_id WHERE "company_id" IS NULL;
    UPDATE "quotations" SET "company_id" = v_default_company_id WHERE "company_id" IS NULL;
    UPDATE "contract_templates" SET "company_id" = v_default_company_id WHERE "company_id" IS NULL;
    UPDATE "contracts" SET "company_id" = v_default_company_id WHERE "company_id" IS NULL;
    UPDATE "acceptance_records" SET "company_id" = v_default_company_id WHERE "company_id" IS NULL;
    UPDATE "sales_invoices" SET "company_id" = v_default_company_id WHERE "company_id" IS NULL;
    UPDATE "bank_accounts" SET "company_id" = v_default_company_id WHERE "company_id" IS NULL;
    UPDATE "expenses" SET "company_id" = v_default_company_id WHERE "company_id" IS NULL;
    UPDATE "legal_obligations" SET "company_id" = v_default_company_id WHERE "company_id" IS NULL;
    UPDATE "approval_requests" SET "company_id" = v_default_company_id WHERE "company_id" IS NULL;
    UPDATE "notifications" SET "company_id" = v_default_company_id WHERE "company_id" IS NULL;
    UPDATE "activity_logs" SET "company_id" = v_default_company_id WHERE "company_id" IS NULL;
    UPDATE "ai_interactions" SET "company_id" = v_default_company_id WHERE "company_id" IS NULL;
  END IF;
END $$;

-- 4. Create unique constraints & company_id indexes
CREATE UNIQUE INDEX IF NOT EXISTS "companies_tax_code_key" ON "companies"("tax_code");

CREATE UNIQUE INDEX IF NOT EXISTS "quotations_company_id_quotation_code_key" ON "quotations"("company_id", "quotation_code");
CREATE UNIQUE INDEX IF NOT EXISTS "contracts_company_id_contract_code_key" ON "contracts"("company_id", "contract_code");
CREATE UNIQUE INDEX IF NOT EXISTS "acceptance_records_company_id_acceptance_code_key" ON "acceptance_records"("company_id", "acceptance_code");
CREATE UNIQUE INDEX IF NOT EXISTS "sales_invoices_company_id_invoice_number_key" ON "sales_invoices"("company_id", "invoice_number");
CREATE UNIQUE INDEX IF NOT EXISTS "bank_accounts_company_id_account_number_key" ON "bank_accounts"("company_id", "account_number");

CREATE INDEX IF NOT EXISTS "users_company_id_idx" ON "users"("company_id");
CREATE INDEX IF NOT EXISTS "customers_company_id_idx" ON "customers"("company_id");
CREATE INDEX IF NOT EXISTS "services_company_id_idx" ON "services"("company_id");
CREATE INDEX IF NOT EXISTS "email_accounts_company_id_idx" ON "email_accounts"("company_id");
CREATE INDEX IF NOT EXISTS "documents_company_id_idx" ON "documents"("company_id");
CREATE INDEX IF NOT EXISTS "purchase_invoices_company_id_idx" ON "purchase_invoices"("company_id");
CREATE INDEX IF NOT EXISTS "quotations_company_id_idx" ON "quotations"("company_id");
CREATE INDEX IF NOT EXISTS "contract_templates_company_id_idx" ON "contract_templates"("company_id");
CREATE INDEX IF NOT EXISTS "contracts_company_id_idx" ON "contracts"("company_id");
CREATE INDEX IF NOT EXISTS "acceptance_records_company_id_idx" ON "acceptance_records"("company_id");
CREATE INDEX IF NOT EXISTS "sales_invoices_company_id_idx" ON "sales_invoices"("company_id");
CREATE INDEX IF NOT EXISTS "bank_accounts_company_id_idx" ON "bank_accounts"("company_id");
CREATE INDEX IF NOT EXISTS "expenses_company_id_idx" ON "expenses"("company_id");
CREATE INDEX IF NOT EXISTS "legal_obligations_company_id_idx" ON "legal_obligations"("company_id");
CREATE INDEX IF NOT EXISTS "approval_requests_company_id_idx" ON "approval_requests"("company_id");
CREATE INDEX IF NOT EXISTS "notifications_company_id_idx" ON "notifications"("company_id");
CREATE INDEX IF NOT EXISTS "activity_logs_company_id_idx" ON "activity_logs"("company_id");
CREATE INDEX IF NOT EXISTS "ai_interactions_company_id_idx" ON "ai_interactions"("company_id");

-- 5. Add Foreign Keys referencing companies(company_id)
ALTER TABLE "users" ADD CONSTRAINT "users_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("company_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "customers" ADD CONSTRAINT "customers_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("company_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "services" ADD CONSTRAINT "services_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("company_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "email_accounts" ADD CONSTRAINT "email_accounts_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("company_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "documents" ADD CONSTRAINT "documents_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("company_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "purchase_invoices" ADD CONSTRAINT "purchase_invoices_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("company_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "quotations" ADD CONSTRAINT "quotations_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("company_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "contract_templates" ADD CONSTRAINT "contract_templates_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("company_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "contracts" ADD CONSTRAINT "contracts_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("company_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "acceptance_records" ADD CONSTRAINT "acceptance_records_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("company_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "sales_invoices" ADD CONSTRAINT "sales_invoices_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("company_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "bank_accounts" ADD CONSTRAINT "bank_accounts_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("company_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "expenses" ADD CONSTRAINT "expenses_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("company_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "legal_obligations" ADD CONSTRAINT "legal_obligations_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("company_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "approval_requests" ADD CONSTRAINT "approval_requests_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("company_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("company_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "activity_logs" ADD CONSTRAINT "activity_logs_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("company_id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ai_interactions" ADD CONSTRAINT "ai_interactions_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("company_id") ON DELETE SET NULL ON UPDATE CASCADE;
