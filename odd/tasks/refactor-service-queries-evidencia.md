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

## TA6 — foto de la API (antes)

Fecha: 2026-12-18, backend en `main` sin cambios (rama `refactor/ledger-reports-cases-credits`). Arnés y fotos fuera del repo, en `C:/Users/Andres Calderon/AppData/Local/Temp/gpcdMEYR/plan-ta6/snapshot/`:

| Archivo | Qué es |
|---|---|
| `lib.mjs` | login (1 vez por usuario, token guardado), reintento ante 429, armado de EAI/SAJ |
| `setup-preconditions.mjs` + `fixtures.json` | crea los datos que faltaban (una sola vez) |
| `read-snapshot.mjs <out>` | 152 GET en orden fijo, solo lectura |
| `write-scenario.mjs <out>` | cerrar/reabrir sobre casos nuevos de la corrida, salida normalizada |
| `compare.mjs <a> <b>` | diferencia campo a campo con caso y ruta JSON; sale 1 si hay alguna |
| `R1.json`, `R2.json`, `W-before.json`, `R3.json` | las fotos |

Orden corrido: R1 → R2 → `compare R1 R2` = **0 diferencias en 152 casos** (a la primera) → W-before → R3 (línea base real).

### Casos por endpoint (iguales en R1, R2 y R3: 152)
| Endpoint | Casos | 200 / 400 / 403 / 404 |
|---|---|---|
| `GET /official-ledger` | 20 | 15 / 3 / 2 / 0 |
| `GET /official-ledger/products/:id` | 14 | 8 / 3 / 2 / 1 |
| `GET /reports/inventory` | 5 | 3 / 0 / 2 / 0 |
| `GET /reports/rotation` | 11 | 8 / 1 / 2 / 0 |
| `GET /reports/accounts` | 6 | 4 / 0 / 2 / 0 |
| `GET /reports/sales-by-seller` | 10 | 8 / 0 / 2 / 0 |
| `GET /inventory-cases` | 14 | 11 / 1 / 2 / 0 |
| `GET /inventory-cases/open-count` | 5 | 3 / 0 / 2 / 0 |
| `GET /inventory-cases/warehouses` | 5 | 3 / 0 / 2 / 0 |
| `GET /inventory-cases/report` | 9 | 7 / 0 / 2 / 0 |
| `GET /inventory-cases/:id` | 13 | 9 / 1 / 2 / 1 |
| `GET /credits/customers` | 11 | 9 / 1 / 1 / 0 |
| `GET /credits/customers/:id` | 10 | 7 / 1 / 1 / 1 |
| `GET /credits/suppliers` | 11 | 9 / 1 / 1 / 0 |
| `GET /credits/suppliers/:id` | 8 | 6 / 0 / 1 / 1 |

Permisos: 15 endpoints × 4 roles = 60 de esos casos. admin; `zzta6_inventario` (inventory_manager: sin `official.read`, `report.read`, `ar.read`, `ap.read`); `zzta6_gerencia` (gerencia: sin `official.read` ni `inventory_case.read`); `zzta6_cuentas` (accounts_admin: sin `report.read` ni `inventory_case.read`). 26 respuestas 403.

W-before: 26 pasos, todos con el código esperado: caso A y D recién creados (sugerencia de origen = la SAJ); cerrar con `ajuste_anulado`, causa inválida, sin justificación, vacía, solo espacios, 1001 caracteres, 1000 + espacios con causa inválida (solo falla la causa), origen fuera de los movimientos → 400; cerrar y reabrir un caso inexistente → 404; cerrar sin origen → 201; cerrar con origen de sus movimientos → 201; cerrar otra vez → 409; reabrir un abierto → 409; reabrir cerrado por `ajuste_anulado` → 400; reabrir cerrado a mano con EAI anulada (creado en la corrida) → 400; reabrir válido → 201; GET del caso después de cada escritura que salió bien. Normalizado: ids nuevos de la corrida (UUID v7 posteriores al inicio), consecutivos de documentos y casos, fechas y horas de la corrida.

R1 contra R3 (efecto esperado de W): solo cambian `inventory-cases` (listado, informe, conteo) y `reports/inventory` y `rotation` (stock del producto nuevo). Libro oficial, cartera, ventas por vendedor y saldos a favor: idénticos.

### Precondiciones
Ya existían: CMO confirmadas en fechas distintas (PRD-1008: CMO 000005 el 06-10 y 000008 el 28-10) y POSO en fechas distintas (PRD-1003 el 06-10, PRD-1005 el 28-10); DVV en rango con y sin vendedora (000025 el 17-11; 000027/28 el 03-12); saldo a favor de cliente aplicado a venta y a RC (Prueba jhon: POS + RC 000015; Cadena 30 Sucursales: COT 000035 + RC 000012/13; ZZ Forms Commit: POS 000080 + RC 000034); saldos de cliente anulados (Prueba jhon, Cadena, COT TestA); saldo de proveedor aplicado en EG (Confecciones Llanos: EG 000087/000068/000064/000001; Textiles del Valle: EG 000054, parcial); aplicación de proveedor sin EG (AC WOMEN); caso cerrado por `ajuste_anulado` (000002); caso reabierto y vuelto a cerrar (000001); caso cerrado a mano (000004).

