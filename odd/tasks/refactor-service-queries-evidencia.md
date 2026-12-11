# Evidencia: refactor de documents-query y listado de documentos (2026-12-11)

## Commits
- `5be639a` refactor(documents): listado partido en pasos con nombre (S7).
- Siguiente commit: el listado acepta un solo `type`; sin `types` ni `dateFrom`/`dateTo` (L17).

## Verificación
| Qué | Resultado |
|---|---|
| jest backend | 948/948 |
| vitest frontend | 307/307 |
| `tsc` backend y frontend | sin errores |
| Refactor S7 contra la base real (19 respuestas, backend reiniciado con el código nuevo) | 14/19 idénticas; las 5 distintas son las que mandan `types` o fechas, que ahora dan 400 a propósito |
| Cambio de API contra la base real: 5 usuarios (admin, compras, bodega, inventario, facturación) × 9 consultas | 45/45 idénticas ("sin filtro" antes con `types=` y ahora sin nada) |
| `?types=` y `?dateFrom=` después del cambio | 400 `property ... should not exist` |
| Playwright en navegador visible, Operaciones con los 5 usuarios | 40/40: lista 200, sin `types` ni fechas en la URL, contadores iguales a antes, tarjeta TOTAL, desplegable por rol, filtro por tipo trae solo ese tipo, detalle 200, sin errores JS |

Totales por rol (iguales antes y después): admin 376/225/54, inventario 314/192/49, facturación 191/117/19, compras 132/83/24, bodega 40/19/10 (total/confirmados/borradores).

## Prueba de que las pruebas sirven
| Mutación | Resultado |
|---|---|
| `findTypesVisibleToUser` devuelve el tipo pedido sin cruzarlo con el rol | DETECTADA (1 de 3 pruebas de `documents-query.find-documents.spec.ts` falla) |
| Restaurado | 3/3 pasan |

## Incidente
La primera comparación 19/19 de S7 se hizo contra un backend arrancado en una sesión anterior, sin poder confirmar que recargaba el código. Se reinició el backend y se repitió todo (tabla de arriba).

## No probado
- Aviso de preventa pendiente al crear una venta en pantalla (Bajo): cubierto solo por la API (`type=PV&status=confirmed&thirdPartyId=` 5/5 idénticas). Cómo probarlo: Nueva venta → elegir un cliente con preventa confirmada con saldo → debe aparecer el aviso.
- Impresión desde la pantalla (Bajo): cubierta por API (200 `application/pdf`, mismo documento).
