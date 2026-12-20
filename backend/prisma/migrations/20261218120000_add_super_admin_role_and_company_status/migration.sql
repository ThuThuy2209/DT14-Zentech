-- Add role to users and status to companies for Super Admin & account locking
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "role" VARCHAR(30) NOT NULL DEFAULT 'COMPANY_ADMIN';
ALTER TABLE "companies" ADD COLUMN IF NOT EXISTS "status" VARCHAR(30) NOT NULL DEFAULT 'ACTIVE';
