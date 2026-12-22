# Britek e-invoicing, PR 2: send (backend only)

Branch `feat/britek-send`. Habilitación only. No screen, PDF or credit notes (PR 3 and later). The three PRs deploy together.

## Specs

- S1 Confirming a POSO stays as today (sale + `pending` row). The cashier never waits for Britek. A `@Cron` (`@nestjs/schedule`) every 5 seconds processes due rows; a run never overlaps the previous one.
- S2 New column `electronic_invoice.next_check_at` (nullable, default now, indexed with status). Null means "do not touch by itself". Additive migration.
- S3 Without CUFE → register (`RegistrarDocumento`); with CUFE → consult (`ConsultaEstadoDocumento`) only.
- S4 Outcomes:
  | Britek answer | Status | Next check |
  |---|---|---|
  | Register `true` | pending, CUFE stored | 10 s |
  | Consult `00` | sent | never |
  | Consult `89` | rejected, keep the "Rechazo" rules | never |
  | Consult anything else (`30`, `12`, `22`, empty) | pending | 10 s up to 1 min, then 1, 5, 30 min |
  | Register `false` on the first attempt | rejected | never |
  | "El Documento Ya Existe", no CUFE | pending, "revisar en el portal" | never |
  | No answer to a register | pending | 1, 5, 30 min |
- S5 Before registering: lock the document, check it is still `confirmed`, add 1 to `attempts`, in one transaction. A row is claimed before processing so it is never processed twice.
- S6 Missing Britek configuration: the worker does nothing, no attempt is counted, the sale works. Env: `BRITEK_URL`, `BRITEK_NIT_EMISOR`, `BRITEK_USER`, `BRITEK_PASSWORD_HASH`.
- S7 Invoice data: number without leading zeros and without prefix; customer from its record (NIT with check digit); address and city from the sale's branch; base and IVA from the stored line values (no recalculation); régimen and responsabilidad from the record, else `49` / `R-99-PN`; optional fields only when present; `CodigoDetalle` not sent. ID codes: CC 13, NIT 31, CE 22, PAS 41, TI 12, RC 11; jurídica 1, natural 2; CO, document type 01, operation 10, COP, tax 01.
- S8 `POST /documents/:id/electronic-invoice/retry` (permission `document.create.POSO`: whoever can make the M2 sale): a rejected invoice goes back to `pending` and drops its CUFE; a pending one is due now; `sent` or a voided document is refused. Contract in `backend/src/contracts/`.

## Tasks

- [x] T1 Habilitación check of line rounding (3 units at 49,900) (S7) — parent
- [x] T2 Migration `next_check_at` (S2) — parent
- [x] T3 XML builder and response reader, with tests (S3, S4, S7) — parent
- [x] T4 Status rules and processing of one invoice, with tests (S4, S5, S6) — parent
- [x] T5 Cron worker and retry endpoint, with tests (S1, S8); fix `strategy-flags.spec.ts`; `backend/CLAUDE.md` — parent
- [x] T6 Real sale from the screen against habilitación, mutations, review — parent + verify

## Log

- L1 (user, 2026-12-22): "lo que quiero ahcer es la integracion que y afuncion en psotamn integrarla aqui en el proyecto,"
- L2 (user, 2026-12-22): "pero es que igual van a ver centas ene l futuroi entonces de que me sirve cuidarme ahora si sio si va a escalr? entonces quiero saber cual es la emjor ocpon"
- L3 (user, 2026-12-22): "ok dale" to the detailed plan: migration, `@nestjs/schedule`, first-attempt `false` = rejected, retry by whoever can sell POS.
- L4 Proposed for PR 3, not yet confirmed: sales list filter "rejected or pending invoice".
- L5 Habilitación facts: final answer 00/89 arrives 12-18 s after register; intermediate codes 30, 12, 22 and empty; repeated accepted number answers only "Ya Existe" without CUFE; a second register was accepted while the first was still code 12; Britek ignores `ValorTotalNeto`. Test numbers used: 900001-900005, 910011, 910012, 910021, 910022.
- L7 T3 decisions: regime 48 when the record says IVA responsible, else 49; responsibility O-47 for simple regime (rst), else R-99-PN. "First attempt" for rejecting a `false` means no earlier attempt could have reached Britek (none, or the last one was refused or rejected 89).
- L8 T6: screen cycle against habilitación and mutations in britek-send-evidencia.md. The dev server has no BRITEK_* in .env; a temporary second backend got them from the Postman collection and was stopped. Client "Prueba jhon" document fixed in dev.
- L9 Review review-1aee0e8783fa8b46 approved with advisory findings; fixed: re-register delay (R4-001), retry undoing a claim (R1/R3-002), mixed address (R3-005), CUFE logged (R4-005), personal ID removed from evidence.
- L10 Independent verify found D1 (early retry) and D3 (old NIT with digit), fixed in b95ddfa. D2 (DIAN rejects a repeated register while an earlier one was in doubt, leaving the sale voidable): user chose "No, dejarlo como está"; known risk, not fixed.
- L11 (user): "dale" to adding `has_unanswered_send` (supersedes L10 D2): with it set, `89`/`false` never reject; pending, no next check.
- L12 (user): "otra caosa que quiero agregar es que de forma visaul informar como el estado final de la factura , el estado final obivamente de la dian" -> PR 3.
- L13 Reviews review-1aee0e8783fa8b46 and review-572d1017766b3795 approved (second after one correction: the doubt now survives "Ya existe"). Open follow-ups: no test for the flag passed to consult; a `false` while in doubt retries every 30 min with no portal hint; no in-app way to resolve an `89` in doubt. The screen sale was not repeated after the post-review fixes.
- L14 (user): "dale" to reading the withholding agent type: O-13/O-15/O-23, before O-47 (Britek takes one code; `O-13;O-47` was rejected in habilitación; O-13, O-15, O-23 accepted).
- L15 Judgment Day (tree c14a8095): APPROVED, no severe rows. User: "dale" to fixing three warnings: a send that never connected no longer marks doubt; tests for the stored doubt flag; tests for XML amounts and tag order.
- L6 T1: 3x49900, 7x9900, 48x100 all accepted (00) with unit base = round(line base / qty, 2) and the stored line base/tax (910031-910033). Only notification FAJ43b.
