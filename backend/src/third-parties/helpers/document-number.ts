import { BadRequestException } from '@nestjs/common';

// Pesos de la DIAN, del dígito de la derecha hacia la izquierda
const DIAN_WEIGHTS = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71];

const DIGITS_ONLY_TYPES = ['CC', 'TI', 'RC', 'CE'];

export function calculateVerificationDigit(nit: string): number {
  const remainder =
    nit
      .split('')
      .reverse()
      .reduce(
        (sum, digit, index) => sum + Number(digit) * DIAN_WEIGHTS[index],
        0,
      ) % 11;
  return remainder > 1 ? 11 - remainder : remainder;
}

function assertNotEmpty(value: string): void {
  if (!value) {
    throw new BadRequestException('El número de documento es obligatorio');
  }
}

function assertNitLength(nit: string): void {
  if (nit.length > DIAN_WEIGHTS.length) {
    throw new BadRequestException('El NIT no puede tener más de 15 dígitos');
  }
}

function cleanNit(rawNumber: string): string {
  const value = rawNumber.replace(/[\s.,]/g, '');
  assertNotEmpty(value);
  // Solo el guion indica que viene con dígito; sin guion todo es el NIT
  const withDigit = /^(\d+)-(\d)$/.exec(value);
  if (withDigit) {
    const [, nit, digit] = withDigit;
    assertNitLength(nit);
    if (calculateVerificationDigit(nit) !== Number(digit)) {
      throw new BadRequestException(
        'El dígito de verificación no corresponde al NIT',
      );
    }
    return nit;
  }
  if (!/^\d+$/.test(value)) {
    throw new BadRequestException(
      'El número de documento solo puede tener números',
    );
  }
  assertNitLength(value);
  return value;
}

export function cleanDocumentNumber(
  documentType: string,
  rawNumber: string,
): string {
  if (documentType === 'NIT') return cleanNit(rawNumber);

  const value = rawNumber.replace(/[\s.-]/g, '');
  assertNotEmpty(value);

  if (DIGITS_ONLY_TYPES.includes(documentType)) {
    if (!/^\d+$/.test(value)) {
      throw new BadRequestException(
        'El número de documento solo puede tener números',
      );
    }
    return value;
  }

  if (documentType === 'PAS') {
    const passport = value.toUpperCase();
    if (!/^[A-Z0-9]+$/.test(passport)) {
      throw new BadRequestException(
        'El pasaporte solo puede tener letras y números',
      );
    }
    return passport;
  }

  return value;
}

export function formatDocumentNumber(
  documentType: string,
  documentNumber: string,
): string {
  // Un NIT viejo puede seguir guardado con su dígito hasta correr el script de limpieza
  if (documentType !== 'NIT' || !/^\d+$/.test(documentNumber)) {
    return documentNumber;
  }
  return `${documentNumber}-${calculateVerificationDigit(documentNumber)}`;
}
