-- CreateEnum
CREATE TYPE "ElectronicInvoiceStatus" AS ENUM ('pending', 'sent', 'rejected');

-- CreateTable
CREATE TABLE "electronic_invoice" (
    "id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "status" "ElectronicInvoiceStatus" NOT NULL DEFAULT 'pending',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "cufe" VARCHAR(100),
    "last_response_code" VARCHAR(20),
    "last_response_message" TEXT,
    "last_attempt_at" TIMESTAMPTZ,
    "sent_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "electronic_invoice_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "electronic_invoice_attempts_non_negative_chk" CHECK ("attempts" >= 0)
);

-- CreateIndex
CREATE UNIQUE INDEX "electronic_invoice_document_id_key" ON "electronic_invoice"("document_id");

-- AddForeignKey
ALTER TABLE "electronic_invoice" ADD CONSTRAINT "electronic_invoice_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "document"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

COMMENT ON TABLE "electronic_invoice" IS 'Factura electrónica de cada factura de venta (POSO) confirmada: estado ante la DIAN, intentos, CUFE y última respuesta';
