# Refactor: consultas legibles en los services del backend

Refactor sin cambio de comportamiento de las consultas de `backend/src/**/*.service.ts`, en 4 etapas con un PR cada una.
Rama `refactor/service-queries`. Cada etapa se planea en detalle (archivos, líneas, antes/después, pruebas, riesgos) y arranca solo con el "dale" del dueño.

## Specs

- **S1** — Pedido del dueño: "necesio que reafctoricemos el service de todos los momuldos eimpre que haya cabnida, lo que quiero refactrorizaar es que las consultas  sean faciles de leer y esta bien implementadas, que veo que algunas tiene muchas cosas y se difciultdad su lectura".
- **S2** — Es refactorización: respuestas de la API, contratos (`backend/src/contracts/`), mensajes de error y datos guardados quedan iguales. Las pruebas existentes no cambian lo que verifican (solo pueden cambiar cómo simulan Prisma).
- **S3** — Etapa 1 (aprobada, L6): extensión de Prisma `findPage`.
  - Nuevo `backend/src/prisma/pagination.extension.ts`: `findPage(args, { page, limit })` para todas las tablas; recibe `where`/`select`/`include`/`orderBy` sin `skip`/`take`; hace `findMany` con `skip = (page-1)*limit`, `take = limit` y `count` con el mismo `where`, en un `$transaction`; devuelve `{ items, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } }`. Tipos del resultado iguales a los de `findMany` con esos args.
  - Sin prueba propia de `findPage` (L8: la paginación no corrompe datos, no cumple el hábito 7).
  - `backend/src/prisma/prisma.service.ts`: se agrega solo `readonly paginated = this.$extends(paginationExtension);` (opción A: el resto de `this.prisma.xxx` no cambia).
  - Grupo A (página + total): `credits.service.ts` `findCustomers` :174 y `findSuppliers` :213 (se borra `buildMeta` :103); `customer-payments.service.ts` `findAll` :789; `supplier-payments.service.ts` `findAll` :556; `excesses.service.ts` `findAll` ramas cliente :114 y proveedor :144; `documents-query.service.ts` `findPendingOfficialPurchases` :259.
  - Grupo B (con consultas extra, decisión L5 "la 1": se aplica igual): `accounts-receivable.service.ts` `findAll` :228 (aggregate de totales); `accounts-payable.service.ts` `findAll` :189 (aggregate); `documents-query.service.ts` `findAll` :173 (`draftCount`, `confirmedCount`); `products.service.ts` `findAll` :40 (`activeCount`, `inStockCount`); `third-parties.service.ts` `findAll` :66 (`customerCount`, `supplierCount`); `inventory-cases.service.ts` `findAll` :98 (`openCount`, `closedThisMonth`, `avgDaysToClose`). Revertido en T1c (L11): siguen con un solo `this.prisma.$transaction([...])` como antes del refactor; `findPage` queda solo en el grupo A.
  - No se tocan: `accounts-receivable.findClients`, `accounts-payable.findSuppliers`, `official-ledger.findAll` (SQL directo, etapa 3); `auth.service.ts`; `main.ts`; filtros, `include`/`select` (etapa 2).
- **S4** — Etapa 2 (plan pendiente): listados — `select` repetidos a constantes, `include` largos a constantes, filtros con ternarios a funciones con nombre.
- **S5** — Etapa 3 (plan pendiente): SQL directo de cartera (`findClients`, `findSuppliers`, `reports`, `official-ledger`) legible; `groupBy` de Prisma no alcanza (no resta sumas en `having`, no hace mínimo condicional, no ordena por calculados, no cuenta grupos).
- **S6** — Etapa 4 (plan pendiente): métodos de 100+ líneas de `customer-payments`, `supplier-payments`, `documents`, `document-void` partidos en pasos con nombre sin cambiar el orden de escrituras ni los `FOR UPDATE`; invariante BinStock/Inventory intacto. Inserts en loop: "Solo inserts simples" → `createMany` donde no se usan los IDs después; los updates quedan en loop.

