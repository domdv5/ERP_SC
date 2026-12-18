# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Session Start

**Read this file completely at the start of every session before taking any action.**

## Safety Rules

Do NOT change without explicit instruction and confirmation first:

- **Auth flow** (`AuthModule`, `JwtAuthGuard`, `PermissionsGuard`, JWT payload shape) — every route in the app depends on the current token contract; a silent change locks out users or opens routes.
- **Prisma schema migrations** — always use the manual workaround in `backend/CLAUDE.md`'s Commands section; never run destructive migration commands (`migrate reset`, `db push --force-reset`).
- **Global bootstrap wiring in `main.ts`** (`ValidationPipe`, `PrismaExceptionFilter`, `ResponseFormatInterceptor`, `APP_GUARD` registrations) — these are cross-cutting; breaking one breaks every endpoint's response shape or auth behavior at once.
- **RBAC seed data** (`roles`, `permissions`, `RolePermission` mappings in seed script) — changing names/keys here desyncs already-issued JWTs (permissions are baked into the token, not re-checked against DB).
- **`BinStock` / `Inventory` invariant** (`SUM(BinStock.quantity WHERE warehouseId=W) === Inventory.quantity WHERE warehouseId=W`) — any stock-mutation code must preserve this; breaking it corrupts reported stock silently.

If a change requires touching any of the above, state clearly what and why, and wait for confirmation before implementing.

**Reglas que se hacen cumplir, no solo se piden** (2026-12-18): lo irreversible (leer los `.env`, `prisma migrate reset`, `git reset --hard`, `git clean`, descartar todo el árbol, push forzado o a `main`, `gh pr merge`) está en `permissions.deny` de `.claude/settings.json`. Claude Code lo aplica solo; Pi no lee ese archivo, así que `.pi/extensions/deny-guard/` aplica esa misma lista. Para bloquear algo nuevo se agrega ahí, una sola vez; Pi solo entiende reglas `Bash(...)` y `Read(...)` con ruta exacta. Si `settings.json` queda roto, deny-guard falla cerrado: bloquea bash y lecturas hasta arreglarlo con edit. Prueba: `node --test .pi/extensions/deny-guard/rules.test.ts` (también corre en CI). Las reglas miran el texto del comando (`sh -c '…'` o un script se les escapan): frenan errores, no reemplazan al CI ni a la regla de rama.

## Code Documentation Conventions

Un comentario es **1 línea**, en español, y solo existe si sin él el lector no entendería qué hacer. Nada de explicar el código — eso ya lo dicen los nombres.

- **Comentar**: solo lo que un lector competente NO puede deducir del código — una regla de negocio, un invariante, un workaround puntual a un bug específico. La pregunta es "¿qué necesita saber el que lee esto para no romperlo?", no "¿cómo le explico todo el contexto?".
- **No comentar**: CRUD, getters, destructuring, condicionales obvios, nada que se infiera de nombres/tipos. Ante la duda, no comentar — default es cero comentarios, no default es documentar todo.
- **Largo máximo: 1 línea.** Si de verdad no entra, 2 — nunca más, nunca un bloque. Prohibido: explicar el mecanismo paso a paso, justificar por qué NO se usó otro enfoque, ejemplos, o referencias a "antes"/"previamente". Se dice la regla, no la clase sobre la regla.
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

Defines when to delegate to a subagent or invoke a skill. **Read the trigger condition; if it matches, invoke that tool BEFORE generating any response.** Triggers are written en lenguaje natural — reconocer la intención aunque la frase exacta difiera.

### Subagents

Los agentes del proyecto existen dos veces: `.claude/agents/` (Claude Code) y `.pi/agents/` (Pi, mismo cuerpo, frontmatter con `tools` de Pi) — al editar uno, actualizar el otro. En Pi no existe `Skill(...)`: el prompt de delegación pasa la ruta `.claude/skills/<skill>/SKILL.md` para que el agente la lea primero.

