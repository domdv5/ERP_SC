import { randomBytes } from 'node:crypto';

const DRAFT_NUMBER_PREFIX = 'BORR-';

// Solo letras: buscar un consecutivo en el listado no debe traer borradores
export function createDraftNumber(): string {
  const letters = Array.from(randomBytes(24), (byte) =>
    String.fromCharCode(97 + (byte % 26)),
  ).join('');
  return `${DRAFT_NUMBER_PREFIX}${letters}`;
}
