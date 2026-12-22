import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import type { ElectronicInvoice } from '@/contracts/electronic-invoice';
import { matchContract } from '@/common/types/as-json';
import {
  DocumentStatus,
  ElectronicInvoiceStatus,
  Prisma,
} from '@prisma/client';
import { lockDocumentStatus } from '@/documents/helpers/document-guards.helpers';
import { PrismaService } from '@/prisma/prisma.service';
import { BritekClient } from './britek.client';
import { buildInvoiceData } from './invoice-data';
import { afterConsult, afterRegister } from './invoice-status';

// Mientras dura el envío nadie más toma la factura
const CLAIM_MS = 60_000;
const BATCH_SIZE = 20;

const INVOICE_DOCUMENT_SELECT = {
  number: true,
  notes: true,
  total: true,
  thirdParty: {
    select: {
      name: true,
      email: true,
      phone: true,
      address: true,
      documentType: true,
      documentNumber: true,
      personType: true,
      ivaResponsible: true,
      taxRegime: true,
      withholdingAgentType: true,
      city: { select: { code: true, departmentCode: true } },
    },
  },
  customerBranch: {
    select: {
      address: true,
      phone: true,
      city: { select: { code: true, departmentCode: true } },
    },
  },
  documentItems: {
    select: {
      quantity: true,
      subtotal: true,
      taxAmount: true,
      product: { select: { description: true } },
    },
  },
} as const;

function isBeingSent(invoice: {
  lastResponseCode: string | null;
  lastAttemptAt: Date | null;
}): boolean {
  if (invoice.lastResponseCode !== 'sending') return false;
  return Date.now() - (invoice.lastAttemptAt?.getTime() ?? 0) < CLAIM_MS;
}

// Con un registro en duda, repetirlo antes de tiempo puede facturar dos veces
function nextRetryAt(invoice: {
  cufe: string | null;
  lastResponseCode: string | null;
  lastAttemptAt: Date | null;
}): Date {
  const inDoubt =
    !invoice.cufe &&
    ['no_answer', 'sending'].includes(invoice.lastResponseCode ?? '');
  const earliest = inDoubt
    ? (invoice.lastAttemptAt?.getTime() ?? 0) + CLAIM_MS
    : 0;
  return new Date(Math.max(Date.now(), earliest));
}

@Injectable()
export class ElectronicInvoiceService {
  private readonly logger = new Logger(ElectronicInvoiceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly britek: BritekClient,
  ) {}

  async findDueIds(): Promise<string[]> {
    const invoices = await this.prisma.electronicInvoice.findMany({
      where: {
        status: ElectronicInvoiceStatus.pending,
        nextCheckAt: { lte: new Date() },
      },
      orderBy: { nextCheckAt: 'asc' },
      take: BATCH_SIZE,
      select: { id: true },
    });
    return invoices.map((invoice) => invoice.id);
  }

  async retry(documentId: string) {
    const invoice = await this.prisma.$transaction((tx) =>
      this.markDueNow(tx, documentId),
    );
    const { status, attempts, cufe, lastResponseMessage } = invoice;
    return matchContract<ElectronicInvoice>()({
      status,
      attempts,
      cufe,
      lastResponseMessage,
    });
  }

  // Reabre una rechazada o adelanta una pendiente; el envío lo hace el cron
  private async markDueNow(tx: Prisma.TransactionClient, documentId: string) {
    const status = await lockDocumentStatus(tx, documentId);
    if (status !== DocumentStatus.confirmed) {
      throw new BadRequestException(
        'Solo se envía la factura de una venta confirmada',
      );
    }
    const invoice = await tx.electronicInvoice.findUnique({
      where: { documentId },
    });
    if (!invoice) {
      throw new BadRequestException('Esta venta no tiene factura electrónica');
    }
    if (invoice.status === ElectronicInvoiceStatus.sent) {
      throw new BadRequestException('La factura electrónica ya fue enviada');
    }
    if (isBeingSent(invoice)) return invoice;

    const rejected = invoice.status === ElectronicInvoiceStatus.rejected;
    return tx.electronicInvoice.update({
      where: { documentId },
      data: {
        ...(rejected && {
          status: ElectronicInvoiceStatus.pending,
          cufe: null,
        }),
        nextCheckAt: nextRetryAt(invoice),
      },
    });
  }

