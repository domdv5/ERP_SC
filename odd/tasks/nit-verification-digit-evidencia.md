# Evidence — NIT verification digit (2026-12-12)

## Counts (uncommitted tree, branch feat/nit-verification-digit)
- backend jest: 92 suites, 976/976 · `tsc --noEmit` OK · build OK
- frontend vitest: 46 files, 315/315 · build OK

## Verdict per spec (gentle-ai-verify, dev DB + browser)
- S1 PASS — 70695497→3, 890942766→4, 800197268→4 (independent formula).
- S2 PASS — NIT `900.123.185-7` → `900123185` (201); `900123185-8` → 400 "El dígito de verificación no corresponde al NIT", nothing written; CC `123456B` → 400 "El número de documento solo puede tener números"; PAS `ab 123.456` → `AB123456`; empty → 400 "El número de documento es obligatorio"; duplicate `900123185` / `900123185-7` → 409 "Ya existe un registro con ese valor", no second row; PATCH only phone → 200; PATCH only type/number applies the rule to the final pair.
- S3 PASS — `900.123.185-7`, `900 123 185 - 7`, `123.185` find the row.
- S4 PASS — list `900123185-7`; PDF (PV 000026, voided after) prints `Nit: NIT 900123185-7`. Old CM 000073 prints its stored dirty number as is.
- S5 PASS — live "DV: 7" at 375/768/1280, gone on CC, no horizontal scroll.
- S6 PASS, then DROPPED by the owner (script removed: only test data exists) — dry-run 44 rows: 1 to clean (9100001111-5), 0 collisions, 17 rejected (9 NIT wrong DV, 8 CC with letters). Forced collision on a ZZ row: listed, untouched. `--apply` never run.

## Mutation proof
| Mutation | Result | Caught by |
|---|---|---|
| Skip NIT DV check | DETECTED | `cleanDocumentNumber › NIT con dígito equivocado`, service create 400 |
| Letters allowed in CC | DETECTED | `CC con letras: error` (+2) |
| Weight 7 → 9 | DETECTED | 6 tests |
| Weight 71 → 73 (backend and frontend) | DETECTED after adding long NITs | `NIT largo 123456789012345` / frontend `it.each` |
| Weight 43 → 45 (backend and frontend) | DETECTED after adding long NITs | 3 tests each side |
| Residue rule `> 1` → `> 2` | DETECTED after adding `8` → 9 | both sides |
| Create without cleaning | DETECTED | service spec |
| Update without cleaning / wrong stored type | DETECTED | service spec |
| Search without normalizing | DETECTED | service spec |
| PDF header without format | NOT DETECTED | no header test; verified live only (format logic itself is tested) |

## Not verified
- Script collision logic has no automated test (verified live on a ZZ row).
- Frontend mutations beyond the formula weights/residue.
