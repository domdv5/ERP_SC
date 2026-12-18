# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Session Start

**Read this file completely at the start of every session before taking any action.**

## Safety Rules

Do not change without explicit instruction and confirmation first:

- **Auth flow** (`AuthModule`, `JwtAuthGuard`, `PermissionsGuard`, JWT payload shape) — every route in the app depends on the current token contract; a silent change locks out users or opens routes.
- **Prisma schema migrations** — always use the manual workaround in `backend/CLAUDE.md`'s Commands section; never run destructive migration commands (`migrate reset`, `db push --force-reset`).
- **Global bootstrap wiring in `main.ts`** (`ValidationPipe`, `PrismaExceptionFilter`, `ResponseFormatInterceptor`, `APP_GUARD` registrations) — these are cross-cutting; breaking one breaks every endpoint's response shape or auth behavior at once.
- **RBAC seed data** (`roles`, `permissions`, `RolePermission` mappings in seed script) — changing names/keys here desyncs already-issued JWTs (permissions are baked into the token, not re-checked against DB).
- **`BinStock` / `Inventory` invariant** (`SUM(BinStock.quantity WHERE warehouseId=W) === Inventory.quantity WHERE warehouseId=W`) — any stock-mutation code must preserve this; breaking it corrupts reported stock silently.

If a change requires touching any of the above, state clearly what and why, and wait for confirmation before implementing.

**Reglas que se hacen cumplir, no solo se piden** (2026-12-18): lo irreversible (leer los `.env`, `prisma migrate reset`, `git reset --hard`, `git clean`, descartar todo el árbol, push forzado o a `main`, `gh pr merge`) está en `permissions.deny` de `.claude/settings.json`. Claude Code lo aplica solo; Pi no lee ese archivo, así que `.pi/extensions/deny-guard/` aplica esa misma lista. Para bloquear algo nuevo se agrega ahí, una sola vez; Pi solo entiende reglas `Bash(...)` y `Read(...)` con ruta exacta. Si `settings.json` queda roto, deny-guard falla cerrado: bloquea bash y lecturas hasta arreglarlo con edit. Prueba: `node --test .pi/extensions/deny-guard/rules.test.ts` (también corre en CI). Las reglas miran el texto del comando (`sh -c '…'` o un script se les escapan): frenan errores, no reemplazan al CI ni a la regla de rama.

## Code Documentation Conventions

Un comentario es **1 línea**, en español, y solo existe si sin él el lector no entendería qué hacer. Nada de explicar el código — eso ya lo dicen los nombres.

- **Comentar**: solo lo que un lector competente no puede deducir del código — una regla de negocio, un invariante, un workaround puntual a un bug específico. La pregunta es "¿qué necesita saber el que lee esto para no romperlo?", no "¿cómo le explico todo el contexto?".
- **No comentar**: CRUD, getters, destructuring, condicionales obvios, nada que se infiera de nombres/tipos. Ante la duda, no comentar — default es cero comentarios, no default es documentar todo.
- **Largo máximo: 1 línea.** Si de verdad no entra, 2 — nunca más, nunca un bloque. Prohibido: explicar el mecanismo paso a paso, justificar por qué no se usó otro enfoque, ejemplos, o referencias a "antes"/"previamente". Se dice la regla, no la clase sobre la regla.
- Ejemplo real (modelo `Sequence`, consecutivo por documento):
  - ❌ un bloque `///` de 7 líneas explicando qué es un `SEQUENCE` de Postgres, por qué no se usó, aislamiento de transacciones, etc.
  - ✅ `// Consecutivo atómico: INSERT...ON CONFLICT bloquea la fila hasta el COMMIT, sin huecos`
- Antes de agregar un comentario, revisar si ya hay uno cerca diciendo lo mismo — no duplicar.
- Esto es solo sobre comentarios — nunca justifica cambiar lógica, renombrar, o refactorizar de paso.

## Naming Conventions

Identificadores en **inglés simple** (comentarios en español); el dueño del repo lee inglés básico, así que un nombre que haya que traducir está mal elegido.

