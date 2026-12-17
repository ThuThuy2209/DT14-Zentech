-- CreateIndex
CREATE INDEX IF NOT EXISTS "purchase_invoices_seller_tax_code_invoice_number_idx" ON "purchase_invoices"("seller_tax_code", "invoice_number");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "purchase_invoices_invoice_date_idx" ON "purchase_invoices"("invoice_date");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "purchase_invoices_duplicate_status_buyer_tax_status_payment_idx" ON "purchase_invoices"("duplicate_status", "buyer_tax_status", "payment_status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "sales_invoices_customer_id_idx" ON "sales_invoices"("customer_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "sales_invoices_invoice_status_due_date_idx" ON "sales_invoices"("invoice_status", "due_date");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "sales_invoices_invoice_date_idx" ON "sales_invoices"("invoice_date");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "payments_sales_invoice_id_payment_date_idx" ON "payments"("sales_invoice_id", "payment_date");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "bank_transactions_statement_id_transaction_date_idx" ON "bank_transactions"("statement_id", "transaction_date");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "bank_transactions_reconciliation_status_idx" ON "bank_transactions"("reconciliation_status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "bank_reconciliations_transaction_id_match_status_idx" ON "bank_reconciliations"("transaction_id", "match_status");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "expenses_status_expense_date_idx" ON "expenses"("status", "expense_date");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "legal_obligation_periods_obligation_id_due_date_idx" ON "legal_obligation_periods"("obligation_id", "due_date");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "approval_requests_status_approval_type_idx" ON "approval_requests"("status", "approval_type");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "approval_requests_approval_type_reference_id_idx" ON "approval_requests"("approval_type", "reference_id");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "notifications_user_id_is_read_idx" ON "notifications"("user_id", "is_read");

-- CreateIndex
CREATE INDEX IF NOT EXISTS "activity_logs_created_at_idx" ON "activity_logs"("created_at");