Creados por API (prefijo ZZ TA6):
| Qué | Datos |
|---|---|
| Usuarios | `zzta6_inventario`, `zzta6_gerencia`, `zzta6_cuentas` |
| Producto fijo | `ZZTA6FIX01` (`01a28a2f-843e-718a-aef5-fdfe6c1e8de0`), stock con EAI 000032 (`inventario_general`) |
| Caso abierto | 000005 (EAI 000033) |
| Caso reabierto (abierto ahora) | 000006 (EAI 000034): cerrado y reabierto |
| Caso cerrado a mano con ajuste anulado después | 000007 (EAI 000035 anulada) |
| Caso cerrado por `ajuste_anulado` | 000008 (EAI 000036 anulada con el caso abierto) |
| POS confirmada sin vendedora | POS 000086, 2026-12-18, $100.000 |
| CMO y POSO del mismo producto en fechas distintas | POSO 000006 hoy sobre PRD-1008 (4 u.) |
| W-before | producto `ZZTA6Wmxt9nzgv`, EAI 000037–000041, SAJ 000010, casos 000009–000012 |

### Lo que no cubre la foto, con su motivo
- `close()` del service vuelve a validar `ajuste_anulado` y la justificación, pero por la API el DTO responde antes con el mismo mensaje: ese código del service solo lo cubre jest.
- "Aplicación de un RC anulado": la API la filtra (`ACTIVE_CUSTOMER_APPLICATION`) y no se ve en ninguna respuesta; se cubrió con saldos de cliente anulados (la otra opción pedida).
- `/inventory-cases?warehouseId=Bodega` da lista vacía: no hay casos en Bodega (el ajuste allá exige bulto). El filtro sí queda probado: sin filtro saldrían los 8.
- Los casos sin fechas (`reports` y `inventory-cases/report` por defecto: últimos 30 días) y `daysOpen` de los casos abiertos de hoy dependen del día: la foto "después" tiene que tomarse el 2026-12-18 (Bogotá).
- La foto "después" de lectura (R4) tiene que correr antes de W-after: cada corrida de W crea producto, stock y casos nuevos.

### Incidentes y hallazgos
- W-before: la SAJ 000010 y el caso 000010 compartían número y el normalizador marcó la SAJ como `<caseB#>` en 14 lugares. Se corrigió el script (consecutivos por tipo de documento) y esos 14 valores en `W-before.json` (`<caseB#>` → `<SAJ#>` solo donde `type = SAJ`); el original quedó en `W-before.v1-colision.json`. Ningún otro valor cambió.
- R3: un 429 en `rotation` (20 por minuto por usuario); el arnés esperó 61 s y guardó solo la respuesta buena.
- Hallazgo previo (Bajo, para después): editar una POS en borrador con `sellerId: null` deja la venta sin vendedora y `confirm` la acepta (solo revalida vendedora si hay crédito). Así se creó la POS 000086; la pantalla no lo permite.

## TA6 — mutaciones

Fecha: 2026-12-18, rama `refactor/ledger-reports-cases-credits` en c7e2be0. Cada regla se rompió sola en el código, se midió con jest del módulo y con la foto de la API, y se restauró el archivo byte a byte (`git diff --quiet HEAD -- backend/` verdadero después de cada una). Scripts y salidas en `C:/Users/Andres Calderon/AppData/Local/Temp/gpcdMEYR/plan-ta6/mutations/` (`defs.mjs` = las mutaciones exactas; `<id>.result.json` las de lectura, `<id>.v2.*` las de escritura).

- Lectura: se comparó contra `R-base.json` y no contra `R4.json`: la corrida W-after (posterior a R4) creó producto, stock y casos, y R4 contra el estado actual daba 971 diferencias, todas de esos datos nuevos. `R-base.json` se tomó con el código correcto justo antes de mutar y se repitió (`R-base2.json`): 0 diferencias en 152 casos, así que la foto es estable.
- Escritura: contra `W-before.json`; cada corrida crea sus propios casos.
- Para cada mutación se esperó en el log del backend un "Found 0 errors" y un "Nest application successfully started" nuevos (y la API respondiendo) antes de tomar la foto.