- **Vocabulario básico**: `findMissingStock`, no `findShortfalls`; `undo`, no `revert`; nada de jerga contable o técnica rebuscada.
- **El verbo dice lo que pasa**: `assert*` solo si lanza error; `find*`/`get*` si devuelve algo sin escribir; `calculate*` si calcula; `is*`/`has*` solo para booleanos.
- **Un concepto, una palabra**: no nombrar lo mismo con verbos distintos en controller y service (`get`/`list`/`find`), ni usar la misma palabra para dos conceptos.
- **Sin abreviaturas ni siglas** de tipo de documento en helpers genéricos (`round2`, `...Cm`); nombres específicos, no genéricos (`generatePdf`, no `generate`).
- Conceptos del negocio también en inglés en tablas, carpetas, archivos, clases y rutas (`supplier_payment` = egreso, `customer_payment` = recibo de caja, decisión del dueño 2026-11-26); los textos que ve el usuario siguen en español. Los valores de enums ya guardados (`efectivo_almacen`…) y los códigos de documento (`POS`, `CM`…) no se traducen.
- Renombrar algo que viaja al frontend (rutas, campos JSON) exige cambiar ambos lados en el mismo PR.
- **Nada de letras sueltas ni nombres vagos** (regla del dueño, 2026-11-26): el parámetro de un `map`/`filter`/`find`/`some`/`reduce` se llama como la cosa que recorre (`allocations.map((allocation) => …)`, no `(a) => …`; índice `index`, no `i`). Una lista de IDs dice de qué tabla son (`customerCreditIds`, `accountReceivableIds`, no `creditIds`/`ids`). Aplica a código nuevo y a todo lo que se toque.

## Botón de volver (regla del dueño, 2026-11-18)

Toda pantalla que necesite volver usa el componente compartido `BackLink` (`frontend/src/components/shared/BackLink.tsx`): franja negra con flecha verde y el texto "Atrás". Nunca un botón o enlace de volver escrito a mano, ni otro texto, color o estilo. `to` para ir a una ruta fija; `onBack` con `useGoBack` cuando hay que volver a la pantalla anterior conservando filtros. Si el diseño cambia, se cambia solo el componente.

## Responsive (regla del dueño, 2026-12-02)

Toda interfaz nueva o tocada debe verse y usarse bien en 375, 768 y 1280px; el detalle y las reglas están en la sección "Responsive" de `frontend/CLAUDE.md`.

## Contrato front/back

Las respuestas de la API que ya tienen contrato se describen en `backend/src/contracts/` (todos los módulos que consume el frontend salvo auth). Todo endpoint nuevo que el frontend consuma nace con su contrato en `backend/src/contracts/`. Es contract-first: el archivo lo escribe una persona y es la referencia; backend y frontend lo cumplen.

- Solo tipos planos: nada de `enum`, valores en tiempo de ejecución ni imports fuera de la carpeta (el frontend lo compila con su tsconfig estricto).
- Backend: el service envuelve lo que devuelve con `matchContract<Contrato>()` (`common/types/as-json.ts`); si `AsJson<lo que devuelve>` (Decimal y Date → `string`) no cumple, no compila.
- Frontend: importa con `import type` desde `@contracts/*`, sin copia propia en el frontend.
- Cambiar un campo = editar el contrato en el mismo PR que ajusta ambos lados. `pnpm test` del backend no detecta errores de tipos (ts-jest transpila); el CI corre `tsc --noEmit` del backend y el build del frontend.

## Documentation Maintenance

Cuando una tarea introduce una **decisión de arquitectura, regla de negocio, endpoint nuevo, o comportamiento no obvio** (no un simple CRUD o maquetación), el CLAUDE.md correspondiente debe quedar actualizado como parte de la misma tarea, no después:

- Backend (módulos, estrategias, reglas de negocio, endpoints) → `backend/CLAUDE.md`.
- Frontend (patrones, módulos implementados, componentes compartidos) → `frontend/CLAUDE.md`.
- Reglas transversales (Safety Rules, convenciones de todo el repo, Routing Rules) → este archivo raíz.

Al delegar a `nestjs-code-crafter`/`react-code-crafter`, el prompt de delegación debe pedir explícitamente que el agente actualice el CLAUDE.md que corresponda si su cambio califica. Antes de cerrar una tarea o comitear, verificar que el CLAUDE.md relevante refleje el estado real del código — no dejar secciones que digan "no implementado"/"phase 2" sobre algo que ya se implementó.

## Git Hooks

