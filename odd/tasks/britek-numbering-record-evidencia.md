# Britek PR 1: evidence

## Automated
- Backend: jest 101 suites / 1043 tests, `tsc --noEmit` clean. Writer broke 8 rules on purpose: 8 detected.
- Frontend: vitest 339 tests, `pnpm run build` clean.

## On screen (dev database, commit 520e623)
All PASS: draft shows "Borrador"; deleted draft leaves no gap; confirm from checkout and detail; old numbered draft takes a new number; 2 and 6 parallel confirms give distinct consecutive numbers; double confirm of one draft uses one number; forced invoice-row failure uses none; void allowed (pending/0, rejected, no row) and blocked (sent, pending/1); POS and purchase number at draft; `set-poso-start` rejects lower and invalid values; 375/768/1280px.

## Native review
Approved (risk, reliability), lineage review-67f7e3915833eee4. Non-blocking:
- R3-001 (for PR 2): the sender must set a rejected invoice back to `pending` before resending, or an unanswered resend stays voidable.
- R3-002: no test pins `takesNumberAtConfirm` false on the real non-POSO strategies.

## Not tested
- Void while an invoice is being sent (no sender yet).
- More than 6 parallel confirms; server crash during confirm.
- COT/REM confirms, dark mode, printed PDF content.

## Pre-existing, seen during testing
- At 375px the "Confirmar" button sticks out of the card.
- Deleting from the detail page requests the deleted document again (404).
