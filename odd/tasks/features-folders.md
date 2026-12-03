# Frontend organizado por módulos (features/)

Reorganizar frontend/src en una carpeta por módulo de negocio, como los módulos de Nest. Solo mover archivos y ajustar imports: sin cambios de lógica, textos ni rutas.
Un PR por fase; la prueba `src/architecture.test.ts` controla los límites.

## Specs

- S1: carpeta `frontend/src/features/` (nombre elegido por el dueño: "dejemoslo en features").
- S2: cada módulo tiene su carpeta con todo lo suyo: `api.ts` (antes services/X.service.ts), `types.ts` (antes types/X.types.ts), `pages/`, `components/`, `hooks/`, reglas propias y sus pruebas al lado, e `index.ts` con lo que otros pueden usar.
- S3: regla de límites: de otro módulo solo se importa su `index.ts` (`@/features/X`); el router puede además cargar `@/features/X/pages/*` (carga diferida). Lo controla `src/architecture.test.ts`.
- S4: lo común a varios módulos va a `components/shared/` o `lib/`; `components/layout`, `router`, `stores`, `config` quedan donde están.
- S5: regla escrita en frontend/CLAUDE.md (todo módulo nuevo nace en features/).
- S6: sin cambios de comportamiento: tsc, vitest y build pasan; las pantallas se ven igual.
- S7: estándar único para TODOS los módulos (pedido: "quiero que mires cada unoooooo a nivel profundo y que tenga consitencias todosssss"):
  - Raíz: `api.ts`, `types.ts` (solo tipos, nada en tiempo de ejecución), `index.ts`; `<módulo>.constants.ts` (mapas de etiquetas, colores, opciones, motivos), `<módulo>.rules.ts`/`<tema>.rules.ts` (reglas y cálculos), `<módulo>.utils.ts` (ayudas sin regla). `api.ts`/`types.ts` solo si el módulo tiene API/tipos propios (no se crean vacíos).
  - `pages/`: solo pantallas de ruta; una página no declara componentes, constantes de más de 3 entradas ni funciones con lógica (van a `components/`, `.constants.ts`, `.rules.ts`/`.utils.ts`).
  - `components/`: un componente exportado por archivo; ayudas privadas chicas de ese componente pueden quedarse en su archivo.
  - `hooks/`: custom hooks del módulo.
  - `form/`: SIEMPRE que el módulo tenga un formulario: el componente del formulario (si no es una página), `<nombre>-form.schema.ts` (el schema nunca dentro del componente/página), `<nombre>-form.utils.ts` (valores iniciales/mapeos), y `use<Nombre>Form.ts` cuando el formulario maneja estado propio además de registrar y enviar (listas, toggles, cálculos).
  - Sub-carpeta por pantalla grande (documents/pos-checkout, documents/document-form) con el mismo orden adentro.
  - Nombres: archivos no-componente con guiones y sufijo; identificadores sin abreviaturas (regla del CLAUDE.md raíz).

## Tasks

- T1 (S1-S6): PR 1: prueba de arquitectura + regla en CLAUDE.md + Recibos (customer-payments) y Egresos (supplier-payments). Route: arch test inline; mover con react-code-crafter. Commit: c99a4ca, 1e86dc8
- T2 (S2-S4, S6): fase 2: auth, users, stock-lookup, official-ledger, official-purchases, products, credits, excesses (coming-soon borrado). Commit: b52be82
- T3 (S2-S4, S6): fase 3: accounts-receivable, accounts-payable, third-parties, warehouses, reports, inventory-cases. Commit: 7ab722c
- T4 (S2-S4, S6): fase 4: documents. Commit: 882fa57
- T6 (S2-S4, S6): reorden interno de documents (L9). Commit: 8fd5c96
- T7 (S2-S4, S6): convención de nombres + form/ (L10). Commit: c5ea017
- T8 (S7): auditoría profunda + aplicar el estándar en los 17 módulos (solo mover/extraer). Commit: (este commit)
- T9 (S7): componentes repetidos → compartidos (FormField/FormInput/FormSelect, ConfirmDialog, StatusBadge). Commit: (este commit)
- T10 (S7): corregir informativos del Judgment Day 2 + clasificación rules/utils + encabezados de tabla a constants. Commit: (este commit)
- T5 (S2-S6): fase 5: limpieza (services/ y types/ borrados; hooks/ solo compartidos). Commit: ca36d12

## Log

