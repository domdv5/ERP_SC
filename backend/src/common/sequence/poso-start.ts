import { DocumentType } from '@/common/enums';
import type { SequenceKey } from './sequence.service';

const USAGE_MESSAGE =
  'Uso: pnpm set-poso-start <último número usado> (entero de 0 a 999998)';
// El siguiente número debe caber en 6 dígitos; subir de más no se puede deshacer
const MAX_LAST_NUMBER = 999998;

type SequenceClient = {
  $queryRaw(
    query: TemplateStringsArray,
    ...values: unknown[]
  ): PromiseLike<unknown>;
};

/** Fija el último número de factura de venta ya usado y devuelve el siguiente. Solo sube el consecutivo. */
export async function setPosoStart(
  client: SequenceClient,
  args: string[],
): Promise<string> {
  const lastNumber = parseLastNumber(args);
  const wasRaised = await raiseSequence(client, DocumentType.POSO, lastNumber);

  if (!wasRaised) {
    throw new Error(
      `El consecutivo de facturas ya va más adelante de ${lastNumber}: solo se puede subir`,
    );
  }
  return String(lastNumber + 1).padStart(6, '0');
}

function parseLastNumber(args: string[]): number {
  const [text] = args;
  if (args.length !== 1 || !/^\d+$/.test(text)) throw new Error(USAGE_MESSAGE);

  const lastNumber = Number(text);
  if (lastNumber > MAX_LAST_NUMBER) throw new Error(USAGE_MESSAGE);
  return lastNumber;
}

// La comparación va en el mismo UPDATE: dos ejecuciones a la vez nunca bajan el consecutivo
async function raiseSequence(
  client: SequenceClient,
  key: SequenceKey,
  lastNumber: number,
): Promise<boolean> {
  const rows = (await client.$queryRaw`
    INSERT INTO "sequence" ("key", "last_value") VALUES (${key}, ${lastNumber})
    ON CONFLICT ("key") DO UPDATE SET "last_value" = EXCLUDED."last_value"
    WHERE "sequence"."last_value" <= EXCLUDED."last_value"
    RETURNING "last_value"
  `) as unknown[];
  return rows.length > 0;
}