Este repo usa un pre-commit hook versionado en `.githooks/pre-commit` (no `.husky/`, no hay `package.json` en la raíz) que corre Prettier sobre los archivos `.ts`/`.tsx` staged de `frontend/`/`backend/` antes de cada commit, usando el binario local de cada workspace (`frontend/node_modules/.bin/prettier`, `backend/node_modules/.bin/prettier`). Objetivo: evitar que un editor con autoformato distinto (comillas dobles + punto y coma, los defaults de Prettier) cuele un reformateo masivo mezclado con un cambio de lógica chico.

Además, si el commit incluye algún `.ts` de `backend/`, el hook corre **todas** las pruebas Jest del backend (`backend/node_modules/.bin/jest`) y **bloquea el commit si alguna falla**. Commits solo de frontend o docs no las corren. Saltarlo de forma puntual: `git commit --no-verify` (no usarlo para esconder una prueba rota).

**CI** (`.github/workflows/ci.yml`): en cada PR a `main` y en cada push a `main` (el merge del PR incluido), GitHub Actions instala el backend, genera el cliente Prisma (con una `DATABASE_URL` ficticia — el backend no tiene `postinstall` que lo genere y `prisma.config.ts` exige la variable), corre `pnpm test` y `pnpm run build`. Es la red que no se puede saltar con `--no-verify`. No hay CD: todavía no existe servidor de producción.

**Regla de rama `proteger-main`** (ruleset en GitHub, decisión del usuario 2026-10-07): todo cambio a `main` entra por PR, hotfix incluido, y el PR no se puede mergear si `backend-tests` falla. Excepción (2026-10-19): el rol Repository admin tiene bypass "Always allow" y puede hacer push directo a `main` (se saltea PR y CI previo; CI corre igual después del push). Usarlo para cambios triviales (docs, config); cambios de lógica siguen por PR. Borrar `main` y force-push siguen bloqueados para todos.

**Activación** — `git config core.hooksPath .githooks` es una config local de git, no se propaga sola. Cualquier clon nuevo del repo (o worktree nuevo) necesita correrlo una vez para que el hook funcione; si no está activo, los commits no fallan, simplemente no corren Prettier automáticamente.

`frontend/.prettierrc` fija `semi: false, singleQuote: true` (matching el estilo a mano ya establecido en el código); `backend/.prettierrc` ya tenía `singleQuote: true` y usa el default `semi: true` de Prettier (matching el estilo a mano del backend, que sí usa punto y coma). No asumir que ambos workspaces comparten el mismo estilo — son consistentes cada uno consigo mismo, no entre sí.

## Project Overview

ERP Supply Chain — full-stack application for managing products, inventory, warehouses, customers, suppliers, accounts receivable/payable, and documents.

- **Backend**: NestJS REST API (`backend/`) — see `backend/CLAUDE.md` for architecture, endpoints, and business rules.
- **Frontend**: React SPA named **EloSC** (`frontend/`), brand colors `#141a17` primary / `#07bc34` secondary — see `frontend/CLAUDE.md` for patterns, design tokens, and conventions.

---

## Routing Rules

Los subagentes y las skills son herramientas disponibles, no pasos obligatorios. Un solo agente que carga la skill que necesita suele rendir igual o mejor que repartir el trabajo entre especialistas, y delegar por defecto cuesta más contexto y tokens. Las skills (`.claude/skills/`) se eligen por su `description`; no hay tabla de disparadores.

### Subagents

Los agentes del proyecto existen dos veces: `.claude/agents/` (Claude Code) y `.pi/agents/` (Pi, mismo cuerpo, frontmatter con `tools` de Pi) — al editar uno, actualizar el otro. En Pi no existe `Skill(...)`: por eso los agentes, y el prompt de delegación cuando pase una skill extra, usan la ruta `.claude/skills/<skill>/SKILL.md`.

Delegar conviene cuando ahorra contexto (una tarea grande cuyo detalle no hace falta en la conversación principal) o permite trabajo en paralelo (backend y frontend de una misma feature a la vez). Un cambio chico o acotado se hace directo, cargando la skill de convenciones del lado que se toca (`backend-conventions` o `frontend-conventions`). Al delegar, el prompt lleva el objetivo, el porqué y el criterio de terminado; cada agente ya sabe qué skills leer.

