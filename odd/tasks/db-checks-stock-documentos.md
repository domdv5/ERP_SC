# CHECKs de base para stock, kardex, documentos, productos y clientes

Una migración que agrega CHECKs donde hoy la base no protege nada (tesorería ya tiene 23). Rama `chore/db-checks-stock-documents` desde `main` (8be4130). Medido contra la base de desarrollo el 2026-12-03: 0 filas violan las 7 reglas. Aplicar con el workaround manual de `backend/CLAUDE.md`; nunca `migrate reset` ni `db push --force-reset`.

## Specs

- S1 — Alta: stock nunca negativo — `inventory.quantity >= 0` y `bin_stock.quantity >= 0` (bin_stock tiene 8 filas en 0: el 0 es válido).
- S2 — Alta: kardex cuadra — `inventory_movements.new_stock = previous_stock + quantity` (378 filas cumplen; quantity lleva signo).
- S3 — Alta: ítems — `document_item.quantity > 0`, `released_quantity >= 0`, `converted_quantity >= 0`, `released_quantity + converted_quantity <= quantity`.
- S4 — Alta: montos positivos — `document_payment.amount > 0`; `customer_credit.amount > 0`, `supplier_credit.amount > 0`; `customer_credit_application.amount > 0`, `supplier_credit_application.amount > 0`.
- S5 — Media: documentos sin plata negativa — `document.total >= 0`, `document.tax_total IS NULL OR tax_total >= 0`; ítem: `unit_cost >= 0`, `unit_price >= 0`, `subtotal >= 0`, `tax_amount IS NULL OR tax_amount >= 0`. El IVA vacío (CM/POS) es válido: "pero ese del iva amyor a 0 como se comporta en una compra normal donde no lo hay?" → se escribe `IS NULL OR >= 0`.
- S6 — Media: producto — `sale_price >= 0`, `min_sale_price >= 0`, `avg_cost >= 0`, `last_cost >= 0`, `min_sale_price <= sale_price`.
- S7 — Media: cliente — `customers.credit_limit >= 0`, `customers.discount` entre 0 y 100.
- S8 — Fuera de alcance (decidido): invariante BinStock = Inventory por trigger (Safety Rule, complejidad y bloqueos; se propone auditoría periódica aparte) y "confirmado/anulado ⇒ quién y cuándo" (31 documentos viejos lo violan).
- S9 — Verificación: antes de migrar, re-medir que 0 filas violen; `prisma migrate deploy` local OK; `prisma generate`; jest completo; `tsc --noEmit`; en la base, un INSERT/UPDATE malo por regla es rechazado con el nombre del CHECK (dentro de una transacción con ROLLBACK). `backend/CLAUDE.md` con una línea sobre los CHECKs nuevos. Los nombres siguen el patrón existente `<tabla>_<regla>_chk`.

## Tasks

- T1 — S1-S7, S9 — prisma-db-architect — migración + verificación — commit: (este commit)
- T2 — S1-S9 — gentle-ai-verify — verificación independiente (Risk: item 1) — commit: n/a

## Log

- L1 (dueño): "que otros check a nivel de base de datos nos ahce falta? que protegan y que relamente aoprten"
- L2: propuesta de 7 CHECKs (4 alta, 3 media) medidos con 0 violaciones; no recomendado trigger BinStock=Inventory ni quién/cuándo en confirmados.
- L3 (dueño): "pero ese del iva amyor a 0 como se comporta en una compra normal donde no lo hay?" → IVA vacío en CM/POS (71/67 documentos NULL), CHECK `IS NULL OR >= 0`.
- L4 (dueño): "dale".
- L5 (T1): migración 20261203120000_stock_documents_checks aplicada en local: 25 CHECKs (23 → 48), 0 filas violaban antes, cada CHECK rechazado en transacción con ROLLBACK (md5 de 12 tablas igual antes/después), casos válidos (IVA NULL, bin_stock 0, cupo/descuento NULL) pasan. tsc OK; jest 936/937: la falla es `route-access.spec.ts` por un `TestModule` ajeno (backend/src/test/ creado 12:39:55 + import en app.module.ts, sin commitear, no es de esta tarea; no se incluye). Hallazgos de código que ahora darían 500: DVC/DVV con total < 0.5 crea saldo a favor de 0 (dvc-effect.strategy.ts:72, dvv-effect.strategy.ts:91); `calculateAvgCostAfterVoid` puede redondear a −0.0001; nada valida `minSalePrice <= salePrice` en productos. Pendiente decisión del dueño.
