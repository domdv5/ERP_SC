# Britek e-invoicing, PR 1: numbering and record

Branch `feat/britek-numbering-record`. Habilitación only. Nothing is sent to Britek in this PR.

## Specs

- S1 Table `electronic_invoice`, one row per POSO (document unique): status `pending`|`sent`|`rejected`, attempts (default 0), CUFE, last response code and message (only the last one), last attempt time, sent time, timestamps. Migration only adds.
- S2 A POSO draft has no real number (provisional placeholder in `document.number`, UI shows "Borrador"). The consecutive is taken at confirm, inside the confirm transaction. A deleted draft leaves no gap; a failed confirm consumes no number. Existing POSO drafts that already have a number take a new one at confirm. Stored as today (6 digits, `004821`). Other document types keep numbering at draft creation.
- S3 Confirming a POSO creates its `pending` row (attempts 0) in the same transaction: both or neither.
- S4 Voiding a POSO is allowed when its invoice has attempts 0, is `rejected`, or has no row (old sales). It is blocked when `sent`, or `pending` with attempts >= 1 (sent without answer).
- S5 One-time command `set-poso-start <lastNumber>`: the next POSO is lastNumber+1. Only raises the sequence; a lower value is rejected and leaves it unchanged; invalid input is rejected. Example: `set-poso-start 4820` → next POSO `004821`.

## Tasks

- [x] T1 Migration and Prisma model (S1) — worker
- [x] T2 Number at confirm (S2, backend) — worker
- [x] T3 Pending row at confirm (S3) — worker
- [x] T4 Void rule (S4) — parent writes the rule, worker wires it
- [x] T5 `set-poso-start` command (S5) — worker
- [x] T6 Draft shows "Borrador" (S2, frontend and print) — worker
- [ ] T7 On-screen cycle and docs — verify

## Log

- L1 (user, 2026-12-22): "lo que quiero ahcer es la integracion que y afuncion en psotamn integrarla aqui en el proyecto,"
- L2 (user): "segun la documentacion el rpefijo no es necesario, entonces solo necestiamos el numero, la idea seria empezar por una numeracion ya establecidad , es decir el consecutivo del poso es solo de el y no va a empezar de cero porque hay que seguir en donde quedo con el anterio programa!"
- L3 Decisions: number assigned at confirm; only POSO (POS "M2"); void blocked after an unanswered or accepted send.
- L4 (user): chose "Arrancá el PR 1" (includes the migration).
- L5 T1 done: additive migration `20261222120000_electronic_invoice` (enum `ElectronicInvoiceStatus`, table `electronic_invoice`, `CHECK attempts >= 0`, table comment), applied to dev DB with `migrate deploy`.
- L6 T6 done: a POSO draft (by type and status, so old numbered drafts too) shows "Borrador" in list, detail and checkout; print needs no change (PDF only for confirmed documents).