| Trigger | Subagent | Notes |
|---------|----------|-------|
| Cualquier implementación de frontend: crear O modificar páginas, componentes, hooks, features, formularios, tablas, secciones — "hazme una página de…", "agrega el módulo de…", "necesito la pantalla de…", "crea el form para…", "arregla el bug en…", "cambia el componente de…", "edita la tabla de…", "modifica el form de…" | `react-code-crafter` | Invocar skills `vercel-react-best-practices` **y** `typescript-advanced-types` ANTES de lanzar el agente (siempre ambas, no solo cuando el trigger de tipos avanzados aplica explícitamente). **No alcanza con invocarlas en la sesión orquestadora** — el subagente corre en contexto aislado (`.claude/agents/react-code-crafter.md`, copia para Pi en `.pi/agents/`), así que no hereda skills cargadas afuera. El prompt de delegación en sí mismo debe instruir explícitamente al agente a invocar `Skill(vercel-react-best-practices)` y `Skill(typescript-advanced-types)` como su propio primer paso, antes de escribir código. Genera código React alineado con los patrones del proyecto (TanStack Query, react-hook-form, tokens de diseño, debounce, paginación) — ver `frontend/CLAUDE.md` |
| Cualquier implementación de backend NestJS: crear O modificar módulos, controllers, services, DTOs, guards, interceptors, estrategias — "agrega el endpoint de…", "crea el módulo de…", "arregla el bug en el service de…", "cambia el controller de…", "implementa la estrategia para…" | `nestjs-code-crafter` | Invocar skills `nestjs-best-practices` **y** `typescript-advanced-types` ANTES de lanzar el agente (siempre ambas). **No alcanza con invocarlas en la sesión orquestadora** — mismo motivo que `react-code-crafter`, contexto aislado (`.claude/agents/` y `.pi/agents/`), no hereda skills cargadas afuera. El prompt de delegación debe instruir explícitamente al agente a invocar `Skill(nestjs-best-practices)` y `Skill(typescript-advanced-types)` como su propio primer paso. Genera código NestJS alineado con la arquitectura del proyecto (RBAC, DTOs, Prisma, response format, regla híbrida de imports) — ver `backend/CLAUDE.md`; respeta las Safety Rules — si la tarea toca AuthModule/migraciones/bootstrap/seed RBAC/invariante BinStock, debe detenerse y pedir confirmación en vez de proceder |
| Base de datos / Prisma: "agrega índices", "revisa el schema", "audita las tablas", "optimiza queries", "mira mis tablas", "hay duplicados en…", "el query es lento", "diseña las tablas para…", "cómo modelar…" | `prisma-db-architect` | Audita schema.prisma, identifica índices faltantes, modela relaciones, optimiza queries |
| Exploración de código abierta >3 búsquedas: "¿dónde está X?", "¿qué archivos usan Y?", "busca dónde se define…" | `Explore` | Solo lectura; no usar para review ni análisis cross-file profundo |
| Investigación compleja multistep o búsqueda sin dirección clara | `general-purpose` | Cuando Explore o Grep solos no son suficientes |
| Diseñar arquitectura o planificar antes de implementar: "¿cómo deberíamos estructurar…?", "diseña el flujo de…", "planifica la implementación de…", "qué enfoque recomiendas para…" | `Plan` | Devuelve plan paso a paso antes de implementar |

**Regla TODO(human) al delegar a `react-code-crafter`/`nestjs-code-crafter`** (Learning output style): antes de escribir el prompt de delegación, evaluar si la tarea tiene un punto de decisión de lógica de negocio real (regla condicional, algoritmo, forma de un DTO/interfaz, rama de validación) — no una maquetación pura.

- **Maquetación frontend** (layout, JSX, CSS/estilos, estructura de formulario, componentes visuales): delegar 100% al agente, cero checkpoints — nunca pedirle al usuario que la escriba.
- **Cualquier otra cosa con decisión de negocio real** (backend o frontend): implementar esa pieza específica YO MISMO primero, en el archivo real, con código funcionando (no un stub) — después delegar solo el scaffolding/boilerplate alrededor al agente. No mandar el punto de decisión dentro del prompt del subagente, ni como TODO ni de ninguna otra forma.
- **Excepción**: si el usuario pide explícitamente que se implemente todo sin intervención ("hazlo todo", "impleméntalo completo"), se salta este checkpoint para esa tarea puntual, sin objetar.
| Preguntas sobre Claude Code CLI, hooks, settings, Agent SDK, API de Anthropic | `claude-code-guide` | Verificar si hay un agente activo antes de lanzar uno nuevo |

### Skills — Diseño UI / Frontend

