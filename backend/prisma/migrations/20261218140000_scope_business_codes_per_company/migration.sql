-- Scope quotation_code, contract_code, acceptance_code, and sales invoice_number per company
-- so each of the 20 companies can generate its own independent monthly codes (BG/HD/NT-YYYYMM-XXXX).
DROP INDEX IF EXISTS "quotations_quotation_code_key";
DROP INDEX IF EXISTS "contracts_contract_code_key";
DROP INDEX IF EXISTS "acceptance_records_acceptance_code_key";
DROP INDEX IF EXISTS "sales_invoices_invoice_number_key";
