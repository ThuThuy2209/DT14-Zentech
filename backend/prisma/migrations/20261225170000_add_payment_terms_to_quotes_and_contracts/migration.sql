ALTER TABLE "quotations"
ADD COLUMN IF NOT EXISTS "payment_terms" JSONB,
ADD COLUMN IF NOT EXISTS "payment_options" JSONB;

ALTER TABLE "contracts"
ADD COLUMN IF NOT EXISTS "payment_terms" JSONB;