| Agente | Disponible para | Cuándo conviene |
|--------|-----------------|-----------------|
| `nestjs-code-crafter` | Backend NestJS: módulos, controllers, services, DTOs, estrategias | Trabajo de backend grande o en paralelo; delegar cuando ahorre contexto, no por defecto. Lee `backend-conventions` y se detiene ante las Safety Rules |
| `react-code-crafter` | Frontend React: páginas, componentes, hooks, formularios, tablas | Trabajo de frontend grande o en paralelo; delegar cuando ahorre contexto, no por defecto. Lee `frontend-conventions` |
| `prisma-db-architect` | Schema, índices, relaciones, migraciones, queries lentas | Auditar o diseñar el schema, o diagnosticar un query lento; delegar cuando ahorre contexto, no por defecto |
| `Explore` | Búsquedas abiertas de solo lectura: "¿dónde está X?", "¿qué archivos usan Y?" | Cuando harían falta más de 3 búsquedas y solo importa la respuesta; no para review ni análisis cross-file profundo |
| `general-purpose` | Investigación multistep o búsqueda sin dirección clara | Cuando Explore o Grep solos no alcanzan |
| `Plan` | Diseñar arquitectura o planificar antes de implementar | Cuando hay varias alternativas de diseño; devuelve un plan paso a paso |
| `claude-code-guide` | Preguntas sobre Claude Code CLI, hooks, settings, Agent SDK, API de Anthropic | Verificar si ya hay uno activo antes de lanzar otro |

**Regla TODO(human) al delegar a `react-code-crafter`/`nestjs-code-crafter`** (Learning output style): antes de escribir el prompt de delegación, evaluar si la tarea tiene un punto de decisión de lógica de negocio real (regla condicional, algoritmo, forma de un DTO/interfaz, rama de validación) — no una maquetación pura.

- **Maquetación frontend** (layout, JSX, CSS/estilos, estructura de formulario, componentes visuales): se delega entera al agente, sin checkpoints; no se le pide al usuario que la escriba.
- **Cualquier otra cosa con decisión de negocio real** (backend o frontend): la sesión que orquesta implementa esa pieza primero, en el archivo real, con código funcionando (no un stub), y después delega solo el scaffolding/boilerplate alrededor. El punto de decisión no va dentro del prompt del subagente, ni como TODO ni de otra forma.
- **Excepción**: si el usuario pide explícitamente que se implemente todo sin intervención ("hazlo todo", "impleméntalo completo"), se salta este checkpoint para esa tarea puntual, sin objetar.

## Hábitos de trabajo con IA (evitar deuda de comprensión)

El dueño del repo diseña y decide; la IA ejecuta. Objetivo: que el dueño entienda todo lo que entra al código.

1. **Plan antes de tocar código** — cualquier cambio que toque lógica, datos o más de un archivo
   (feature, bug, refactor, ajuste): mostrar el plan (qué se cambia, dónde, reglas que aplican,
   riesgos) y esperar "dale" antes de escribir. Solo los cambios cosméticos de un archivo
   (texto, color, espaciado) van directo.
2. **"Por qué así" en cada entrega** — toda entrega cierra con 2-3 decisiones tomadas, cada una con
   la alternativa descartada y el motivo, en lenguaje simple. Además, una sección **"Qué no se
   probó"**: cada caso, flujo o pantalla que ninguna prueba ni verificación ejercitó (ej.: solo
   pruebas unitarias con mocks, sin base real; sin probar en pantalla; flujos vecinos no cubiertos),
   para que el dueño sepa qué revisar a mano. Va como anexo al formato completo de entrega (no lo
   reemplaza). Cada ítem dice qué error podría pasar y su nivel: **Crítico** (corrompe stock o
   dinero sin que se note), **Alto** (stock/dinero mal pero se detecta, o bloquea la operación),
   **Medio** (molesta al operador, se corrige a mano), **Bajo** (visual o confuso, sin efecto en
   datos). Cada ítem trae también **cómo probarlo**: pasos concretos en pantalla (qué crear, con
   qué datos, qué botón) y qué resultado esperar, para que el dueño lo pruebe sin preguntar.
   Nunca omitirla; si todo se probó, decirlo.
3. **"Dónde mirar" en cada commit** — después de commitear, listar 3-5 `archivo:línea` con lo
   importante del cambio para que el dueño lo lea en ~2 minutos.
