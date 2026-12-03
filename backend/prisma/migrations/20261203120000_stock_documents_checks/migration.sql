-- S1: el stock nunca queda negativo (0 es válido).
ALTER TABLE "inventory"
  ADD CONSTRAINT "inventory_quantity_non_negative_chk" CHECK ("quantity" >= 0);

ALTER TABLE "bin_stock"
  ADD CONSTRAINT "bin_stock_quantity_non_negative_chk" CHECK ("quantity" >= 0);

-- S2: el kardex cuadra; quantity lleva signo (positiva entra, negativa sale).
ALTER TABLE "inventory_movements"
  ADD CONSTRAINT "inventory_movements_stock_balance_chk" CHECK ("new_stock" = "previous_stock" + "quantity");

-- S3: cantidades de ítems; lo liberado más lo convertido nunca supera lo pedido. S5: plata del ítem sin negativos (IVA vacío es válido).
ALTER TABLE "document_item"
  ADD CONSTRAINT "document_item_quantity_positive_chk" CHECK ("quantity" > 0),
  ADD CONSTRAINT "document_item_released_quantity_non_negative_chk" CHECK ("released_quantity" >= 0),
  ADD CONSTRAINT "document_item_converted_quantity_non_negative_chk" CHECK ("converted_quantity" >= 0),
  ADD CONSTRAINT "document_item_released_converted_max_chk" CHECK ("released_quantity" + "converted_quantity" <= "quantity"),
  ADD CONSTRAINT "document_item_unit_cost_non_negative_chk" CHECK ("unit_cost" >= 0),
  ADD CONSTRAINT "document_item_unit_price_non_negative_chk" CHECK ("unit_price" >= 0),
  ADD CONSTRAINT "document_item_subtotal_non_negative_chk" CHECK ("subtotal" >= 0),
  ADD CONSTRAINT "document_item_tax_amount_non_negative_chk" CHECK ("tax_amount" IS NULL OR "tax_amount" >= 0);

-- S4: pagos, saldos a favor y sus aplicaciones siempre con monto positivo.
ALTER TABLE "document_payment"
  ADD CONSTRAINT "document_payment_amount_positive_chk" CHECK ("amount" > 0);

ALTER TABLE "customer_credit"
  ADD CONSTRAINT "customer_credit_amount_positive_chk" CHECK ("amount" > 0);

ALTER TABLE "supplier_credit"
  ADD CONSTRAINT "supplier_credit_amount_positive_chk" CHECK ("amount" > 0);

ALTER TABLE "customer_credit_application"
  ADD CONSTRAINT "customer_credit_application_amount_positive_chk" CHECK ("amount" > 0);

ALTER TABLE "supplier_credit_application"
  ADD CONSTRAINT "supplier_credit_application_amount_positive_chk" CHECK ("amount" > 0);

-- S5: documentos sin plata negativa; IVA vacío (CM/POS sin IVA) es válido.
ALTER TABLE "document"
  ADD CONSTRAINT "document_total_non_negative_chk" CHECK ("total" >= 0),
  ADD CONSTRAINT "document_tax_total_non_negative_chk" CHECK ("tax_total" IS NULL OR "tax_total" >= 0);

-- S6: precios y costos del producto sin negativos; el precio mínimo no supera el de venta.
ALTER TABLE "product"
  ADD CONSTRAINT "product_sale_price_non_negative_chk" CHECK ("sale_price" >= 0),
  ADD CONSTRAINT "product_min_sale_price_non_negative_chk" CHECK ("min_sale_price" >= 0),
  ADD CONSTRAINT "product_avg_cost_non_negative_chk" CHECK ("avg_cost" >= 0),
  ADD CONSTRAINT "product_last_cost_non_negative_chk" CHECK ("last_cost" >= 0),
  ADD CONSTRAINT "product_min_sale_price_max_chk" CHECK ("min_sale_price" <= "sale_price");

-- S7: cupo de crédito sin negativos y descuento entre 0 y 100.
ALTER TABLE "customers"
  ADD CONSTRAINT "customers_credit_limit_non_negative_chk" CHECK ("credit_limit" >= 0),
  ADD CONSTRAINT "customers_discount_range_chk" CHECK ("discount" >= 0 AND "discount" <= 100);
