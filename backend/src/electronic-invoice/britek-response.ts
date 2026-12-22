export type RegisterResult =
  | { kind: 'registered'; cufe: string }
  | { kind: 'exists'; message: string }
  | { kind: 'refused'; message: string }
  | { kind: 'not_sent' }
  | { kind: 'unknown' };

export interface ConsultResult {
  code: string;
  message: string;
}

const decode = (text: string) =>
  text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) =>
      String.fromCodePoint(parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');

// Solo etiquetas con texto: los prefijos de namespace cambian entre respuestas
function readTags(xml: string, tag: string): string[] {
  const pattern = new RegExp(
    `<(?:\\w+:)?${tag}(?: [^<>]*[^/<>])?>([^<]*)<`,
    'g',
  );
  return [...xml.matchAll(pattern)]
    .map((match) => decode(match[1]).trim())
    .filter(Boolean);
}

export function readRegisterResponse(xml: string): RegisterResult {
  const results = readTags(xml, 'Resultado');
  if (!results.length) return { kind: 'unknown' };

  const [cufe] = readTags(xml, 'Cufe');
  if (results.every((result) => result === 'true')) {
    return cufe ? { kind: 'registered', cufe } : { kind: 'unknown' };
  }

  const messages = [...readTags(xml, 'Mensaje'), ...readTags(xml, 'string')];
  const exists = messages.find((message) => /ya existe/i.test(message));
  if (exists) return { kind: 'exists', message: exists };
  return { kind: 'refused', message: messages.join(' ') };
}

export function readConsultResponse(xml: string): ConsultResult {
  const [code = ''] = readTags(xml, 'Codigo');
  const rejections = readTags(xml, 'string').filter((rule) =>
    rule.includes('Rechazo'),
  );
  const [description = ''] = readTags(xml, 'Descripcion');

  return { code, message: rejections.join('\n') || description };
}