| Id | Regla rota | jest | Foto de la API (primer caso que difiere) | Veredicto |
|---|---|---|---|---|
| M1 | saldo inicial del libro: la POSO suma en vez de restar | NO | DETECTADA (8 dif.): `ledger: solo dateFrom` | DETECTADA |
| M2 | HAVING sin `sold <> 0` (oculta productos que solo vendieron) | NO | DETECTADA (63): `ledger: sin filtros` | DETECTADA |
| M3 | saldo final = inicial + comprado **+** vendido | DETECTADA: "los saldos salen como número aunque Postgres mande texto › convierte filas y totales" | DETECTADA (27): `ledger: sin filtros` | DETECTADA |
| M4 | movimiento de POSO con signo + en el kardex del producto | NO | DETECTADA (12): `ledger producto: PRD-1008 sin fechas` | DETECTADA |
| M5 | movimientos del producto sin filtro de fechas | DETECTADA: "fechas › el rango incluye el día dateTo y excluye el siguiente" | DETECTADA (32): `ledger producto: PRD-1008 dateFrom (saldo inicial 34)` | DETECTADA |
| M6 | búsqueda sin escapar `%` y `_` | NO | DETECTADA (32): `ledger: search %` | DETECTADA |
| M7 | productos con stock contados dos veces si están en dos bodegas | NO | DETECTADA (3): `reports: inventory` | DETECTADA |
| M8 | menor rotación repite productos de mayor rotación | NO | DETECTADA (22): `reports: rotation por defecto` | DETECTADA |
| M9 | total por cobrar sale de cuentas por pagar | NO | DETECTADA (16): `reports: accounts por defecto` | DETECTADA |
| M10 | top de saldos incluye cuentas pagadas | NO | DETECTADA (30): `reports: accounts por defecto` | DETECTADA |
| M11 | ventas sin vendedora listadas como una vendedora más | DETECTADA (3): "manda las devoluciones sin vendedora a unassignedReturns…", "no pierde las ventas sin vendedora…", "…› getSalesBySeller" | DETECTADA (12): `reports: sales-by-seller por defecto` | DETECTADA |
| M12 | venta neta = ventas **+** devoluciones | DETECTADA (2): "calcula netSales como ventas menos devoluciones y ordena de mayor a menor", "…› getSalesBySeller" | DETECTADA (1): `reports: sales-by-seller con DVV con vendedora` | DETECTADA |
| M12b | tendencia salta los días sin ventas | DETECTADA: "rellena con 0 los días sin ventas entre from y to inclusive" | DETECTADA (155): `reports: sales-by-seller por defecto` | DETECTADA |
| M13 | cerrados del mes y promedio cuentan los `ajuste_anulado` | DETECTADA (2): "los casos cerrados por ajuste_anulado no cuentan…", "si el único cerrado del mes es ajuste_anulado, el promedio es null" | DETECTADA (11): `cases: sin filtros` | DETECTADA |
| M14 | bandeja de casos ignora el filtro de bodega | NO | DETECTADA (19): `cases: warehouse Bodega` | DETECTADA |
| M19 | informe de casos ignora el filtro de bodega | DETECTADA: "findCasesReport › filtra por el rango (día de Bogotá) y por bodega" | DETECTADA (20): `cases: report Bodega` | DETECTADA |
| M15a | cerrar acepta la causa `ajuste_anulado` (service) | DETECTADA: "close › rechaza la causa ajuste_anulado, que solo la pone el sistema" | no alcanzable (el DTO responde antes; 0 dif.) | DETECTADA |
| M15b | cerrar sin justificación (service) | DETECTADA (2): "close › rechaza la justificación vacía ("")" y "("   ")" | no alcanzable (DTO; 0 dif.) | DETECTADA |
| M15c | cerrar con justificación de más de 1000 (service) | DETECTADA: "close › rechaza una justificación de más de 1000 caracteres" | no alcanzable (DTO; 0 dif.) | DETECTADA |
| M16 | cerrar acepta un origen que no es movimiento del caso | DETECTADA: "close › rechaza el origen que no es uno de los movimientos del caso" | DETECTADA (14): `cerrar A con origen que no está en sus movimientos -> 400` (sale 201) | DETECTADA |
| M17 | cierre sin el candado `status: open` (dos personas a la vez) | DETECTADA: "close › cierra el caso con causa, justificación recortada, quién y cuándo" | no alcanzable (es una carrera; "cerrar otra vez" lo frena antes el chequeo de estado; 0 dif.) | DETECTADA |
| M18a | reabrir un caso abierto | DETECTADA: "reopen › rechaza reabrir un caso que está abierto" | DETECTADA (1): `reabrir B abierto -> 409` (otro mensaje) | DETECTADA |
| M18b | reabrir un caso cerrado por `ajuste_anulado` | DETECTADA: "reopen › rechaza reabrir un caso cerrado por anulación del ajuste" | DETECTADA (1): `reabrir B cerrado por ajuste_anulado -> 400` (otro mensaje) | DETECTADA |
| M18c | reabrir un caso cerrado a mano cuyo ajuste se anuló | DETECTADA (2): "reopen › rechaza reabrir un caso (causa error_conteo / causa otro) cuyo ajuste fue anulado después" | DETECTADA (6): `reabrir C cerrado a mano con EAI anulada -> 400` (sale 201) | DETECTADA |
| M20 | lista de clientes ignora "solo con saldo" | DETECTADA: "onlyAvailable exige algún saldo no anulado con balance > 0" | DETECTADA (22): `credits customers: onlyAvailable=true` | DETECTADA |
| M21 | lista de proveedores ignora "solo con saldo" | DETECTADA: la misma prueba | DETECTADA (29): `credits suppliers: onlyAvailable=true` | DETECTADA |
| M22 | aplicación de cliente a un RC sale sin tipo (`null` en vez de `RC`) | NO | DETECTADA (8): `credits cliente: Prueba jhon (POS + RC + anulados)` | DETECTADA |
| M23 | aplicación de proveedor a un EG sale como `RC` | NO | DETECTADA (40): `credits proveedor: Confecciones Llanos (EG + anulados)` | DETECTADA |
| M24 | "usado" = monto completo del saldo | DETECTADA: "el detalle de cliente calcula estado, usado y total sin contar anulados" | DETECTADA (41): `credits cliente: Prueba jhon (POS + RC + anulados)` | DETECTADA |
| M25 | estado guardado en vez del calculado | tal cual no compila: el contrato (`matchContract`) lo rechaza (2 errores TS). Con cast para que compile: DETECTADA: "el detalle de cliente calcula estado, usado y total sin contar anulados" | (con cast) DETECTADA (2): `credits cliente: Cadena 30 sucursales (…)` (`partial` → `available`) | DETECTADA |
| M26 | cantidad de saldos + 1 en la lista | DETECTADA: "el total disponible de la lista excluye anulados y saldos en cero" | DETECTADA (124): `credits customers: sin filtros` | DETECTADA |

