ALTER TABLE "electronic_invoice" ADD COLUMN "next_check_at" TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP;

CREATE INDEX "electronic_invoice_status_next_check_at_idx" ON "electronic_invoice"("status", "next_check_at");
