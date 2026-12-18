---
name: backend-conventions
description: "Trigger: crear o modificar código NestJS en backend/ (módulos, endpoints, services, DTOs, permisos, estrategias). Convenciones propias del backend del ERP."
license: Proprietary
metadata:
  author: erp-sc
  version: "1.0"
---

## Activation Contract

Cargar antes de escribir o cambiar código en `backend/src/`, lo haga el agente principal o un subagente. `backend/CLAUDE.md` es la referencia completa (endpoints, reglas de negocio, comandos, migraciones, imports `@/` vs relativo, métodos legibles); aquí solo va lo que allí no está escrito.

## Hard Rules

- Leer antes los archivos hermanos del módulo (o del más parecido, p. ej. `warehouses/`): el código nuevo copia su forma para no abrir un estilo paralelo.
- Forma de un módulo: `x.module.ts`, `x.controller.ts`, `x.service.ts` y `dto/` con barrel `index.ts`. Un módulo nuevo se registra en `imports` de `AppModule`, si no sus rutas no existen.
- Controllers delgados: la lógica vive en el service. `ParseUUIDPipe` en params UUID cuando los controllers hermanos lo usan.
- Un DTO por operación: `create-x.dto.ts`, `update-x.dto.ts` (casi siempre `PartialType(CreateXDto)`) y `find-all-x.dto.ts` para query params, validados con `class-validator`; el service no repite a mano la validación de forma. La validación condicional (persona natural vs jurídica) sigue el patrón de `third-parties`.
- No envolver la respuesta en `{ success, data }` ni capturar errores de Prisma para relanzarlos: lo hacen `ResponseFormatInterceptor` y `PrismaExceptionFilter`, y duplicarlo cambia lo que espera el frontend.
- Una regla de negocio violada se lanza como `BadRequestException`/`NotFoundException`/`ConflictException` con mensaje en español.
- `@Permissions()` va a nivel de clase salvo que una ruta necesite otro (el de método reemplaza al de clase). Si el permiso depende del tipo de documento se calcula en runtime como en `DocumentsModule`, no se fija uno por ruta. `@Public()` solo para rutas realmente públicas.
- Escrituras de varios pasos que deben quedar juntas (stock + kardex + cuentas) van en un `$transaction`, para no dejar stock o saldos a medias.
- Opciones de query con los tipos generados (`Prisma.XWhereInput`, `Prisma.XInclude`), sin `any`.
- Plata: comparar y sumar en centavos enteros (`toCents` de `common/utils/money.util`), no `Decimal` ni floats directo, porque el redondeo de floats descuadra saldos.
- Listado paginado: `findMany` + `count` dentro de `$transaction([...])`, respuesta `{ items, meta: { total, page, limit, totalPages } }` (la forma que pagina el frontend).
- Pruebas: imitar el mock de los `.spec.ts` existentes del módulo (métodos de `PrismaService` mockeados directo). Qué lleva prueba lo dice el hábito 7 del `CLAUDE.md` raíz.

## Decision Gates

| Cambio | Cómo |
|--------|------|
| Sub-recurso sin vida propia (zona, bulto) | Dentro del módulo padre con URL anidada (`backend/CLAUDE.md`, WarehousesModule) |
| Tipo de documento nuevo | Clase `XEffectStrategy` registrada en `DocumentEffectsRegistry`; leer `base-effect.strategy.ts` y una concreta (p. ej. `cm-effect.strategy.ts`) antes de escribir |
| Cambio de schema o migración | Paso aparte: se diseña antes de implementar (`prisma-db-architect` existe para eso) y la migración es Safety Rule |
| AuthModule, guards, forma del JWT, `main.ts`, seed RBAC, invariante BinStock/Inventory | Safety Rule: parar, explicar qué y por qué, esperar confirmación |

## Output Contract

Un cambio de backend está terminado cuando `cd backend && npx tsc --noEmit` pasa (ts-jest no chequea tipos), pasan el jest del archivo tocado y el completo, se listan los permisos nuevos (hay que sembrarlos y volver a iniciar sesión, viajan en el JWT) y la migración necesaria, y `backend/CLAUDE.md` refleja el endpoint, regla o decisión nueva si la hay.

## References

- `backend/CLAUDE.md` — arquitectura, endpoints, reglas de negocio, *Conventions*, *CommonModule* (acceso cerrado por defecto), *Strategy pattern*.
- `CLAUDE.md` raíz — Safety Rules (aplican siempre), nombres, comentarios, contrato front/back.