**Totales: 31 mutaciones, 31 DETECTADAS, 0 NO DETECTADAS.** jest atrapó 20; la foto de la API atrapó 27; 4 no son alcanzables por la API (M15a/b/c, M17) y las atrapó jest. Ninguna mutación quedó sin detectar por ninguna de las dos.

Solo la foto (sin prueba jest) vigila estas 11 reglas: M1, M2, M4, M6 (libro oficial: signo del saldo inicial, productos que solo vendieron, signo del movimiento, búsqueda literal de `%`/`_`), M7, M8, M9, M10 (reports: producto en dos bodegas, menor rotación sin repetir, total por cobrar, top sin pagadas), M14 (filtro de bodega de la bandeja de casos), M22, M23 (tipo de documento de las aplicaciones de saldos). Fuera de esta foto, ninguna prueba jest vigila esas reglas.

### Incidente durante la medición
- La primera corrida de M1 no ejecutó jest (`./node_modules/.bin/jest` desde el shell de Windows no se reconoce); se repitió con jest real. La tabla usa la repetición.
- Mutaciones de escritura: la primera pasada esperaba el reinicio cortando el log por bytes como si fueran caracteres (el log tiene caracteres de varios bytes), no vio los reinicios y M16, M17 y M18a quedaron sin medir; el corte dejó M18b aplicada. Se restauró `inventory-cases.service.ts` desde la copia guardada (igual a HEAD) y se repitieron las 8 de escritura (M15a–M18c) con espera corregida (corte por bytes, sin colores, sin cambios nuevos durante 8 s) y jest directo. Un primer intento de M15a falló porque el vigilante de Nest reinició dos veces seguidas; esa es la causa de la espera de 8 s. La tabla usa solo esa segunda pasada.
- Las lecturas no se repitieron: ese error solo produce falsos "no reinició", y en las 23 corridas de lectura la foto difirió de la base, o sea que el servidor sí servía el código mutado.

### Chequeos finales
- `git status --short backend/`: vacío; `git diff --quiet HEAD -- backend/`: verdadero.
- Servidor reiniciado con el código restaurado (13:15:34) → `write-scenario.mjs W-final.json` → `compare.mjs W-before.json W-final.json`: **26 vs 26 casos; 0 diferencias**.
- `jest` completo del backend: **96 suites, 996 pruebas, todas pasan**.
- Datos que quedaron en la base de dev: un producto `ZZTA6W…` con sus EAI, SAJ y 4 casos por cada corrida de escritura (3 de la pasada inválida, 8 de la buena, W-final).

## TA6 — prueba en pantalla (Playwright, hábito 8)

Rama `refactor/ledger-reports-cases-credits` @ c7e2be0, front en `localhost:5173` (el backend solo acepta ese origen por CORS), back en `127.0.0.1:3000`. Dos verificadores en paralelo; cada número de la pantalla comparado con la misma llamada a la API.

| Pantalla | Flujos | Resultado |
|---|---|---|
| Libro oficial | listado, 3 rangos de fechas, búsqueda por código/descripción, detalle de PRD-1008 con 4 rangos | 4/4 PASS |
| Informes | inventario, rotación (todas/Almacén/Bodega), cartera, ventas por vendedora (POS 000086 en "sin asignar"; neto confirmado también sumando `/documents`) | 4/4 PASS · 593 valores sin diferencias |
| Casos de inventario | bandeja (10 combinaciones), contador del menú, detalle, cerrar sin justificación, cerrar con y sin origen, reabrir, caso cerrado por anulación sin botón, informe (7 combinaciones) | 7/7 PASS |
| Saldos a favor | clientes y proveedores: listas, solo disponibles, búsqueda, detalles con usos en venta, RC y EG, saldos anulados | 4/4 PASS |

Consola sin errores; solo los 400 esperados de las pruebas de validación. Casos tocados: 000061 (cerrado con origen y reabierto, queda abierto), 000059 (cerrado sin origen, queda cerrado: su EAI está anulada).

Qué no se probó: promedio de días con decimal y alerta de más de 7 días (todos los casos son de hoy, Bajo); páginas siguientes a la 1 (Medio); bodega "Bodega" con casos (no hay, Medio); usuario sin permiso de cerrar/reabrir (Medio); 375/768 px (Bajo); paginación del libro oficial (solo 3 productos, Bajo).