- **S7** — Etapa A1 (aprobada L16; la parte de tipos y fechas del listado quedó reemplazada por L17: sin `types`, sin `dateFrom`/`dateTo`, sin `getRequestedTypes` ni `buildDocumentDateFilter`; `NAME_REF` quedó `ID_AND_NAME`): `documents-query.service.ts` contra el checklist "Métodos legibles", exactamente como se mostró al dueño:
  - `findAll` → `findDocuments`: queda en 3 pasos; privados `buildDocumentListFilter` y `findTypesVisibleToUser` (con el comentario de la regla de tipos); arriba del archivo `NAME_REF`, `LIST_INCLUDE`, `parseRequestedTypes(type, types)` (`types` manda sobre `type`, con `if`/`return`) y `buildDocumentDateFilter(dateFrom, dateTo)` (misma semántica: `new Date(...)` en `gte`/`lte`, `{}` sin fechas; NO usar `buildDateColumnRange`). `(doc)` → `(document)`, `(t)` → `(documentType)`. Llamador `documents.controller.ts:51`.
  - `findPendingOfficialPurchases`: `select` a `PENDING_PURCHASE_SELECT` (con `thirdParty: NAME_REF`); `date: buildDateColumnRange(dateFrom, dateTo)` sin el `(dateFrom || dateTo) &&`. Nombre igual.
  - `findOne` → `findDocumentDetail`, `findOneForUser` → `findDocumentDetailForUser`. Llamadores: `documents.controller.ts:78`, `documents.service.ts:446,518`, `document-void.service.ts:412`, specs.
  - `getDocumentForPrint` → `findConfirmedDocumentForPrint`; chequeo de confirmado a `assertDocumentIsConfirmed(document)` arriba del archivo, mismo mensaje. Llamador `print/document-print.service.ts:26`, specs.
  - `findAvailableCustomerCredits`: `select` a `AVAILABLE_CREDIT_SELECT`. Nombre igual.
  - No se toca: el 404 repetido, la paginación, la semántica de fechas del listado.
  - Prueba nueva (permiso): un usuario que pide un tipo fuera de su rol recibe lista vacía (el `where` lleva `type: { in: [] }`), sin error.

## Tasks

| ID | Specs | Ruta | Commit |
|---|---|---|---|
| T1 | S2, S3 | nestjs-code-crafter | 4843102 |
| T1b | L9 | nestjs-code-crafter, commit aparte | (este commit) |
| T1c | L11 | nestjs-code-crafter | (este commit) |
| T1d | L13 | nestjs-code-crafter | 6655d3a |
| T2 | S2, S4 | reemplazada por S7+ (criterio de 9 puntos) | — |
| TA1 | S2, S7 | nestjs-code-crafter | 5be639a |
| TA2 | L17 | inline | (este commit) |
| T3 | S2, S5 | plan pendiente de aprobación | |
| T4 | S2, S6 | plan pendiente de aprobación | |

## Log

