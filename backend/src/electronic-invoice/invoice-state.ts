import {
  DocumentStatus,
  ElectronicInvoiceStatus,
  Prisma,
} from '@prisma/client';
import type {
  ElectronicInvoice,
  ElectronicInvoiceState,
} from '@/contracts/electronic-invoice';

export const INVOICE_STATE_SELECT = {
  status: true,
  lastResponseCode: true,
  lastResponseMessage: true,
  lastAttemptAt: true,
  nextCheckAt: true,
  createdAt: true,
} satisfies Prisma.ElectronicInvoiceSelect;

export type InvoiceRow = Prisma.ElectronicInvoiceGetPayload<{
  select: typeof INVOICE_STATE_SELECT;
}>;

const REVIEW_AFTER_MS = 60 * 60_000;
const NO_REPLY_CODES = ['no_answer', 'not_sent'];
// Con estos códigos el último intento ya terminó: no se está esperando a la DIAN
const FINISHED_ATTEMPT_CODES = ['refused', '89', ...NO_REPLY_CODES];

function isWaitingForNextSend(invoice: InvoiceRow, now: Date): boolean {
  return (
    invoice.status === ElectronicInvoiceStatus.pending &&
    NO_REPLY_CODES.includes(invoice.lastResponseCode ?? '') &&
    invoice.nextCheckAt !== null &&
    invoice.nextCheckAt > now
  );
}

// La misma regla vive en `inProcessFilter` y `needsReviewFilter`: cambiarlas juntas
function isInProcess(invoice: InvoiceRow, now: Date): boolean {
  const reviewLimit = new Date(now.getTime() - REVIEW_AFTER_MS);
  if (!invoice.nextCheckAt || invoice.nextCheckAt < reviewLimit) return false;
  if (isWaitingForNextSend(invoice, now)) {
    return invoice.createdAt >= reviewLimit;
  }
  return (
    !invoice.lastAttemptAt ||
    invoice.lastAttemptAt >= reviewLimit ||
    FINISHED_ATTEMPT_CODES.includes(invoice.lastResponseCode ?? '')
  );
}

function inProcessFilter(now: Date): Prisma.ElectronicInvoiceWhereInput {
  const reviewLimit = new Date(now.getTime() - REVIEW_AFTER_MS);
  return {
    status: ElectronicInvoiceStatus.pending,
    nextCheckAt: { gte: reviewLimit },
    AND: [
      {
        OR: [
          { lastResponseCode: null },
          { lastResponseCode: { notIn: NO_REPLY_CODES } },
          { nextCheckAt: { lte: now } },
          { createdAt: { gte: reviewLimit } },
        ],
      },
      {
        OR: [
          { lastAttemptAt: null },
          { lastAttemptAt: { gte: reviewLimit } },
          { lastResponseCode: { in: FINISHED_ATTEMPT_CODES } },
        ],
      },
    ],
  };
}

function needsReviewFilter(now: Date): Prisma.ElectronicInvoiceWhereInput {
  const reviewLimit = new Date(now.getTime() - REVIEW_AFTER_MS);
  return {
    status: ElectronicInvoiceStatus.pending,
    OR: [
      { nextCheckAt: null },
      { nextCheckAt: { lt: reviewLimit } },
      {
        lastResponseCode: { in: NO_REPLY_CODES },
        nextCheckAt: { gt: now },
        createdAt: { lt: reviewLimit },
      },
      {
        lastResponseCode: { notIn: FINISHED_ATTEMPT_CODES },
        lastAttemptAt: { lt: reviewLimit },
      },
    ],
  };
}

function getState(invoice: InvoiceRow, now: Date): ElectronicInvoiceState {
  if (invoice.status === ElectronicInvoiceStatus.sent) return 'accepted';
  if (invoice.status === ElectronicInvoiceStatus.rejected) return 'rejected';
  return isInProcess(invoice, now) ? 'in_process' : 'needs_review';
}

/** Lo que ve el usuario de la factura electrónica. */
export function getInvoiceView(
  invoice: InvoiceRow,
  now = new Date(),
): ElectronicInvoice {
  const state = getState(invoice, now);
  const canRetry = state === 'rejected' || isWaitingForNextSend(invoice, now);
  const showMessage = canRetry || state === 'needs_review';
  return {
    state,
    message: showMessage ? invoice.lastResponseMessage : null,
    canRetry,
  };
}

/** Cambia la fila guardada por lo que ve el usuario; una venta anulada ya no muestra su factura. */
export function withInvoiceView<
  T extends { status: DocumentStatus; electronicInvoice?: InvoiceRow | null },
>(document: T) {
  const { electronicInvoice, ...rest } = document;
  const isVisible = document.status === DocumentStatus.confirmed;
  return {
    ...rest,
    electronicInvoice:
      isVisible && electronicInvoice ? getInvoiceView(electronicInvoice) : null,
  };
}

export function buildInvoiceStateFilter(
  state: ElectronicInvoiceState,
  now = new Date(),
): Prisma.ElectronicInvoiceWhereInput {
  if (state === 'accepted') return { status: ElectronicInvoiceStatus.sent };
  if (state === 'rejected') return { status: ElectronicInvoiceStatus.rejected };
  if (state === 'in_process') return inProcessFilter(now);
  return needsReviewFilter(now);
}
