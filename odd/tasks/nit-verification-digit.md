# NIT verification digit and clean document numbers

The third party's document number is stored clean (per document type) and the NIT verification digit (DV) is calculated, never stored. Preparation for the Britek e-invoicing integration. Branch `feat/nit-verification-digit`. No migration, no schema change.

## Specs
- S1 — `calculateVerificationDigit(nit)` with the DIAN formula (weights 3,7,13,17,19,23,29,37,41,43,47,53,59,67,71 from the right; sum % 11; result > 1 → 11 − result, else result). Examples: `70695497` → `3` (company NIT), `890942766` → `4` (Britek example). User: "o se va a calcular en tiempo de ejecución o se va a guardar en la bd cuando se crea un cliente" → decided: calculated, not stored.
- S2 — On create and update of a third party, `documentNumber` is cleaned according to `documentType` before saving:
  - `NIT`: digits only (remove dots, spaces, commas). If it comes with a DV (`900123185-7`), verify it; correct → store without the DV (`900123185`); wrong → 400 `El dígito de verificación no corresponde al NIT`.
  - `CC`, `TI`, `RC`, `CE`: digits only after removing dots, spaces and dashes; any letter → 400 `El número de documento solo puede tener números`.
  - `PAS`: uppercase letters and digits, spaces/dots/dashes removed (`ab 123.456` → `AB123456`).
  - Empty after cleaning → 400 (same message as today's required check, or `El número de documento es obligatorio`).
  - The unique check (duplicate third party) uses the clean value, so `900123185-7` and `900123185` are the same third party.
- S3 — Search by document in `GET /third-parties` also matches when the user types the number with dots or dash (`900.123.185-7` finds `900123185`).
- S4 — Display: the NIT shows with its calculated DV as `900123185-7` in the third-party list, the detail, and the document PDF header (`Nit: NIT 900123185-7`). Other types show as stored.
- S5 — Third-party form (create/edit): when the type is NIT, next to the number field a read-only "DV: n" is calculated live while typing. User: "yo edito por ejemplo el número, y en la edición lo pongo y me mostraría el dígito de verificación? o sea calculado en el momento?" → yes.
- S6 — DROPPED (L9): script to clean existing rows with the S2 rule: `--dry-run` by default (prints what would change), `--apply` writes. Rows that would collide on the unique number are listed and NOT touched (user decides). Rows that fail the rule (letters in a CC, wrong DV) are listed and not touched.

## Tasks
- T1 — Pure helpers `calculateVerificationDigit`, `cleanDocumentNumber`, `formatDocumentNumber` + tests (S1, S2 rule, S4 format). Route: inline (business rule). Commit: 6de9bc9
- T2 — Backend wiring: create/update use the cleaner + 400 messages, search normalization, list/detail/PDF display, cleanup script, backend/CLAUDE.md (S2–S4, S6). Route: nestjs-code-crafter. Commit: 6de9bc9 (done: jest 973/973, tsc OK, build OK)
- T3 — Frontend: live DV in the form, formatted NIT in list/detail, frontend/CLAUDE.md (S4, S5). Route: react-code-crafter. Commit: 0bc8d6d (done: build OK, vitest 312/312)
- T4 — Verification: backend tests + tsc + build, frontend build, API checks against dev DB, script dry-run. Route: gentle-ai-verify. Commit: — (done: S1–S6 PASS, see nit-verification-digit-evidencia.md)

## Log
- L1 (user, 2026-12-12): "por ahora hagamos algo basico no tenemos el digito de verificacion" / "antes de esa propuesta de la tabla y todo eso, quiero es arreglar ese tema del digito antes de esto, o se va a calcular en tiempo de ejecucion o se va a guardar en la bd cuando se crea un cliente o que?"
- L2 (decision, 2026-12-12): calculate at runtime, store NIT clean without DV. Discarded: a `verificationDigit` column (migration + risk of DV and NIT out of sync); an endpoint to compute DV (one request per keystroke for 9 multiplications).
- L3 (evidence, 2026-12-12, dev DB): 17 NIT (10 with `-DV`, 7 digits only); 25 CC (8 with letters, all test fixtures like `PVTEST…`, `COTA…`, `ZZ…`). Cleaning would create 1 collision: `COTA…398` / `COTB…398`.
- L4 (user, 2026-12-12): "pero es decir yo edito por ejemplo el numero, y en la edicion lo pongo y me mostraria el digito de verificacion?" → S5.
- L6 (evidence, 2026-12-12): T3 done. No detail page exists (detail = edit form, shows DV beside the field). Form toasts now show backend messages (they always showed a generic error before). Credits, excesses and PartySearchSuggestions still show the number without DV (out of scope, owner decides). Residue-2 gap found by the frontend worker; added `8` → 9 to the backend spec; mutation `> 1` → `> 2` now DETECTED.
- L7 (evidence, 2026-12-12): T2 done. Script `backend/scripts/clean-document-numbers.ts` (`pnpm run clean:document-numbers`, tsx, reuses cleanDocumentNumber). Dry-run on dev: 42 rows, 1 would be cleaned (NIT 9100001111-5), 0 collisions, 17 rejected and untouched (8 CC with letters, 9 NIT `91000010xx-n` with a wrong DV, test data). Update only runs the rule when the body touches type or number. Open risk: if the form always sends documentNumber, editing a dirty row blocks saving until the number is fixed — sent to T4.
- L8 (evidence, 2026-12-12): T4 S1–S6 PASS. Confirmed: the form always sends documentNumber on edit, so the 17 dirty dev rows cannot save any change until the number is fixed (owner decision pending). Long-NIT tests added on both sides; weights 71/43 mutations now detected. Counts: jest 976/976, vitest 315/315.
- L9 (user, 2026-12-12): "y pa que el script?" / "esos son datos de prueba no importan!" → script removed (no real data to clean; new saves already go through the rule). Same reason closes the dirty-rows question as option A: keep strict, dirty rows must fix their number to save.
- L10 (evidence, 2026-12-12): native review review-659a26751abb7b64 (risk + reliability) APPROVED on 6de9bc9..52b3e4c; 8 non-blocking findings. Fixed in b183ced: NIT over 15 digits → 400 `El NIT no puede tener más de 15 dígitos` (was NaN DV); search regex without leading `\s*` (backtracking); CLAUDE.md no longer claims old rows are clean. Accepted as is: strict edit on dirty rows (owner, L9); toasts now show every backend message; PDF header has no own test (formatDocumentNumber is tested, verified live); search strips a trailing -digit from any text (additive only). jest 977/977.
- L5 (correction, 2026-12-12): cleaning depends on type; passports keep letters; a CC with letters is an error, not silently stripped (could save a wrong number or collide). User: "listo dale!"