## TA7 — documents.service (foto de la API, mutaciones, pantalla)

Fecha: 2026-12-21, rama `refactor/documents-service` (c5107e5 refactor, 9f8b9a3 arreglos de Judgment Day, e2677ed pruebas). Scripts y salidas fuera del repo, en `C:/Users/ANDRES~1/AppData/Local/Temp/gpn8zokA/ta7/` (`snapshot/`, `mutations/`, `e2e-sales/`, `e2e-stock/`).

### Foto de la API
- `main` compilado (`dist` copiado) corriendo en :3001 y la rama en :3000, misma base de dev. `write-scenario.mjs` crea sus datos por corrida (4 productos, 1 bulto, ~31 documentos) y normaliza ids, números por tipo, horas y fecha de hoy; el stock va como diferencia contra el inicio.
- 280 casos por corrida (232 HTTP + 48 lecturas SQL): crear los 12 tipos (y PE → 400), clave contra duplicados, editar cada rama (ítems, pagos, `refundMethod`/`creditUsableIn` en 5 combinaciones, receptor y sucursal en tipos que los guardan y que no, fecha, factura), faltantes, confirmar los 12 tipos (PV→POS y REM→COT consumen la reserva, POS con saldo a favor), liberar parcial y total, borrar; errores 400/403/404/409. Después de cada confirmación y liberación: kardex, CxP, CxC, saldos a favor y aplicaciones, stock por bodega y bulto, reservas e invariante.
- W1 = W2 (main, línea base) y W1 = W3 = W4 (rama): 0 diferencias. Después de los arreglos, W1 = W5: 0 diferencias.
- `payments: null` (caso que no está en la foto): main 201, rama tras 9f8b9a3 201 (antes del arreglo daba 400).

### Judgment Day (jd-judge-a, jd-judge-b, ciegos sobre c5107e5)
- Única diferencia de comportamiento, hallada por los dos: `payments: dto.payments && {...}` mandaba `null` a Prisma → 400. Arreglado en 9f8b9a3 volviendo al spread.
- La fecha al editar se calculaba dentro de la transacción (solo cambia al cruzar medianoche): vuelve a calcularse antes, en 9f8b9a3.
- Documentación con nombres viejos en `backend/CLAUDE.md` y el DTO: corregida en 9f8b9a3.
- Hueco de pruebas jest (ya existía): el dueño eligió agregar 3 pruebas críticas (e2677ed).

### Mutaciones
Cada una se aplicó sola sobre c5107e5, se midió con jest de `src/documents` y con la foto (contra W1), y el archivo se restauró byte a byte.

| Id | Regla rota | jest | Foto | Veredicto |
|---|---|---|---|---|
| M1 | claim sin chequeo `count === 0` | DETECTADA (prueba nueva e2677ed) | NO (carrera) | DETECTADA |
| M2 | no consume la reserva del origen | DETECTADA (prueba nueva) | DETECTADA (18) | DETECTADA |
| M3 | T usa la tienda | NO | DETECTADA (132) | DETECTADA |
| M4 | otros tipos usan la bodega pedida | NO | DETECTADA (corta la corrida en REM→COT) | DETECTADA |
| M5 | `creditUsableIn` solo con `refundMethod` | NO | DETECTADA (1) | DETECTADA |
| M6 | receptor en tipos que no lo usan | DETECTADA (prueba nueva) | DETECTADA (2) | DETECTADA |
| M7 | sucursal al editar en tipos que no la usan | DETECTADA (prueba nueva) | DETECTADA (7) | DETECTADA |
| M8 | carrera de idempotencia sin ganador | DETECTADA | NO (carrera) | DETECTADA |
| M9 | liberar sin re-chequeo bajo lock | DETECTADA | NO (carrera) | DETECTADA |
| M10 | `unitCost` omitido ≠ 0 | NO | DETECTADA (146) | DETECTADA |
| M11 | `addedAt` ignora la estrategia | NO | DETECTADA (9) | DETECTADA |
| M12 | editar acepta no borrador | NO | DETECTADA (6) | DETECTADA |
| M13 | confirmar sin chequeo previo de borrador | NO | NO | NO DETECTADA: el claim da el mismo 409 |
| M14 | borrar acepta no borrador | NO | DETECTADA (4) | DETECTADA |
| M15 | confirmar sin ítems | NO | DETECTADA (6) | DETECTADA |
| M16 | liberar sin chequeo previo de confirmado | NO | NO | NO DETECTADA: el re-chequeo bajo lock da el mismo 409 |
| M17 | factura sin trim al editar | NO | DETECTADA (1) | DETECTADA |
| M18 | sucursal al crear en tipos que no la usan | DETECTADA | DETECTADA (14) | DETECTADA |
| M19 | editar pagos no borra los anteriores | DETECTADA | DETECTADA (74) | DETECTADA |
| M20 | fecha nueva ignorada al editar | NO | DETECTADA (4) | DETECTADA |
| M21 | confirmar no fija la fecha de hoy | NO | NO | NO DETECTADA: los borradores de la corrida ya son de hoy |
| M22 | totales no se recalculan al editar ítems | NO | DETECTADA (9) | DETECTADA |

jest 1000/1000 (97 suites), `tsc --noEmit` OK, build OK.

