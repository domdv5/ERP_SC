-- Marca de la compra (CM). Nullable: las compras anteriores quedan sin marca.
ALTER TABLE "document" ADD COLUMN "brand_id" UUID;

CREATE INDEX "document_brand_id_idx" ON "document"("brand_id");

ALTER TABLE "document" ADD CONSTRAINT "document_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "brand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
