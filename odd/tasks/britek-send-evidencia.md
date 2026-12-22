# Britek PR 2: evidencia (2026-12-22)

## Pantalla contra habilitación
| Flujo | Resultado |
|---|---|
| Venta nueva M2, 3 unidades, $149.700 (POSO-005002) | PASS: enviada (00) al primer intento |
| POSO-005001 con la cédula del cliente mal cargada (una letra de más) | PASS: rechazada con el motivo de Britek |
| Corregir la cédula y reintentar (por API, aún no hay botón) | PASS: enviada (00), intento 2 |
| Reintentar y anular una enviada | PASS: 400 en ambos, con mensaje |
| Ventas anuladas que seguían pendientes | PASS: no se envían, dejan de revisarse |

## Mutaciones
DETECTADAS 10/10: no contar el intento, enviar anuladas, registrar con CUFE, procesar sin tomar la fila, reenviar una enviada, `false` siempre rechaza, `89` como enviada, "ya existe" sigue intentando, recalcular el IVA (se agregó la prueba), NIT sin dígito.

## Automáticas
jest 1122 pasan y tsc sin errores (actualizado tras Judgment Day).

## Mutaciones posteriores
DETECTADAS 5/5: todo fallo cuenta como no enviado, sin conexión marca duda, sin conexión borra la duda, se ignora la duda guardada, base e IVA cruzados en el XML. La detección de "sin conexión" se comprobó contra errores reales de Node (DNS, puerto cerrado, URL inválida, corte tras enviar).

## Sin probar
Cliente jurídico (NIT) por pantalla, venta con varios productos, Britek caído de verdad, dos servidores a la vez, "ya existe" y envío sin respuesta dentro del ERP (solo con simulados), esperas largas de 1/5/30 minutos.