### Prueba en pantalla (Playwright, hábito 8)
Dos verificadores en paralelo sobre :5173 → :3000. 11/11 flujos PASS, con stock y plata iguales a la API:
- Ventas (`e2e-sales`): POS con faltante → editar → confirmar; COT con saldo a favor (CxC 150.000 = 200.000 − 50.000); PV crear/editar/confirmar/liberar 2 y 3 (disponible 10→5→7→10); REM → POS (reserva consumida sin doble descuento); PV → COT; confirmar dos veces (409) y editar confirmado (409).
- Stock (`e2e-stock`): CM con receptor, factura recortada y edición (CxP 402.000); DVV con saldo a favor (194.000); T Almacén→Bodega→Almacén con bulto (invariante 8=8 y 5=5); EAI (promedio 30.800) y SAJ; borrar borrador con 2 pagos (0 filas).
- Consola: solo los 409 esperados y un 404 al volver de borrar (frontend sin cambios).
- No se probó: comparación en vivo contra `main` en pantalla (sí en la foto de la API); traslado Bodega→Bodega (hay una sola con bultos); DVV con cambio o devolución de dinero; venta oficial, cupo de crédito y usuarios sin permiso en pantalla (sí en la foto los 403).
- Hallazgos previos (no de esta rama): SAJ guarda total 0 y costo 0 en el ítem (el movimiento sí lleva el costo); el aviso "Convertir a esta venta" sigue visible después de convertir.
- Datos que quedaron: productos `T7<RUN>n` de 6 corridas de la foto, `EA758531`–`EA758535`, `EB685911`–`EB685912`; documentos CM-000137/138, DVV-000086/87, POS-000229/230/231, COT-000103/104, PV-000169–172 (171 y 172 con 1 u. reservada), REM-000094, T-000103/105, EAI-000137, SAJ-000081; terceros "ZZ TA7 …", usuario `zzta7_limitado`.

### Editar y confirmar a la vez (pedido del dueño, 2026-12-21)
- A mano, dos pestañas sobre POS-000234: el dueño editó y confirmó; quedó 5 en ítems y 5 en kardex. Funcionó.
- Al mismo instante (`race-many.mjs`, borrador POS nuevo por intento, editar 1→2 u. y confirmar en paralelo), `main` en :3001 contra la rama en :3000, 8 intentos en cada uno:
  - Si gana confirmar: confirmar 201 y editar **500 "Error de base de datos"** (deadlock P2034 de Postgres). Queda confirmado con 1 u. y kardex 1.
  - Si gana editar: editar 200 y confirmar **400 "Referencia a un registro que no existe"** (confirmar leyó los ítems viejos que editar borró; la transacción se deshace). Queda en borrador con 2 u. y kardex 0.
  - En los 16 intentos los ítems y el kardex cuadran. Mismos resultados en `main` y en la rama: ya era así.
- Hallazgo previo (Bajo, para después): en la carrera el operador ve un mensaje genérico (500 o "registro que no existe") en vez de "Solo se pueden editar/confirmar documentos en borrador"; reintentar da el mensaje correcto. Datos de prueba: POS-000234 a 000252.

### DVV con las otras modalidades (pedido del dueño, 2026-12-21)
- Las 3 modalidades del enum (`saldo_a_favor`, `cambio_producto`, `devolucion_dinero`) en pantalla: crear → editar (cantidad y modalidad) → confirmar, PASS en los 3 casos. El stock vuelve exacto; `devolucion_dinero` no crea saldo a favor ni CxC ni recibo; el destino se vacía cuando la modalidad no es saldo a favor. Consola sin errores.
- Por API, 5 secuencias (POS → DVV → PATCH → confirmar → detalle → confirmar otra vez 409) en `main` (:3001) y en la rama (:3000): 2.759 valores comparados, stock y registros de dinero (`customer_credit`, `accounts_receivable`, `customer_payment`, `document_payment`, `inventory_movements`) iguales. 0 diferencias.
- No probado: `administracion` con cliente con sucursal (solo sin sucursal; en pantalla ya pasó en `e2e-stock`); anular estas DVV.
- Datos: cliente `ZZ TA7 DVV Cliente 58770`, productos `ED587701`–`ED587706`, 13 POS y 13 DVV, 8 saldos a favor por $1.100.000. Scripts en `ta7/e2e-dvv/`.

## TA8 — document-void (foto de la API, mutaciones)

Fecha: 2026-12-21, rama `refactor/document-void-service` (d34885c renombre, e1160a6 pasos). Verificador independiente; scripts y salidas fuera del repo (`void-scenario.mjs`, `mutations.mjs`, `run-mutations.sh`), carpeta temporal ya borrada.

