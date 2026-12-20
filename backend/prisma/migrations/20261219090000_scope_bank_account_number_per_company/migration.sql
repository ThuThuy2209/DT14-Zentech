-- Scope bank account_number per company, aligning with quotation_code / contract_code /
-- acceptance_code / invoice_number (see 20261218140000_scope_business_codes_per_company).
-- The composite unique (company_id, account_number) already exists (20261218073000).
DROP INDEX IF EXISTS "bank_accounts_account_number_key";
