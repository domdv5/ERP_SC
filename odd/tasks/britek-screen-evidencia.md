# Britek PR 3: evidencia (2026-12-23)

## Pantalla contra habilitación
| Flujo | Resultado |
|---|---|
| M2: cancelar el aviso | PASS: no crea nada |
| M2: aceptar el aviso (POSO-005006) | PASS: "En proceso" → "Aceptada" a los 35,6 s sin recargar; consulta cada 5 s y para al terminar |
| M1 contado y crédito (POS-000494, COT-000202) | PASS: un clic, sin aviso ni panel |
| Cliente sin ciudad (POSO-005007) → corregir → Reintentar | PASS: "Rechazada" con el motivo → "Aceptada" a los 22,8 s |
| Aviso en el detalle; otros tipos conservan su texto | PASS |
| Britek sin respuesta, más de 1 hora y trabada (forzadas en la base) | PASS |
| Filtro y pill en Operaciones, contra API y base | PASS |
| `accounts_admin`: sin botón y 403 | PASS |
| 375, 768 y 1280 px; consola y red | PASS |
| Baja a 30 s después de 2 minutos; pausa con la pestaña oculta | PASS |

Britek rechazó solo por la ciudad: dirección, correo, teléfono y perfil fiscal vacíos se aceptaron.

## Mutaciones
DETECTADAS 14/14. Tres se escaparon en la primera pasada: para dos se agregó prueba (reintentar una trabada, filtro distinto del detalle) y la del permiso ya la cubre `route-access.spec.ts`, que no estaba en la corrida corta.

| Regla rota | Prueba que la atrapó |
|---|---|
| Rechazada se ve aceptada; trabada se ve en proceso; sin límite de 1 hora (con y sin respuesta); reintentar una trabada; reintentar siempre | `invoice-state.spec.ts` |
| Filtro distinto de lo que muestra el detalle | `invoice-state.spec.ts` |
| Anulada muestra factura; el filtro de rechazadas trae aceptadas; no exige confirmada | `documents-query.find-documents.spec.ts` |
| Reintentar sin permiso | `route-access.spec.ts` |
| No deja de consultar | `document-detail.rules.test.ts` |
| M2 confirma sin aviso; M1 pide aviso | `useInvoiceWarning.test.tsx` |

## Automáticas
Backend: jest 1146, `tsc` sin errores. Frontend: vitest 348, build sin errores. Regla del detalle y filtro comparados en 456 combinaciones sobre la base real (con rollback): 0 diferencias.

## Sin probar
Reintentar una venta que Britek no contestó, rechazo 89 de la propia DIAN, corregir la ciudad desde el formulario de Terceros, venta M2 nueva a un cliente con sucursales, tema oscuro.