### Foto de la API
- `main` (cd1499b) compilado en 127.0.0.1:3001 y la rama en 127.0.0.1:3000, misma base de dev; `DATABASE_URL` <redacted>.
- `void-scenario.mjs` crea por corrida 5 productos, 1 bulto, 28 documentos, 1 EG y 1 RC, y anula: POS contado y crédito (CxC), COT, POSO, CM (CxP; costo bloqueado → 409), CMO, EAI (motivo "otro" recortado, caso cerrado), DVV (saldo a favor), DVC (nota crédito), PV/REM (reserva liberada), POS←PV y COT←REM (`converted_quantity` devuelta), T con bulto (origen y destino; anular T_A antes que T_B → 409), POS con saldo a favor aplicado (restituido).
- Errores: 404, id mal formado, borrador 409, ya anulado 409, PV/REM convertidas 409, CxP con egreso, CxC con recibo, nota crédito aplicada a un egreso, saldo de DVV aplicado en venta, reserva de la tienda (CM y EAI), motivos faltantes o que no aplican (CM, CMO, DVC, DVV, EAI), SAJ 400, DTO 400, 403 en POS y CM. Tras anular el egreso o el recibo se anula el documento y se verifica que se borró su historial anulado.
- Por caso: estado HTTP y cuerpo, guardado (estado y campos de anulación, ítems, kardex, CxP, CxC, notas, saldos, aplicaciones, casos, liberaciones), stock por bodega y bulto (delta), costos e invariante.
- 191 casos por corrida (~8.400 valores). W1 = W2 (main), W1 = W3 (rama), W1 = final (rama tras mutaciones): 0 diferencias.

### Mutaciones (sobre e1160a6, restauradas byte a byte; `git diff --quiet HEAD -- backend/` verdadero)
| Id | Regla rota | jest | Foto |
|---|---|---|---|
| M1 | claim después de revertir | DETECTADA (1) | NO (secuencial) |
| M2 | no ajusta el bulto | DETECTADA (1) | DETECTADA (36) |
| M3 | otro orden de FOR UPDATE | DETECTADA (1) | NO |
| M4 | sin re-chequeo CxP | DETECTADA (2) | NO (carrera) |
| M5 | sin re-chequeo CxC | DETECTADA (4) | NO (carrera) |
| M6 | sin re-chequeo nota crédito | DETECTADA (1) | NO (carrera) |
| M7 | restituir saldos antes de borrar | DETECTADA (1) | NO |
| M8 | no devuelve converted_quantity | DETECTADA (4) | DETECTADA (84) |
| M9 | sin assertNotConvertedToSale | DETECTADA (2) | DETECTADA (114) |
| M10 | sin chequeo de reserva de la tienda | DETECTADA (5) | DETECTADA (corrida cortada) |
| M11 | texto 409 cambiado | DETECTADA (3) | DETECTADA (3) |
| M12 | borra cuentas antes que el historial | NO | DETECTADA (126; 400 FK) |
| M13 | sin assertIsConfirmed | DETECTADA (2) | NO (el claim da el mismo 409) |
| M14 | sin chequeo saldo DVV aplicado | DETECTADA (2) | DETECTADA (4) |
| M15 | no restituye saldos | DETECTADA (3) | DETECTADA (89) |
| M16 | sin pre-chequeo CxP | DETECTADA (3) | NO (el re-chequeo da el mismo 409) |
| M17 | no revierte stock | DETECTADA (11) | DETECTADA (696) |

17/17 DETECTADAS (jest 16, foto 9). jest `src/documents` 453/453 (43 suites), `tsc --noEmit` OK, build OK.

### No probado
Carreras reales (re-chequeos y orden de locks solo con jest mockeado), DVV cambio_producto/devolución, reserva de tienda al anular DVV/T (solo jest), T entre bodegas, Playwright (aparte). Con M10 la petición de anular EAI_R quedó colgada ~4 min (ECONNRESET); solo ocurre con código mutado.

### Datos que quedaron (24 corridas)
120 productos `T8<RUN>n` ("ZZ TA8"), 24 bultos; CM-000140–231, DVC-000051–094, EAI-000138–181, SAJ-000082–103, COT-000105–172, POS-000267–380, REM-000095–138, DVV-000101–144, T-000106–149, PV-000173–238, CMO-000040–061, POSO-000035–058, EG-000090–111, RC-000035–056. Datos inconsistentes por mutación: `T8MXXK8UEV1` (Bodega: inventario 0, bultos 2), `T8MXXJVR4H5` (stock 4, reservado 12, PV-000211), corridas `MXXK5621` y `MXXK6XJ0`.

### Playwright (hábito 8, flujos aprobados en L-TA8b)
Backend de e1160a6 en :3000, frontend :5173, datos por API (corrida 09503), cada anulación por pantalla. Capturas fuera del repo (`Temp/gpn8zokA/ta8pw/shots/`).
| # | Flujo | Resultado | Números (pantalla = API) |
|---|---|---|---|
| 1 | POS-000381 contado | PASS | Almacén 46→48, ANULADO |
| 2 | COT-000173 crédito sin pagos | PASS | CxC sale de cartera; deuda $600.000→$500.000 |
| 3 | COT-000174 con RC-000057 | PASS | 409 "la cuenta por cobrar ya tiene pagos registrados"; CxC intacta |
| 4 | POS-000382 con saldo a favor | PASS | saldo DVV-000145 0→50.000; disponible 40.000→90.000 |
| 5 | CM-000234 / CM-000235 con EG-000112 | PASS | stock 55→50, CxP sale (7.731.000→7.721.000); 409 con egreso |
| 6 | DVV-000146 / DVV-000147 | PASS | saldo sale, stock 51→50; 409 saldo aplicado; tras anular POS-000383 se anula |
| 7 | DVC-000095 / DVC-000096 con EG-000113 | PASS | nota sale (62.000→60.000), stock 49→51; 409 nota aplicada |
| 8 | PV-000239, REM-000139, PV-000240→COT-000175 | PASS | disponible 41→46; PV convertida sin botón y API 409; convertida 4→0 |
| 9 | T-000150 con bulto #601047 | PASS | Bodega 4→0, bulto 4→0, Almacén 46→50; bultos = inventario |
| 10 | EAI-000183, SAJ-000104 | PASS | EAI exige motivo, stock 55→52; SAJ no se anula (400) |
| 11 | usuario `zzta8_fact_09503` (billing) | PASS | sin botón; API 403; nada cambia |

