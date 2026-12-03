# Partir DocumentDetailPage.tsx

`frontend/src/features/documents/pages/DocumentDetailPage.tsx` (1.051 líneas) se parte en `features/documents/document-detail/` con cálculos probados, componentes chicos y una tabla de configuración por tipo de documento. Rama `refactor/document-detail-split`. Sin cambios de comportamiento visibles.

## Specs

- S1 — "que podemos jacer con este archivo DocumentDetailPage.tsx? hace muchas cosas y esta muy muy grande!": la página queda como orquestadora chica (carga el documento y arma piezas); cada responsabilidad en su archivo dentro de `document-detail/` (orden de módulo como `pos-checkout/` y `document-form/`).
- S2 — Los cálculos de dinero y columnas de la página (subtotal y costo por ítem, total de ítems, saldo a favor aplicado, neto pagado, IVA, columnas de la tabla y celdas del pie) viven en funciones puras con pruebas, escritas antes de mover el resto.
- S3 — "eso se supuede solcuinar cona lgun patron de diseno?" → aprobado ("dale"): tabla de configuración por tipo + composición. Los `if (doc.type === …)` de la grilla de datos y de los botones se reemplazan por una tabla que dice qué secciones/botones muestra cada tipo; cada sección es un componente chico. Los permisos se siguen revisando como hoy.
- S4 — Mismo comportamiento que antes: cada tipo (CM, CMO, DVC, EAI, SAJ, T, PV, REM, POS, POSO, COT, DVV) muestra los mismos datos, columnas, totales y botones; verificado con comparación de lógica y en el navegador.

## Tasks

- T1 — S2 — inline (lógica de dinero) — `document-detail.rules.ts` + pruebas; pruebas de `calculateItemSubtotal`/`calculateItemUnitCost` — commit: b863d89
- T2 — S1, S4 — react-code-crafter — hook `useDocumentActions` + componentes, sin cambiar lógica — commit: 1dbdbf8
- T3 — S3, S4 — react-code-crafter — tabla de configuración por tipo para la grilla y los botones — commit: (este commit)
- T4 — S4 — inline — verificación: comparación de lógica main vs rama y navegador con un documento de cada tipo — commit: (este commit, evidencia)

## Log

- L1 (2026-12-03, dueño): "que podemos jacer con este archivo DocumentDetailPage.tsx?  hace muchas cosas y esta muy muy grande!"
- L2 (dueño): "no etnedi lo ultimo" → se explicó opción A (mover los `if` tal cual) vs B (tabla por tipo).
- L3 (dueño): "eso se supuede solcuinar cona lgun patron de diseno?" → se explicó tabla de configuración (table-driven) vs Strategy; recomendación: tabla + composición (Strategy repetiría encabezado/tabla/botones en 13 tipos).
- L4 (dueño): "dale" — aprueba el plan: 1) cálculos con pruebas, 2) partir sin cambiar nada, 3) `if` → tabla en commit aparte, 4) verificación por tipo en navegador.
- L5: hallazgo — `calculateItemSubtotal`/`calculateItemUnitCost` (documents.rules.ts) no tienen pruebas; entran en T1.
- L6: T2 — mutaciones renombradas a `confirmCurrentDocument`/`voidCurrentDocument`/`deleteCurrentDocument`/`duplicateCurrentDocument`/`printCurrentDocument` (el writer había puesto `voidIt`/`deleteIt`, nombres vagos). Hallazgo previo en backend: duplicar CM falla por falta de `receiverId` en la validación (fuera de alcance; se reporta al dueño).