| Trigger | Skill |
|---------|-------|
| Preguntas sobre diseño visual, UX, colores, qué se ve mejor, cómo mejorar visualmente, jerarquía, layout, espaciado, qué color usar, iconos, contraste, modo oscuro, dashboard looks, recomendación de UI — "¿cómo se ve?", "¿qué recomiendas para…?", "¿queda bien así?", "mejora el diseño de…", "hay mucho verde", "quiero variedad de colores", "no me gusta cómo se ve" | `interface-design` |
| Cualquier trabajo de frontend React: crear, modificar, revisar, o hablar sobre componentes, páginas, hooks, estado, performance, bundle — siempre invocar antes de delegar al agente `react-code-crafter` | `vercel-react-best-practices` |
| TypeScript avanzado: genéricos, tipos condicionales, mapped types, infer, utility types, errores de tipo difíciles | `typescript-advanced-types` |

### Skills — Backend NestJS / Node.js

| Trigger | Skill |
|---------|-------|
| Crear o revisar módulos NestJS: providers, guards, interceptors, pipes, decorators, módulos, controladores — "cómo hago un guard", "necesito un interceptor", "agrega un pipe de validación" — siempre invocar antes de delegar al agente `nestjs-code-crafter` | `nestjs-best-practices` |
| Patrones de middleware, autenticación JWT, error handling, diseño de endpoints REST, rate limiting, CORS — "cómo manejo el error de…", "cómo estructuro este endpoint", "necesito middleware para…" | `nodejs-backend-patterns` |
| Decisiones de arquitectura Node.js: framework, async/await patterns, seguridad, variables de entorno, estructura de proyecto | `nodejs-best-practices` |

### Skills — Prisma / Base de Datos

| Trigger | Skill |
|---------|-------|
| Comandos CLI de Prisma: `migrate`, `generate`, `db push`, `studio`, `seed`, `introspect` — "cómo corro la migración", "el generate está fallando" | `prisma-cli` |
| Escribir queries Prisma: `findMany`, `create`, `update`, `upsert`, `$transaction`, `include`, `select`, filtros, paginación — "cómo hago un query que…", "necesito filtrar por…" | `prisma-client-api` |
| Configurar Prisma con PostgreSQL, MySQL, SQLite, MongoDB — conexión, datasource, adapter | `prisma-database-setup` |
| Prisma Postgres cloud (Console, Management API) | `prisma-postgres` |

### Skills — Calidad de Código
| Trigger | Skill |
|---------|-------|
| Revisar código por bugs, correctness o reutilización: "revisa el diff", "revisa el PR", "¿está bien esto?", "busca errores en…" | `code-review` |
| Simplificar o refactorizar: "simplifica esto", "está muy largo", "refactoriza el código de…", "hay mucha repetición" | `simplify` |
| Revisión de seguridad: "¿es seguro esto?", "revisa vulnerabilidades", "hay algún problema de seguridad" | `security-review` |
| Verificar que algo funciona en la app: "confirma que el fix está bien", "prueba que funciona", "¿quedó bien el cambio?" | `verify` |
| Arrancar la app o mostrar resultado en pantalla: "corre el proyecto", "muéstrame cómo queda", "arranca el servidor" | `run` |
| Revisar un PR de GitHub por número: "revisa el PR #N" | `review` |

### Skills — Claude API

| Trigger | Skill |
|---------|-------|
| Mención de modelos claude-*, Anthropic API, Opus/Sonnet/Haiku, streaming, tool use, MCP, caching de tokens, precios de modelos | `claude-api` |

### Skills — Configuración de Claude Code

| Trigger | Skill |
|---------|-------|
| Cambiar comportamiento de Claude Code: "desde ahora cuando X…", "agrega permiso para…", "configura el hook…", "quiero que siempre…", cambios a `settings.json` | `update-config` |
| Cambiar atajos de teclado: "cambia el shortcut de…", "reasigna la tecla…", `keybindings.json` | `keybindings-help` |
| Reducir prompts de permisos repetitivos | `fewer-permission-prompts` |

### Skills — Automatización

| Trigger | Skill |
|---------|-------|
| Repetir una tarea periódicamente: "ejecuta X cada N minutos", "repite este comando", "corre esto en loop" | `loop` |
| Programar una tarea a una hora específica: "programa esto para las 3pm", "crea un cron job" | `schedule` |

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
   - Se prueba TODO lo que el cambio tocó (dueño, 2026-12-14): la lista de flujos sale del diff — cada método,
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
