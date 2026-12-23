# Britek e-invoicing, PR 3: screen

Branch `feat/britek-screen`. Shows the DIAN result of a POSO (M2) sale. The automatic send of PR 2 does not change. No migration.

## Specs

- S1 The backend derives one state per confirmed POSO, used by the detail and the list. Voided sales, drafts and old sales without a row have none.
  | State | When |
  |---|---|
  | Aceptada | `sent` |
  | Rechazada + reason | `rejected` |
  | En proceso | `pending`, still being resolved |
  | Revisar | `pending` and: no next check, or more than 1 hour without a final answer |
- S2 "Mientras esté 'En proceso', la pantalla se actualiza sola cada 5 segundos", and every 30 seconds after 2 minutes. It stops with a final state, a hidden tab or leaving the page.
- S3 "Reintentar" on rejected ones and when Britek did not answer; not when the system stopped trying (check Britek's portal). Permission unchanged: `document.create.POSO`.
- S4 Operaciones filter by invoice state.
- S5 Warning before confirming an M2 sale, in the POS and in the detail: it goes to the DIAN and cannot be voided afterwards.
- Out: PDF (downloaded from Britek's portal), CUFE on screen, credit notes. PR 4: block confirm with missing customer data, unsaved branch warning.

## Tasks

- [x] T1 State rule, list filter, contract, tests (S1, S3, S4) — parent
- [x] T2 Detail panel, polling, retry, list badge and filter, warning (S1-S5) — parent
- [x] T3 Screen cycle against habilitación, mutations, review — parent

## Log

- L1 (user, 2026-12-23): "si armemos el plan"
- L2 (user): about the PDF, "eso todavia no," then "es que en el portal ya esta el pdf entonces que lo descargue dsde alla"
- L3 (user): asked "no era mas eficeinte por ejemplo un botn que fuera para envia la factura ya confimrada"; kept the automatic send plus Reintentar.
- L4 (user): "el 2 para que?" about the CUFE copy button -> removed.
- L5 (user): "dale" to: DIAN state in the detail, Reintentar, filter in Operaciones, warning before confirming an M2 sale.
- L6 T1: 456 combinations of a real row (rolled back) gave the same state in the detail rule and the list filter. Backend jest 1144 passed, tsc clean.
- L7 T1 commit 844a7e7. T2 written by a worker, read by the parent: vitest 348 passed, build clean. Slice boundary: backend commit, then frontend commit; delivered in one PR.
- L8 T3: screen cycle and mutations in britek-screen-evidencia.md. Native review not due (medium risk). Finding for PR 4: Britek only required the city.
- L9 Risk map by jd-judge-a: no blockers. Fixed: the M2 dialog could be accepted with scans still queued. Not fixed: a failed poll shows no error while in process.
- L10 (user): "no me gusta que ambos esten en verde, es confuso" -> "Aceptada" is blue, in the list and the detail.