- **L1** — "necesio que reafctoricemos el service de todos los momuldos eimpre que haya cabnida, lo que quiero refactrorizaar es que las consultas  sean faciles de leer y esta bien implementadas, que veo que algunas tiene muchas cosas y se difciultdad su lectura"
- **L2** — Alcance "Las 4 etapas"; escrituras N+1 "Solo inserts simples".
- **L3** — Dueño: "porque no me lo pasate a mi primero, que se lo que se iba a ahcer, como se iba a hcer donde se ia haer, arrancate de una con la implementacion" y "el plan que me estas dando ultimante no me gusta como esta quedando das por obvia muchas cosas que no no asi! necestio mas especificidad". Primer borrador descartado (git stash). Regla: plan concreto por etapa y "dale" explícito.
- **L4** — Paginación: "Extensión findPage (Recomendado)"; opción A (`this.prisma.paginated`, no reemplazar el cliente global).
- **L5** — Grupo B: "la 1" (aplicar `findPage` también en los 6 listados con consultas extra). Etapa 1 solo paginación: "es mejor asi para no staruar".
- **L6** — Etapa 1 aprobada: "Dale".
- **L7** — T1 implementado (sin commit): 963/963 jest (91 suites), `tsc` ok, build ok. Comparación contra la base real: 28 respuestas de los 13 listados (pág. 1, pág. 2, filtro, pág. 999) antes vs después, 28/28 idénticas byte a byte. Mutaciones en `findPage` (skip, count sin where, floor en totalPages): las 3 detectadas. Archivo extra no planeado: `backend/src/prisma/pagination.fixtures.ts` (helper de pruebas).
- **L8** — Dueño sobre la prueba de `findPage`: "saca eso porque ralemtne no aporta nada, no estas entenido la regla de criticidad" → `pagination.extension.spec.ts` borrado (la paginación no corrompe datos: no cumple "cuesta caro"). Sobre el helper de pruebas: "no gabiamos quedao pues en el imanral" → borrar `pagination.fixtures.ts`; las specs simulan `paginated.<modelo>.findPage` directo, las aserciones de filtro/orden pasan de `findMany` a `findPage`, y las de `skip`/`take` se borran.
- **L9** — Dueño: "sacalas" — borrar 13 pruebas que no cumplen el hábito 7 (orden, búsqueda, armado de datos), commit aparte: AP "el listado ordena por último movimiento", "el estado de cuenta ordena por último movimiento", "sin fechas no agrega filtro de document"; AR "ordena por último movimiento (venta o abono)", "el estado de cuenta ordena por último movimiento"; inventory-cases "aplica los filtros, pagina y ordena", "sin filtros no restringe nada", "arma cada fila con marca, ajuste…"; credits "busca por nombre O documento"; third-parties find-all "busca por nombre, documento y marca" (archivo entero); excesses las 3 del prefijo EXC.
- **L10** — Review nativa del commit 4843102 (lentes resilience, readability, reliability): aprobada y cerrada. Hallazgos no bloqueantes: (1) grupo B usa más conexiones por pedido (products hasta 4) al pasar de un `$transaction` a `Promise.all`; (2) `findPage` quedó sin prueba (decisión L8); (3) el tipo de `findPage` no prohíbe `distinct`/`cursor`, que el `count` ignoraría; (4) mocks sobrantes (`findMany`/`count`/`$transaction`) en specs de CxP/CxC; (5) este documento decía que existía la prueba de `findPage` (corregido). También se borraron (L8, con aval del orquestador) las 2 pruebas de excesses "el count usa el mismo where que las filas".
- **L11** — Dueño: "nahhhhhh, si porfa" → volver los 6 listados del grupo B a como estaban antes del refactor (un solo `$transaction`, una conexión por pedido); `findPage` queda solo en los 7 del grupo A. Motivo: en el grupo B `Promise.all` ocupaba hasta 4 de las 10 conexiones del pool de `pg` por pedido.
- **L12** — T1c hecho: los 5 services completos idénticos a b859bd3; en `documents-query` solo `findAll` revertido. 945/945 jest, `tsc` ok, 28/28 respuestas idénticas contra la base real.
- **L13** — Judgment Day sobre b859bd3..ca92979: APPROVED, sin hallazgos graves. Dueño mantuvo el borrado de pruebas y cambió el hábito 7 (commit 2479710). Balance de `findPage`: −33 líneas en 7 listados, +65 de extensión, dos formas de paginar. Dueño: "vale" → deshacer `findPage` (extensión, línea en `PrismaService`, 7 listados vuelven a b859bd3, nota de `backend/CLAUDE.md`). Se mantienen las pruebas borradas y la regla nueva. La mejora real de lectura está en las etapas 2-4.
- **L17** — 2026-12-11. Dueño cuestionó `if (type) return [type]` y el armado del filtro. Hallazgos verificados: el frontend nunca pide más de un tipo; `types` lo manda solo `DocumentsPage.tsx:68` con los tipos del rol, redundante desde f98c821 (2026-09-09, el backend ya filtra por rol); las reglas de visibilidad front/back son idénticas (14 tipos, mismos permisos y prefijos); `dateFrom`/`dateTo` del listado no los manda ningún llamador (solo `getDocuments` en Operaciones y preventas pendientes); `thirdPartyId` lo usa la nueva venta. Dueño: "no hay niugna api externa de momento". Decisión: PR aparte de contrato front+back que saca `types` y el filtro de fechas del listado; `type` queda como único filtro de tipo.
- **L16** — Dueño sobre el nombre: "porque no solo se llama findcouemnts?" → `findDocuments`. Pidió ver antes/después de cada punto; plan S7 mostrado completo. Aprobación: "vamos aasi!" (con la prueba nueva de permisos).
- **L15** — 2026-12-11, etapa 2 replanteada. Dueño sobre el mapa de constantes/includes: "es que mira ese metodo dificla de leer, no tinee estrucutra, hace mil cosas y este tipo de cosas no esta en el plan, a eso me refeiea con la refactorizacion" y "tambine ttiene trnarios muy anidado osea no se que creiterio tienes". Criterio acordado de 9 puntos (más uno del dueño: "que el nombre del meotodo sea muyy diciente y que entienda que hace con solo leerlo"), escrito en `backend/CLAUDE.md` → Conventions → "Métodos legibles". Dueño: "asi esta bien!". Siguiente: mapa de todos los services contra los 9 puntos, antes de tocar código. Rama `refactor/service-readability`.
- **L14** — T1d verificado: services y `prisma/` idénticos byte a byte a b859bd3 (`git diff --stat` vacío), 945/945 jest, `tsc` ok, 28/28 respuestas idénticas contra la base real. Review nativa de 4843102..6655d3a (lente reliability): aprobada; sugerencia sin acción: la paginación no tiene pruebas, por decisión del dueño (hábito 7).
