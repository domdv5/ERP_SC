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

- S10 — Devolución DVC/DVV con total que redondea a $0: "No crear saldo a favor si es $0" — la devolución se confirma normal (mueve stock) y no genera saldo a favor.
- S11 — Costo promedio al anular compra: "Sí, nunca menor a 0" — si el cálculo da un negativo mínimo por redondeo, se guarda 0.
- S12 — Producto: "Sí, 400 con mensaje claro" — al crear/editar, `minSalePrice > salePrice` → 400 "El precio mínimo no puede ser mayor que el precio de venta".
- S13 — PrismaExceptionFilter (Safety Rule, confirmada por el dueño): "Sí, 400 genérico en español" — una violación de CHECK responde 400 "La operación dejaría datos inválidos" en vez de 500.

- S14 — Avisos de Judgment Day y revisión nativa (dueño: "dale"): (a) pruebas de DVC/DVV de $0 que fijen que el stock se mueve igual y que anular esa devolución sin saldo a favor funciona (JD-A-001, JD-B-001); (b) el filtro sigue respondiendo 400 al usuario pero registra la violación de CHECK como error e incluye el nombre del CHECK (JD-B-002, R4-002); (c) la prueba de consulta SQL directa usa la forma real de Prisma 7 (P2010 con `meta.driverAdapterError.cause.code`) y se quita la rama `meta.code` si nunca se produce (JD-A-002); (d) corregir el comentario de la prueba de costo promedio (JD-A-003, JD-B-003); (e) `backend/CLAUDE.md` sin "primer y único CHECK" y con la forma real del error (JD-B-005, JD-A-002); (f) `calculateAvgCostAfterVoid` deja un aviso en el log cuando el negativo es mayor que el redondeo (< −0.0001) antes de guardar 0 (R3/R4-003).

## Tasks

- T1 — S1-S7, S9 — prisma-db-architect — migración + verificación — commit: 26203a0
- T3 — S10-S13 — nestjs-code-crafter — arreglos de código que destaparon los CHECKs — commit: 4a05292
- T4 — S14 — nestjs-code-crafter — avisos de Judgment Day — commit: (este commit)
- T2 — S1-S13 — gentle-ai-verify — verificación independiente (Risk: item 1) — commit: n/a — S1-S13 pasan, sin bloqueantes

## Log

- L1 (dueño): "que otros check a nivel de base de datos nos ahce falta? que protegan y que relamente aoprten"
- L2: propuesta de 7 CHECKs (4 alta, 3 media) medidos con 0 violaciones; no recomendado trigger BinStock=Inventory ni quién/cuándo en confirmados.
- L3 (dueño): "pero ese del iva amyor a 0 como se comporta en una compra normal donde no lo hay?" → IVA vacío en CM/POS (71/67 documentos NULL), CHECK `IS NULL OR >= 0`.
- L4 (dueño): "dale".
- L5 (T1): migración 20261203120000_stock_documents_checks aplicada en local: 25 CHECKs (23 → 48), 0 filas violaban antes, cada CHECK rechazado en transacción con ROLLBACK (md5 de 12 tablas igual antes/después), casos válidos (IVA NULL, bin_stock 0, cupo/descuento NULL) pasan. tsc OK; jest 936/937: la falla es `route-access.spec.ts` por un `TestModule` ajeno (backend/src/test/ creado 12:39:55 + import en app.module.ts, sin commitear, no es de esta tarea; no se incluye). Hallazgos de código que ahora darían 500: DVC/DVV con total < 0.5 crea saldo a favor de 0 (dvc-effect.strategy.ts:72, dvv-effect.strategy.ts:91); `calculateAvgCostAfterVoid` puede redondear a −0.0001; nada valida `minSalePrice <= salePrice` en productos. Pendiente decisión del dueño.
- L6 (dueño, respuestas): devolución $0 → "No crear saldo a favor si es $0 (Recomendado)"; costo promedio → "Sí, nunca menor a 0 (Recomendado)"; precio mínimo → "Sí, 400 con mensaje claro (Recomendado)"; error 500 → "Sí, 400 genérico en español (Recomendado)" (confirma tocar PrismaExceptionFilter).
- L7 (T3): writer implementó S10-S13 con pruebas y mutaciones (950 tests). Revisión del parent: el clamp de S11 usaba `Math.round(x*10000)/10000 < 0`, que en JS da `-0` para −0.00005 (`Math.round(-0.5) === -0`) y dejaba pasar justo el caso hallado (Postgres lo guarda como −0.0001 y el CHECK lo rechaza). RED con prueba del caso exacto (2 unidades a $0 + compra 1 a $1000 → anular = −0.00005), fix `Math.max(avgCost, 0)`, GREEN: jest 90/951, tsc OK. TestModule ajeno borrado por pedido del dueño ("borralo").
- L8 (base real, app): DVV-000029 con precio $0 confirmó sin saldo a favor y movió stock (2 u a costo 0); CM-000076 (1 a $1000) dejó promedio 333.3333 y al anularla volvió a 0.0000 sin error; PATCH /products con mínimo > venta, solo venta por debajo del mínimo guardado o ambos mal → 400 "El precio mínimo no puede ser mayor que el precio de venta"; válido → 200. S13 no alcanzable desde la app (todas las rutas ya validan antes); se probó con el error real de Prisma (P2039 + 23514) en transacción y con pruebas.
- L9 (T2, gentle-ai-verify): S1-S13 pasan, sin bloqueantes. 25 CHECKs en la base con 0 violaciones; schema.prisma sin cambios, sin triggers, sin tocar mutación de BinStock/Inventory; filtro: solo cambia la rama de CHECK, P2002/P2025/P2003/P2007/500/ValidationError idénticos. Ninguna escritura de flujo normal viola un CHECK (DTOs con @IsPositive/@Min). No bloqueantes: rechazos con ROLLBACK no re-ejecutados por el verificador (evidencia L5/L8); si algún día hay descuento a nivel de documento, revisar `document.total >= 0`; `update` de producto con precio `null` toma el guardado. jest 90/951, tsc OK.
- L10: Judgment Day sobre 80c0e16 — 2 jueces, 0 graves → APPROVED (jest 90/951, tsc OK). Revisión nativa review-62d7b8da585c310f aprobada con 10 avisos informativos. Dueño sobre corregir los avisos antes del PR: "dale".
- L11 (T4): S14 hecho. Pruebas nuevas: DVC/DVV de $0 con ítems reales mueven stock y no crean saldo; anular DVC/DVV sin saldo devuelve el stock; filtro registra error con el nombre del CHECK (respuesta 400 igual); P2010 con la forma real de Prisma 7.10 (rama `meta.code` quitada, inalcanzable); aviso en log si el costo promedio < −0.0001. 8 mutaciones detectadas. jest 90/960, tsc OK. Sin bugs de producción encontrados.
