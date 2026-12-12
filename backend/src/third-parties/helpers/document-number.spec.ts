import { BadRequestException } from '@nestjs/common';
import {
  calculateVerificationDigit,
  cleanDocumentNumber,
  formatDocumentNumber,
} from './document-number';

const expectBadRequest = (run: () => unknown, message: string) => {
  expect(run).toThrow(BadRequestException);
  expect(run).toThrow(message);
};

describe('calculateVerificationDigit', () => {
  it('calcula el dígito de NIT reales', () => {
    expect(calculateVerificationDigit('70695497')).toBe(3);
    expect(calculateVerificationDigit('890942766')).toBe(4);
  });

  it('residuo 0 y 1 dan el residuo mismo; desde 2 da 11 menos el residuo', () => {
    expect(calculateVerificationDigit('15')).toBe(0);
    expect(calculateVerificationDigit('4')).toBe(1);
    expect(calculateVerificationDigit('8')).toBe(9);
    expect(calculateVerificationDigit('2')).toBe(5);
    expect(calculateVerificationDigit('800197268')).toBe(4);
  });

  it.each([
    ['9100001111', 5],
    ['1234567891', 1],
    ['123456789012345', 2],
  ])('NIT largo %s usa todos los pesos → %i', (nit, digit) => {
    expect(calculateVerificationDigit(nit)).toBe(digit);
  });
});

describe('cleanDocumentNumber', () => {
  it('NIT: quita puntos y espacios', () => {
    expect(cleanDocumentNumber('NIT', ' 70.695.497 ')).toBe('70695497');
  });

  it('NIT con dígito correcto: lo guarda sin el dígito', () => {
    expect(cleanDocumentNumber('NIT', '70.695.497-3')).toBe('70695497');
  });

  it('NIT con dígito equivocado: error', () => {
    expectBadRequest(
      () => cleanDocumentNumber('NIT', '70695497-9'),
      'El dígito de verificación no corresponde al NIT',
    );
  });

  it('NIT de más de 15 dígitos: error (la fórmula solo tiene 15 pesos)', () => {
    expectBadRequest(
      () => cleanDocumentNumber('NIT', '1234567890123456'),
      'El NIT no puede tener más de 15 dígitos',
    );
    expectBadRequest(
      () => cleanDocumentNumber('NIT', '1234567890123456-1'),
      'El NIT no puede tener más de 15 dígitos',
    );
  });

  it('NIT con letras: error', () => {
    expectBadRequest(
      () => cleanDocumentNumber('NIT', '70695A97'),
      'El número de documento solo puede tener números',
    );
  });

  it.each(['CC', 'TI', 'RC', 'CE'])(
    '%s: quita puntos, espacios y guiones',
    (documentType) => {
      expect(cleanDocumentNumber(documentType, '1.012-345 678')).toBe(
        '1012345678',
      );
    },
  );

  it('CC con letras: error, no las borra', () => {
    expectBadRequest(
      () => cleanDocumentNumber('CC', '123456B'),
      'El número de documento solo puede tener números',
    );
  });

  it('pasaporte: conserva letras en mayúscula', () => {
    expect(cleanDocumentNumber('PAS', 'ab 123.456-7')).toBe('AB1234567');
  });

  it('pasaporte con símbolos: error', () => {
    expectBadRequest(
      () => cleanDocumentNumber('PAS', 'AB#123'),
      'El pasaporte solo puede tener letras y números',
    );
  });

  it('vacío tras limpiar: error', () => {
    expectBadRequest(
      () => cleanDocumentNumber('CC', ' . - '),
      'El número de documento es obligatorio',
    );
  });
});

describe('formatDocumentNumber', () => {
  it('NIT: agrega el dígito calculado', () => {
    expect(formatDocumentNumber('NIT', '70695497')).toBe('70695497-3');
  });

  it('otros tipos: tal cual', () => {
    expect(formatDocumentNumber('CC', '1012345678')).toBe('1012345678');
  });

  it('NIT viejo guardado con guion: no duplica el dígito', () => {
    expect(formatDocumentNumber('NIT', '70695497-3')).toBe('70695497-3');
  });
});