  async process(invoiceId: string): Promise<void> {
    const claimedUntil = await this.claim(invoiceId);
    if (!claimedUntil) return;

    const invoice = await this.prisma.electronicInvoice.findUniqueOrThrow({
      where: { id: invoiceId },
    });
    if (invoice.cufe) {
      await this.consult(invoice, invoice.cufe);
      return;
    }
    await this.register(invoice, claimedUntil);
  }

  private async claim(invoiceId: string): Promise<Date | null> {
    const now = new Date();
    const claimedUntil = new Date(now.getTime() + CLAIM_MS);
    const claimed = await this.prisma.electronicInvoice.updateMany({
      where: {
        id: invoiceId,
        status: ElectronicInvoiceStatus.pending,
        nextCheckAt: { lte: now },
      },
      data: { nextCheckAt: claimedUntil },
    });
    return claimed.count === 1 ? claimedUntil : null;
  }

  private async consult(
    invoice: {
      id: string;
      lastAttemptAt: Date | null;
      hasUnansweredSend: boolean;
    },
    cufe: string,
  ) {
    const result = await this.britek.consult(cufe);
    const now = new Date();
    // Si otro proceso ya cambió el CUFE o el estado, esta respuesta es vieja
    await this.prisma.electronicInvoice.updateMany({
      where: {
        id: invoice.id,
        cufe,
        status: ElectronicInvoiceStatus.pending,
      },
      data: afterConsult(
        result,
        invoice.lastAttemptAt ?? now,
        now,
        invoice.hasUnansweredSend,
      ),
    });
  }

  private async register(
    invoice: {
      id: string;
      documentId: string;
      attempts: number;
      lastResponseCode: string | null;
      hasUnansweredSend: boolean;
    },
    claimedUntil: Date,
  ) {
    const document = await this.prisma.document.findUniqueOrThrow({
      where: { id: invoice.documentId },
      select: INVOICE_DOCUMENT_SELECT,
    });
    const data = buildInvoiceData(document);

    if (!(await this.startAttempt(invoice, claimedUntil))) return;

    const result = await this.britek.register(data);
    // Si falla el guardado, el CUFE queda al menos en el log
    if (result.kind === 'registered') {
      this.logger.log(`Factura ${data.number} registrada: ${result.cufe}`);
    }
    const attempt = {
      attempts: invoice.attempts + 1,
      // 'sending' sin resultado = el proceso se cortó a mitad del envío
      inDoubt:
        invoice.hasUnansweredSend || invoice.lastResponseCode === 'sending',
    };
    await this.prisma.electronicInvoice.update({
      where: { id: invoice.id },
      data: afterRegister(result, attempt, new Date()),
    });
  }

  // Bloquea la venta como la anulación: así no se anula mientras se envía
  private startAttempt(
    { id, documentId }: { id: string; documentId: string },
    claimedUntil: Date,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const status = await lockDocumentStatus(tx, documentId);
      const confirmed = status === DocumentStatus.confirmed;
      // Un reintento en el medio mueve la fecha: ya no es nuestra
      const held = await tx.electronicInvoice.updateMany({
        where: { id, nextCheckAt: claimedUntil },
        data: { nextCheckAt: claimedUntil },
      });
      if (held.count === 0) return false;

      await tx.electronicInvoice.update({
        where: { id },
        data: confirmed
          ? {
              attempts: { increment: 1 },
              lastAttemptAt: new Date(),
              lastResponseCode: 'sending',
            }
          : { nextCheckAt: null },
      });
      return confirmed;
    });
  }
}
