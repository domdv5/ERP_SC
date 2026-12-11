# Mapa: métodos que fallan el checklist "Métodos legibles"

Criterio: `backend/CLAUDE.md` → Conventions → "Métodos legibles (dueño, 2026-12-11)", puntos 1-9.
Relevado 2026-12-11 sobre `main` 88702cb (solo lectura). 💰 = escribe plata o stock. `auth` fuera (Safety Rules).

## Riesgo alto: plata y stock

| Archivo | Método | Líneas | Puntos | Nombre propuesto (9) |
|---|---|---|---|---|
| document-void | 💰 `void` | 58:413 (356) | 1,7,8,9 | `voidConfirmedDocument` |
| customer-payments | 💰 `createInTransaction` | 270:583 (314) | 1,4,8 | — |
| customer-payments | 💰 `voidInTransaction` | 594:703 (110) | 1,2 | — |
| customer-payments | 💰 `create` | 220:268 | 8,9 | `createCustomerPayment` |
| supplier-payments | 💰 `createInTransaction` | 178:442 (265) | 1,6,7,8 | — |
| supplier-payments | 💰 `voidInTransaction` | 454:554 (101) | 1,2,7 | — |
| supplier-payments | 💰 `create` | 128:176 | 8,9 | `createSupplierPayment` |
| documents | `create` | 59:197 (139) | 1,6,8,9 | `createDraftDocument` |
| documents | `update` | 216:317 (102) | 1,3,8,9 | `updateDraftDocument` |
| documents | 💰 `confirm` | 353:447 (95) | 1,4,8,9 | `confirmDraftDocument` |
| documents | 💰 `releaseItems` | 472:519 | 4,8,9 | `releaseReservedItems` |
| document-conversion | `convert` | 112:260 (149) | 1,7,8,9 | `createSaleDraftFromReservation` |
| document-conversion | `duplicate` | 35:109 (75) | 1,8,9 | `duplicatePurchaseAsDraft` |
| excesses | 💰 `createNew` | 263:342 (80) | 1,8,9 | `createExcess` |
| excesses | 💰 `void` | 345:398 | 1,8 | — |

## Riesgo medio: cartera (lecturas de saldos)

| Archivo | Método | Líneas | Puntos | Nombre propuesto (9) |
|---|---|---|---|---|
| accounts-payable | `findSuppliers` | 246:384 (139) | 1,2,9 | `findPayablesGroupedBySupplier` |
| accounts-receivable | `findClients` | 291:418 (128) | 1,2,9 | `findReceivablesGroupedByClient` |
| accounts-receivable | `getClientStatement` | 444:547 (104) | 1,4,8 | — |
| accounts-payable | `getSupplierStatement` | 414:479 | 1,4 | — |
| accounts-receivable / payable | `findAll` | 228 / 189 | 1,3,9 | `findReceivablesPage` / `findPayablesPage` |
| accounts-receivable / payable | `findOne` | 420 / 386 | 8,9 | `findReceivableDetail` / `findPayableDetail` |
| customer-payments | `findOpenItems`, `findAll`, `findUsableCredits`, `findOne` | 871, 789, 706, 857 | 1,3,4,8,9 | `findCustomerPaymentsPage`, `findRequestedCreditsOrThrow`, `findCustomerPaymentDetail` |
| supplier-payments | `findAll`, `findOpenItems`, `findOne` | 556, 621, 607 | 1,3,4,8,9 | `findSupplierPaymentsPage`, `findSupplierPaymentDetail` |

## Riesgo bajo: listados y catálogos

| Archivo | Método | Líneas | Puntos | Nombre propuesto (9) |
|---|---|---|---|---|
| products | `findAll` | 40:159 (120) | 1,2,4,5,7,8,9 | `findProductsPage` |
| third-parties | `update` | 313:425 (113) | 1,2,4,8,9 | — |
| third-parties | `create` | 167:253 (87) | 1,8 | — |
| third-parties | `findAll` | 66:150 (85) | 1,4,6,8,9 | `findThirdPartiesPage` |
| documents-query | `findAll` | 173:256 (84) | 1,2,4,8,9 | `findDocumentsVisibleToUser` |
| official-ledger | `findProductMovements` | 128:211 (84) | 1,4 | — |
| official-ledger | `findAll` | 44:126 (83) | 1,8,9 | `findOfficialLedgerBalances` |
| excesses | `findAll` | 81:159 (79) | 1,3,8,9 | `findExcessesPage` |
| products | `findLocationsByCode`, `findByCode`, `update` | 262, 207, 362 | 1,4,5,8,9 | `findProductWithStockByCode` |
| reports | `getSalesBySeller`, `getAccounts`, `getInventory` | 223, 176, 66 | 1,7,8,9 | `findPayableAndReceivableSummary`, `findStockValueByWarehouse` |
| inventory-cases | `close`, `findAll`, `reopen`, `getReport`, `findCaseToChange`, `findOne` | 193, 98, 249, 286, 358, 169 | 1,4,8,9 | `findInventoryCasesPage`, `findInventoryCaseDetail` |
| documents-query | `findPendingOfficialPurchases`, `getDocumentForPrint`, `findAvailableCustomerCredits`, `findOne` | 259, 337, 369, 323 | 1,4,8,9 | `findDocumentDetail` |
| credits | `findCustomers`/`findSuppliers`, detalles | 174, 213, 245, 272 | 4,8,9 | `findCustomersWithCredits` / `findSuppliersWithCredits` |
| warehouses, zones, bins | varios | — | 1,4,7,8,9 | `findActiveWarehouses`, `findZonesByWarehouse`, `createZoneInAllWarehouses`, `findBinsByZone` |
| system-config | `onModuleInit`, `setReadOnlyMode` | 21, 60 | 4,8 | — |
| third-parties / products | `remove` | 287 / 385 | 9 | `deactivateThirdParty` / `deactivateProduct` |

Limpios: `locations.service.ts`. Renombrar (punto 9) cambia controller, llamadores internos y specs; nunca rutas de la API.
