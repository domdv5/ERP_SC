---
name: frontend-conventions
description: "Trigger: crear o modificar código React en frontend/ (páginas, componentes, hooks, formularios, tablas). Convenciones propias del frontend EloSC."
license: Proprietary
metadata:
  author: erp-sc
  version: "1.0"
---

## Activation Contract

Cargar antes de escribir o cambiar código en `frontend/src/`, lo haga el agente principal o un subagente. Casi todas las convenciones ya están en `frontend/CLAUDE.md` y no se repiten aquí: *Key Patterns* (respuesta de la API, `staleTime`, debounce, paginación, invalidación), *Estructura por módulos (features/)*, *Design Tokens*, *Typography*, *UI Conventions*, *Responsive*, *Shared Components* y *Dark Mode*. Esta skill agrega lo que allí no está escrito. Las reglas del `CLAUDE.md` raíz (`BackLink`, responsive, nombres, contrato front/back) aplican siempre.

## Hard Rules

- Componentes con export nombrado; `export default` solo en las páginas de ruta, que el router carga diferidas.
- Props tipadas con `interface` (no `type`) y sin `any`: `unknown` y estrechar.
- Fallas de mutación con `toast.error`, sacando el mensaje en español del backend con `getApiErrorMessage` (`lib/api-error.ts`); los errores de campo van debajo de su input.
- Todo dato asíncrono muestra skeleton mientras carga (`TableSkeleton` o `animate-pulse`), nunca un espacio vacío o `undefined`.
- Formularios con react-hook-form + `zodResolver` (dónde va cada archivo del form: `form/` en `frontend/CLAUDE.md`).

## Decision Gates

| Cambio | Cómo |
|--------|------|
| Módulo o pantalla nueva | Estructura de `features/<módulo>/` de `frontend/CLAUDE.md`; ruta en el router y permiso en `config/navigation.ts` |
| Skeleton, error, vacío, stats, toolbar, paginación, combobox, volver | Componente de `@/components/shared` antes que uno a mano |
| Tipos de una respuesta de la API | `import type` desde `@contracts/*`, sin copia local |

## Output Contract

Un cambio de frontend está terminado cuando `cd frontend && npm run build` (corre `tsc`) pasa, la pantalla se revisó en 375, 768 y 1280px, se listan la ruta nueva y los permisos del backend que la UI usa, y `frontend/CLAUDE.md` refleja el patrón o módulo nuevo si lo hay.

## References

- `frontend/CLAUDE.md` — patrones, estructura por módulos, tokens, tipografía, componentes compartidos, modo oscuro.
- `CLAUDE.md` raíz — `BackLink`, responsive, nombres, comentarios, contrato front/back.
