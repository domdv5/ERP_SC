import { ElectronicInvoiceStatus, Prisma } from '@prisma/client';
import type { ConsultResult, RegisterResult } from './britek-response';

type InvoiceUpdate = Prisma.ElectronicInvoiceUpdateInput;

/** `inDoubt`: un envío anterior pudo haber llegado a Britek. */
export interface RegisterAttempt {
  attempts: number;
  inDoubt: boolean;
}

const inSeconds = (now: Date, seconds: number) =>
  new Date(now.getTime() + seconds * 1000);

function registerDelay(attempts: number): number {
  // La DIAN tarda hasta 18 s: repetir antes puede registrar la factura dos veces
  return [60, 300][attempts - 1] ?? 1800;
}

function consultDelay(secondsSinceSent: number): number {
  if (secondsSinceSent < 60) return 10;
  if (secondsSinceSent < 600) return 60;
  if (secondsSinceSent < 3600) return 300;
  return 1800;
}

export function afterRegister(
  result: RegisterResult,
  { attempts, inDoubt }: RegisterAttempt,
  now: Date,
): InvoiceUpdate {
  if (result.kind === 'registered') {
    return {
      cufe: result.cufe,
      hasUnansweredSend: inDoubt,
      lastResponseCode: 'registered',
      lastResponseMessage: null,
      nextCheckAt: inSeconds(now, 10),
    };
  }
  if (result.kind === 'exists') {
    return {
      hasUnansweredSend: true,
      lastResponseCode: 'exists',
      lastResponseMessage: 'Ya existe en la DIAN: revisar en el portal',
      nextCheckAt: null,
    };
  }
  if (result.kind === 'not_sent') {
    return {
      hasUnansweredSend: inDoubt,
      lastResponseCode: 'not_sent',
      lastResponseMessage: 'No se pudo conectar con Britek',
      nextCheckAt: inSeconds(now, registerDelay(attempts)),
    };
  }
  if (result.kind === 'refused' && !inDoubt) {
    return {
      status: ElectronicInvoiceStatus.rejected,
      lastResponseCode: 'refused',
      lastResponseMessage: result.message,
      nextCheckAt: null,
    };
  }
  return {
    hasUnansweredSend: true,
    lastResponseCode: 'no_answer',
    lastResponseMessage:
      result.kind === 'refused' ? result.message : 'Britek no respondió',
    nextCheckAt: inSeconds(now, registerDelay(attempts)),
  };
}

export function afterConsult(
  { code, message }: ConsultResult,
  sentToBritekAt: Date,
  now: Date,
  inDoubt = false,
): InvoiceUpdate {
  const answer = { lastResponseCode: code, lastResponseMessage: message };

  if (code === '00') {
    return {
      ...answer,
      status: ElectronicInvoiceStatus.sent,
      sentAt: now,
      nextCheckAt: null,
    };
  }
  // El rechazo es del último envío: el que quedó sin respuesta pudo entrar
  if (code === '89' && inDoubt) {
    return {
      ...answer,
      lastResponseMessage: `La DIAN rechazó, pero un envío anterior quedó sin respuesta: revisar en el portal. ${message}`,
      nextCheckAt: null,
    };
  }
  if (code === '89') {
    return {
      ...answer,
      status: ElectronicInvoiceStatus.rejected,
      nextCheckAt: null,
    };
  }
  const age = (now.getTime() - sentToBritekAt.getTime()) / 1000;
  return { ...answer, nextCheckAt: inSeconds(now, consultDelay(age)) };
}