4. **"Mapa de revisión" en cada PR** — el dueño revisa por riesgo de contenido, no línea por línea ni por ruta:
   - Lo clasifica un revisor que no escribió el código (subagente o lente `risk` de la review nativa), no el writer. Si la review nativa no corre, lo arma `jd-judge-a` en solo lectura. Qué cuenta como grave está en `REVIEW.md`; los archivos que deciden qué se bloquea, en `.github/CODEOWNERS`.
   - Judgment Day completo (dos jueces + arreglos) solo si el dueño lo pide; recomendarlo para dinero, stock, seguridad o migraciones.
   - Cada 🔴 trae `archivo:línea` + una frase de negocio verificable: qué cambia y qué se rompe si está mal.
     Lo que no tenga consecuencia de negocio concreta no es 🔴 y no se le pide revisar.
   - El PR lista, sacados con `git diff` (no escritos a mano), los nombres de las pruebas nuevas o
     modificadas: son el resumen objetivo de qué comportamiento cambió.
   - Calibración: cuando el dueño señale algo mal clasificado, se agrega como ejemplo aquí abajo.
   - Ejemplos de calibración: (ninguno todavía).
5. **Riesgos y prueba de lo probado (desde 2026-11-12)** — toda entrega con código trae dos tablas:
   - **Qué código revisar**: `archivo:línea` ordenado por criticidad (Crítico/Alto/Medio/Bajo, mismos niveles
     del hábito 2), cada fila con qué regla de negocio vive ahí y qué se rompe si está mal.
   - **Prueba de que las pruebas sirven**: cada regla Crítica/Alta se rompe a propósito en el código (mutación), se
     corre su prueba, tiene que fallar, y el código se restaura (verificar con `git diff` vacío). Tabla: mutación →
     DETECTADA / NO DETECTADA + prueba que la atrapó, más los conteos reales de `jest`/`vitest`/`tsc`. Una NO DETECTADA
     es un hueco: se agrega la prueba o se declara. Lo que solo se probó con mocks (sin base real ni pantalla) se dice.
   - La evidencia queda en `odd/tasks/<feature>-evidencia.md` cuando hay documento de feature.
6. **Modo práctica (opcional)** — si el dueño dice "modo práctica", la pieza de lógica de negocio
   no la escribe la IA: queda un `TODO(human)` en el archivo real con qué debe hacer, entradas y
   salidas, y las pruebas ya escritas en rojo. El dueño la escribe; la IA corre las pruebas, revisa
   y explica mejoras sin reescribirla. Sin "modo práctica", rige la regla TODO(human) de Routing Rules.
7. **Qué lleva prueba (desde 2026-11-13)** — se prueba lo que, si se rompe, cuesta caro y no se ve a
   simple vista: reglas de dinero y stock (topes, cuadres, saldos), permisos, validaciones que bloquean
   u obligan, cálculos con casos borde, y cada bug arreglado (una prueba que lo reproduce). Los
   cálculos y los bugs arreglados también pasan por el filtro de "cuesta caro y no se ve": un bug de
   orden de filas o un cálculo que solo se muestra en pantalla (ej. días abierto) no lleva prueba
   (dueño, 2026-12-10). No se prueban textos, rótulos, nombres u orden de columnas, layout ni estilos, ni código que solo mueve
   datos sin decidir nada. Al delegar, el prompt pide pruebas solo de esa lista, nunca de copy o markup.
8. **Prueba final en pantalla con Playwright (desde 2026-12-14)** — antes de cerrar un cambio con código, se
   recorre en la app real (front y back de la rama, base de dev) el ciclo completo de lo tocado y de las
   pantallas que lo usan: cada flujo con captura y PASS/FAIL, números de stock o plata comparados contra la
   API, errores de consola y llamadas fallidas, datos de prueba que quedaron y "Qué no se probó". La entrega
   cierra con un OK explícito "se probó el ciclo completo" solo si todo pasó; si algo falla, se reporta con
   la evidencia y sin OK. Los scripts van en la carpeta temporal del sistema, no al repo (no son pruebas
   nuevas; el hábito 7 sigue igual).
   - Se prueba todo lo que el cambio tocó (dueño, 2026-12-14): la lista de flujos sale del diff — cada método,
     regla y rama tocada, y cada pantalla o flujo que la usa (ej. reservas PV y REM, no solo PV). Antes de
     correr, se le muestra la lista al dueño. Solo queda afuera lo que la pantalla no permite o no puede pasar,
     con su motivo. Si la lista es larga, se reparte entre varios agentes verificadores en paralelo.

## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- For codebase questions, first run `graphify query "<question>"` when graphify-out/graph.json exists. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
