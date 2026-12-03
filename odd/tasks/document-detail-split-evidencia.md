# Evidencia — Partir DocumentDetailPage.tsx

## T1 — cálculos de dinero y columnas (S2)

RED: `document-detail.rules.test.ts` falló con "Cannot find module './document-detail.rules'" antes de crear el módulo. GREEN: 20/20.

Conteos: vitest 44 archivos / 301 tests; `tsc -b --noEmit` sin errores.

| Mutación | Resultado | Prueba que la atrapó |
|---|---|---|
| M1 neto sin `Math.max(…, 0)` (puede quedar negativo) | DETECTADA | calculateNetPaid › nunca baja de 0 |
| M2 total sin `Number()` en la suma | Equivalente (calculateItemSubtotal ya devuelve número) → reemplazada por M2b | — |
| M2b `calculateItemSubtotal` sin `Number(item.subtotal)` (concatena texto) | DETECTADA | calculateItemsTotal › suma los subtotales como números aunque lleguen como texto |
| M3 saldo aplicado sin `Number()` | DETECTADA | calculateCreditsApplied › suma los montos |
| M4 IVA en todos los tipos | DETECTADA | calculateTaxTotal › los demás tipos dan 0 |
| M5 pie desalineado en PV/REM | DETECTADA | getFooterSkipColumns |
| M6 SAJ/T sin costo promedio en subtotal | DETECTADA (2) | calculateItemSubtotal / calculateItemsTotal en traslados |
| M7 ventas con costo en vez de precio | DETECTADA | calculateItemUnitCost › en ventas usa el precio |

Todas restauradas (`cmp` contra copia y `git diff` sin cambios en esos archivos).

Navegador (base de desarrollo): POS-000080 (total $50.000, saldo aplicado −$50.000, pagado $0), T-000038 (columna Observaciones, costo promedio), PV-000022 (Liberado/Convertido/Pendiente 1/2/0, total $149.700): iguales a antes.