Consola: solo los 409 esperados. No probado en pantalla: mensaje "convertido a una venta" (se oculta el botón; visto por API), convertir REM, carreras, comparación en vivo contra main. Hallazgo previo (Bajo, fuera de esta rama): el 409 de costo de `base-effect.strategy.ts` muestra el UUID del producto en vez del código. Datos que quedaron: terceros "ZZ TA8 PW … 09503", usuario `zzta8_fact_09503`, productos V80950301–310 y V80404701–710, bulto #601047, CM-000232–236, COT-000173–175, DVC-000095/96, DVV-000145–147, EAI-000182/183, SAJ-000104, POS-000381–385, PV-000239/240, REM-000139, T-000150, RC-000057, EG-000112/113.

**Se probó el ciclo completo.**

## TA9 — document-conversion (foto de la API, mutaciones, pantalla)

- `main` (c47b429) compilado en un worktree temporal y servido en 127.0.0.1:3001; la rama en 127.0.0.1:3000; misma base de dev. Script `scenario.mjs` (en la carpeta temporal): 31 casos con datos nuevos en cada corrida, normalizados (ids por orden de aparición, números, fechas de hoy).
- Casos: duplicar CM con receptor (+ detalle) y sin receptor (400), duplicar inexistente (404) y una PV (400); convertir inexistente (404), PV en borrador, CM y POS (400), destino CM/DVV/inválido (400), PV→POS (+ detalle y origen guardado: `convertedBy`, `convertedAt`, cantidades), otra vez con derivada activa (409), borrar derivada y reconvertir, PV→COT, REM con sucursal→POS, PV liberada entera (400, origen sin marca), carrera de 2 conversiones (201 + 409, una sola derivada).
- Foto: main vs main 0 diferencias en 31; main vs rama d245a01 0 diferencias en 31; main vs rama final ed8f37c 0 diferencias en 31 (mismos estados).
- Mutaciones (19): DETECTADAS 16 (jest 6 + tsc 1, foto 13). NO DETECTADAS antes de las pruebas nuevas: M6 (sin el chequeo de derivada activa de afuera: el re-chequeo dentro de la transacción da el mismo 409; queda declarada), M15 (cantidad total en vez de pendiente) y M17 (sin validar la venta destino) → `document-conversion.convert.spec.ts`, ahora DETECTADAS. Tras Judgment Day, M11 (sin marca "convertido por"), M13 (total del duplicado en 0) y M14 (costo copiado del precio) también fallan en jest.
- jest 1006/1006, tsc OK, build OK.

| # | Flujo en pantalla (Playwright, rama d245a01) | Resultado | Evidencia |
|---|---|---|---|
| 1 | Duplicar CM con receptor | PASS | CM-000261 = CM-000260 en ítems, costos, receptor, bodega, total |
| 2 | Duplicar CM-000046 sin receptor | PASS | aviso del receptor, 400, nada creado |
| 3 | PV → POS y confirmar | PASS | PREVENTA 5→0, Almacén 100→95, origen "Convertido por admin" |
| 4 | PV → COT y confirmar | PASS | cupo +250.000, CxC de 250.000 pendiente |
| 5 | REM con sucursal → POS | PASS | cliente, vendedora y sucursal iguales |
| 6 | PV con liberación parcial | PASS | venta solo con lo pendiente (A×4, B×2) |
| 7 | Convertir dos veces, anular y reconvertir | PASS | botón oculto, 409 directo, reserva vuelve al anular |
| 8 | Usuario sin `document.convert.PV` | PASS | sin botón, pantalla 403, API 403 |
| — | 3 rondas de 6 conversiones simultáneas (API) | PASS | 1×201 + 5×409 por ronda, una sola derivada |

Hallazgos previos (Bajo, frontend): el checkout vuelve a ofrecer "Convertir a esta venta" después de convertir (da 409); una PV convertida entera sigue mostrando "Liberar Stock". Datos que quedaron: productos `ZT9951494A`/`B`, CM-000260, PV-000351 a 355, POS-000476 a 480, COT-000198 con su CxC, REM-000162, usuario `zzta9_sinconv_951494`; POS-000477 aplicó el saldo a favor DVV-000046 ($120.000). No probado: comparación en vivo en pantalla contra main, COT rechazada por cupo en pantalla, usuario sin `document.convert.REM`, 375/768 px.

**Se probó el ciclo completo.**
