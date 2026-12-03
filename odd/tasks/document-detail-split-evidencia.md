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

## T2 — partir en hook y componentes (S1, S4)

- Página: 1.020 → 66 líneas. vitest 44/301, `tsc` OK, prettier OK, `architecture.test.ts` OK.
- Comparación estática página vieja vs archivos nuevos: literales de texto/clases 288 → 290 (0 faltan; sobran `draft`/`confirmed` por calcular el estado en dos componentes), texto JSX 0 faltan, permisos 5/5, toasts 9/9, navigate 9/9 (solo formato). Las 3 condiciones `doc.type === 'POS'|'COT'|'DVV'` "faltantes" quedaron como `return null` con `!==` (misma condición negada).
- Comparación en pantalla antes/después (git stash): 36 documentos (3 por tipo: CM, CMO, DVC, EAI, SAJ, T, PV, REM, POS, POSO, COT, DVV) — texto y botones IDÉNTICOS, 0 errores.
- Acciones con el hook nuevo: imprimir (abre PDF), confirmar y anular (EAI-000031), eliminar borrador (PV-000023), 409 sin lista de faltantes → aviso (igual que antes).
- Hallazgo previo (backend, no lo causa este cambio): duplicar una CM siempre falla con 400 "La compra requiere indicar quién recibió la mercancía" — `document-conversion.service.ts` valida con `validateCreateDto` sin `receiverId`.

## T3 — tabla de configuración por tipo (S3, S4)

- `document-detail.constants.ts`: `DOCUMENT_DETAIL_BY_TYPE: Record<DocumentType, DocumentDetailConfig>` (partyLabel, metaSections en orden, canDuplicate, editsInCheckout); 9 secciones en `components/meta-sections/`. Estados y permisos siguen como antes.
- vitest 44/301, `tsc` OK, prettier OK.

## T4 — verificación (S4)

- Pantalla antes (página original, T1) vs después de T3: 36 documentos, 3 por cada uno de los 12 tipos con datos (CM, CMO, DVC, EAI, SAJ, T, PV, REM, POS, POSO, COT, DVV): texto y botones IDÉNTICOS, 0 errores.
- RMDVC y PE: sin documentos en la base de desarrollo; su fila usa el mismo comportamiento por defecto que tenían (Tercero, pagos + bodega), verificado leyendo las condiciones originales.
