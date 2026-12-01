-- AlterTable
ALTER TABLE "purchase_invoices" ADD COLUMN     "subtotal" DECIMAL(15,2),
ADD COLUMN     "tax_amount" DECIMAL(15,2);