- L1: "otra cosa que quiiero rpeguntar que framewrok me da como la estrcrutra d enest en front? es que actualemnte es como el mas dificl de escalar digho yo porque no hay como un oprden en las cosas" → se recomendó carpetas por módulo en React (no Angular ni Next.js).
- L2: plan de 5 PRs aprobado: "dejemoslo en features, dale de una".
- L3: decisión: el router importa páginas directo (`@/features/X/pages/*`) para no romper la carga diferida que tendría si todo pasara por index.ts.
- L4: "dejemos para mergear al final de todo, no cada commir te parece?" → todas las fases en la misma rama `refactor/features-payments`, un commit por fase, un solo PR (#128), merge al final.
- L5: "aprovehca y borrar coming sonn que eso ya no estay si hay otro de es indole informalo para dar la opdrden de borrar" → borrada `ComingSoonPage` (nadie la importaba). Búsqueda de archivos sin uso: no hay otros.
- L6: "borralo si nadie la usa, y continua" → borrado `usePermissions` (hooks/usePermission.ts; sin usos) y su mención en frontend/CLAUDE.md. Entra en el commit de la fase 3.
- L7: Verificado al cierre: tsc OK, vitest 276/276, build OK; navegador sin errores en consola en todos los listados y detalles, formularios de Operaciones (T/PV/CM), POS, pistoleo en traslado y formulario de tercero (carga ubicaciones).
- L8: Judgment Day (2 jueces ciegos) sobre 684781f..17dd748: 0 hallazgos graves (CRITICAL/BLOCKER). Informativos: JD-B-001 (software-architect.md con rutas viejas), JD-B-002 y JD-A-002 (rutas viejas en frontend/CLAUDE.md), JD-A-001 (regla de imports del CLAUDE.md contradecía la de features/) → corregidos en docs; JD-A-003 (lib/hooks/shared dependen de algunos index de features; sin ciclos hoy) → queda como mejora futura.
- L9: "dale" (2026-12-02) → reordenar dentro de documents: `pos-checkout/` y `document-form/` con `components/`, `hooks/` y reglas sueltas; separar `pos-checkout.utils.ts` en `pending-items.ts` (raíz: pendientes y faltantes, lo usan detalle y ReleaseItemsDialog) y `pos-checkout/checkout.utils.ts` (cobro); `void-document.utils.ts` junto a `components/VoidDocumentDialog`. Regla en CLAUDE.md: pantalla grande = sub-carpeta con el orden de un módulo. Solo mover. Commit extra en PR #128.
- L10: "si" (2026-12-02) → convención de nombres y carpeta de formulario: archivos no-componente con guiones; sufijos `.schema.ts` (validación de form), `.rules.ts` (reglas de negocio y cálculos), `.utils.ts` (ayudas sin regla de negocio), `.constants.ts`, `.types.ts`; `form/` solo donde el formulario tiene varias piezas propias (Recibos, Egresos); `document-form.schema.ts` entra a `document-form/`. Componentes y hooks sin cambio. Solo renombrar/mover.
- L11: "y en unas si hay carptra form y en otra no???  osea quiero que mires cada unoooooo a nivel profundo y que tenga consitencias todosssssssssssssssssssssssssss" → auditoría de los 202 archivos (gentle-ai-explore); estándar S7; error reconocido: la regla de form/ dependía de cuántos archivos tenía el formulario.
- L12: T8 verificado: tsc OK, vitest 276/276, build OK; comparación de todos los textos de features/ (analizador de TypeScript) antes/después: solo un "es-CO" menos (formatQty duplicada unificada); navegador: 16 listados + detalles, 4 formularios de alta, modales de terceros/productos/usuarios y panel de excedentes sin errores en consola.
- L13: Judgment Day 2 sobre 73583a6: APPROVED (0 graves). 15 informativos (JD-A-001..007, JD-B-001..008) → se corrigen en T10 por consistencia (S7), más `toNumericCredits`/`parseCreditLimitError` de checkout.rules.ts a utils (no son reglas).
- L14: T10 verificado: tsc OK, vitest 276/276, build OK; textos vs 73583a6: solo se quitó la lista duplicada de tipos (PV, REM, POS, COT, DVV, POSO) del detalle, idéntica a SALE_PRICE_TYPES; el resto son literales de tipos movidos. Navegador: listados, detalles, formularios, POS con pistoleo y traslado sin errores. Además 18 encabezados de tabla escritos en páginas pasaron a constants (`<MÓDULO>_..._TABLE_COLUMNS`).
- L15: "dale" → T9. Verificado: tsc OK, vitest 278/278 (+2 de StatusBadge), build OK; 12 capturas antes/después (CxC, CxP y formularios de productos, terceros, usuarios y bodegas a 375 y 1280): 11 idénticas byte a byte, la otra igual a la vista (cambia solo el widget flotante). Única diferencia intencional: ConfirmDialog de documents pasa de p-6 a p-4 sm:p-6 (responsive). CaseStatusPill queda propio (otras clases).
