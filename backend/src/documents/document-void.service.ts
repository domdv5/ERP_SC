import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DocumentStatus, DocumentType, MovementType } from '@/common/enums';
import { Prisma } from '@prisma/client';
import type { JwtPayload } from '@/common/types';
import { PrismaService } from '@/prisma/prisma.service';
import { undoCustomerCreditApplications } from './helpers/customer-credit.helpers';
import {
  SUPPLIER_PAYMENT_VOID_STATE,
  isActiveSupplierPaymentLink,
  VOIDED_SUPPLIER_PAYMENT_ROW,
} from './helpers/supplier-payment-links.helpers';
import {
  isActiveCustomerPaymentLink,
  CUSTOMER_PAYMENT_VOID_STATE,
  VOIDED_CUSTOMER_PAYMENT_ROW,
} from './helpers/customer-payment-links.helpers';
import {
  assertAvailableForReservation,
  RESERVATION_TYPES,
} from './helpers/reservation.helpers';
import { applyBinStockChange, applyStockChange } from './helpers/stock.helpers';
import { matchConvertedItemsByProduct } from './helpers/conversion.helpers';
import { assertDocumentPermission } from './helpers/document-guards.helpers';
import { resolveVoidReason } from './helpers/document-void-reason.helpers';
import { DocumentsQueryService } from './documents-query.service';
import { VoidDocumentDto } from './dto/index';
import {
  DOCUMENT_TO_VOID_INCLUDE,
  DocumentEffectsRegistry,
  DocumentToVoid,
  isReservationStrategy,
} from './strategies/index';

// Anular ventas es autoridad de cuentas (document.void.{TIPO}), no de quien las crea.
const SALE_VOID_TYPES: ReadonlySet<DocumentType> = new Set([
  DocumentType.POS,
  DocumentType.COT,
  DocumentType.POSO,
  DocumentType.REM,
]);

const NOT_CONFIRMED_MESSAGE = 'Solo se pueden anular documentos confirmados';
const PAYABLE_HAS_PAYMENTS_MESSAGE =
  'No se puede anular: la cuenta por pagar ya tiene pagos registrados';
const RECEIVABLE_HAS_PAYMENTS_MESSAGE =
  'No se puede anular: la cuenta por cobrar ya tiene pagos registrados';
const SUPPLIER_CREDIT_APPLIED_MESSAGE =
  'No se puede anular: la nota crédito generada por este documento ya fue aplicada a un pago';

type SupplierPaymentLink = Parameters<typeof isActiveSupplierPaymentLink>[0];
type CustomerPaymentLink = Parameters<typeof isActiveCustomerPaymentLink>[0];

type PayableToCheck = {
  paidAmount?: unknown;
  creditApplications: SupplierPaymentLink[];
  supplierPaymentAllocations: SupplierPaymentLink[];
};

type ReceivableToCheck = {
  paidAmount?: unknown;
  customerPaymentAllocations: CustomerPaymentLink[];
};

@Injectable()
export class DocumentVoidService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly effectsRegistry: DocumentEffectsRegistry,
    private readonly documentsQuery: DocumentsQueryService,
  ) {}

  /** Anular es genérico para todos los tipos: revierte los movimientos de inventario y borra las CxP/CxC del documento. */
  async voidConfirmedDocument(
    id: string,
    user: JwtPayload,
    dto: VoidDocumentDto = {},
  ) {
    const document = await this.findDocumentToVoidOrThrow(id);

    assertDocumentPermission(
      user,
      document.type,
      SALE_VOID_TYPES.has(document.type) ? 'void' : 'create',
    );

    const voidReason = resolveVoidReason(
      document.type,
      dto.reason,
      dto.reasonOther,
    );

    this.assertIsConfirmed(document.status);
    this.assertNotConvertedToSale(document);
    this.assertNothingPaid(document);

    await this.prisma.$transaction(
      async (tx) => {
        await this.claimDocument(tx, id, user, voidReason);

        const strategy = this.effectsRegistry.get(document.type);
        await strategy.assertCanVoid?.(tx, document);
        await strategy.undoEffects?.(tx, document, user.sub);

        await this.giveBackConvertedQuantities(tx, document);
        await this.reverseInventoryMovements(tx, id, document, user);
        await this.lockAccountsAndCredits(tx, id);
        await this.assertStillUnpaid(tx, id, document);
        await this.deletePaymentHistory(tx, id, document);
        await this.deleteAccountsAndCredits(tx, id, document);

        // POS/COT anulada: restituye los saldos a favor que la venta había
        // aplicado (restaura el balance y borra las aplicaciones).
        if (document.appliedCustomerCredits.length > 0) {
          await undoCustomerCreditApplications(tx, id);
        }
      },
      { timeout: 30000 },
    );

    return this.documentsQuery.findDocumentDetail(id);
  }

  private async findDocumentToVoidOrThrow(id: string) {
    const document = await this.prisma.document.findUnique({
      where: { id },
      include: DOCUMENT_TO_VOID_INCLUDE,
    });

    if (!document) {
      throw new NotFoundException('Documento no encontrado');
    }

    return document;
  }

  private assertIsConfirmed(status: DocumentToVoid['status']) {
    if (status !== DocumentStatus.confirmed) {
      throw new ConflictException(NOT_CONFIRMED_MESSAGE);
    }
  }

  // No se puede anular una preventa/remisión ya convertida: la venta derivada seguiría consumiendo la reserva liberada.
  private assertNotConvertedToSale(document: DocumentToVoid) {
    if (
      RESERVATION_TYPES.includes(document.type) &&
      document.derivedDocuments.some(
        (derivedDocument) => derivedDocument.status !== DocumentStatus.voided,
      )
    ) {
      throw new ConflictException(
        'No se puede anular: este documento fue convertido a una venta. Anule primero el documento de venta derivado.',
      );
    }
  }

  private assertNothingPaid(document: DocumentToVoid) {
    if (this.hasPayablePayments(document.accountsPayable)) {
      throw new ConflictException(PAYABLE_HAS_PAYMENTS_MESSAGE);
    }

    // Si la nota crédito que generó esta devolución ya se aplicó a otra cuenta
    // por pagar, anular el documento la dejaría suelta pero todavía usable.
    const hasCreditApplications = document.supplierCredits.some((credit) =>
      credit.applications.some(isActiveSupplierPaymentLink),
    );

    if (hasCreditApplications) {
      throw new ConflictException(SUPPLIER_CREDIT_APPLIED_MESSAGE);
    }

    // Igual del lado cliente: si el saldo a favor de esta DVV ya se aplicó a una
    // venta, anularla lo dejaría inconsistente. Primero hay que anular la venta.
    const hasCustomerCreditApplications = document.customerCredits.some(
      (credit) => credit.applications.some(isActiveCustomerPaymentLink),
    );

    if (hasCustomerCreditApplications) {
      throw new ConflictException(
        'No se puede anular: el saldo a favor generado por esta devolución ya fue aplicado en una venta',
      );
    }

    // La venta a crédito genera una cuenta por cobrar; si ya recibió pagos no se
    // puede anular (quedarían sueltos). Mismo criterio que la cuenta por pagar de arriba.
    if (this.hasReceivablePayments(document.accountsReceivable)) {
      throw new ConflictException(RECEIVABLE_HAS_PAYMENTS_MESSAGE);
    }
  }

  // Un pago saldado 100% con nota crédito no deja fila de pago propia; hay que chequear también las notas crédito aplicadas.
  private hasPayablePayments(payables: PayableToCheck[]) {
    return payables.some(
      (payable) =>
        this.hasPaidAmount(payable) ||
        payable.creditApplications.some(isActiveSupplierPaymentLink) ||
        payable.supplierPaymentAllocations.some(isActiveSupplierPaymentLink),
    );
  }

  private hasReceivablePayments(receivables: ReceivableToCheck[]) {
    return receivables.some(
      (receivable) =>
        this.hasPaidAmount(receivable) ||
        receivable.customerPaymentAllocations.some(isActiveCustomerPaymentLink),
    );
  }

  // Red final: el abonado guardado bloquea la anulación aunque falte la fila del abono que lo explica
  private hasPaidAmount(account: { paidAmount?: unknown }) {
    return Number(account.paidAmount ?? 0) > 0;
  }

  private async claimDocument(
    tx: Prisma.TransactionClient,
    id: string,
    user: JwtPayload,
    voidReason: ReturnType<typeof resolveVoidReason>,
  ) {
    const claimResult = await tx.document.updateMany({
      where: { id, status: DocumentStatus.confirmed },
      data: {
        status: DocumentStatus.voided,
        voidedById: user.sub,
        voidedAt: new Date(),
        voidReason: voidReason.reason,
        voidReasonOther: voidReason.reasonOther,
      },
    });

    if (claimResult.count === 0) {
      throw new ConflictException(NOT_CONFIRMED_MESSAGE);
    }
  }

  // Si nació de una conversión, devuelve las unidades convertidas al origen o esa reserva nunca vuelve a estar disponible.
  private async giveBackConvertedQuantities(
    tx: Prisma.TransactionClient,
    document: DocumentToVoid,
  ) {
    if (!document.sourceDocumentId) return;

    const source = await tx.document.findUnique({
      where: { id: document.sourceDocumentId },
      select: { type: true },
    });
    if (!source) return;

    const sourceStrategy = this.effectsRegistry.get(source.type);
    if (!isReservationStrategy(sourceStrategy)) return;

    const sourceItems = await tx.documentItem.findMany({
      where: { documentId: document.sourceDocumentId },
      orderBy: { id: 'asc' },
    });
    const convertedReturns = matchConvertedItemsByProduct(
      sourceItems,
      document.documentItems,
    );

    for (const { documentItemId, quantity } of convertedReturns) {
      await tx.$queryRaw`
        UPDATE document_item
        SET converted_quantity = GREATEST(converted_quantity - ${quantity}, 0)
        WHERE id = ${documentItemId}::uuid
      `;
    }
  }

  private async reverseInventoryMovements(
    tx: Prisma.TransactionClient,
    id: string,
    document: DocumentToVoid,
    user: JwtPayload,
  ) {
    // Se cachea por bodega: las líneas de un mismo documento casi siempre
    // comparten bodega, así no se repite la consulta del tipo de bodega.
    const warehouseTypeCache = new Map<string, string>();

    for (const movement of document.inventoryMovements) {
      const quantity = movement.quantity;

      // Si revertir quita stock de la tienda, hay que frenar si pisaría una reserva de preventa/remisión.
      if (quantity > 0) {
        let warehouseType = warehouseTypeCache.get(movement.warehouseId);

        if (warehouseType === undefined) {
          const warehouse = await tx.warehouse.findUniqueOrThrow({
            where: { id: movement.warehouseId },
            select: { type: true },
          });
          warehouseType = warehouse.type;
          warehouseTypeCache.set(movement.warehouseId, warehouseType);
        }

        if (warehouseType === 'store') {
          const product = await tx.product.findUniqueOrThrow({
            where: { id: movement.productId },
            select: { code: true },
          });

          await assertAvailableForReservation(
            tx,
            movement.productId,
            movement.warehouseId,
            quantity,
            ({ available, reserved, requestedQty }) => {
              const reservedNote =
                reserved > 0
                  ? ` (${reserved} ya reservadas por preventas)`
                  : '';
              return `No se puede anular: dejaría solo ${available} unidades disponibles de ${product.code}${reservedNote}, pero esta anulación movía ${requestedQty}.`;
            },
          );
        }
      }

      const { previousStock, newStock } = await applyStockChange(tx, {
        productId: movement.productId,
        warehouseId: movement.warehouseId,
        delta: -quantity,
      });

      // Solo los traslados tienen bulto asignado; al revertirlos hay que
      // ajustar también el stock del bulto para no descuadrar el inventario.
      if (movement.binId) {
        await applyBinStockChange(tx, {
          productId: movement.productId,
          binId: movement.binId,
          warehouseId: movement.warehouseId,
          delta: -quantity,
        });
      }

      await tx.inventoryMovement.create({
        data: {
          productId: movement.productId,
          warehouseId: movement.warehouseId,
          binId: movement.binId,
          movementType: MovementType.void,
          quantity: -quantity,
          unitCost: movement.unitCost,
          previousStock,
          newStock,
          documentId: id,
          documentItemId: movement.documentItemId,
          userId: user.sub,
        },
      });
    }
  }

  // Bloquea antes de assertStillUnpaid (mismo orden que SupplierPaymentsService): sin el lock, un egreso o recibo concurrente se cuela entre el chequeo previo y el borrado.
  private async lockAccountsAndCredits(
    tx: Prisma.TransactionClient,
    id: string,
  ) {
    await tx.$queryRaw`SELECT id FROM "accounts_payable" WHERE document_id = ${id}::uuid FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "accounts_receivable" WHERE document_id = ${id}::uuid FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "supplier_credit" WHERE source_document_id = ${id}::uuid FOR UPDATE`;
  }

  private async assertStillUnpaid(
    tx: Prisma.TransactionClient,
    id: string,
    document: DocumentToVoid,
  ) {
    const [freshPayables, freshReceivables] = await Promise.all([
      tx.accountsPayable.findMany({
        where: { documentId: id },
        include: {
          creditApplications: SUPPLIER_PAYMENT_VOID_STATE,
          supplierPaymentAllocations: SUPPLIER_PAYMENT_VOID_STATE,
        },
      }),
      tx.accountsReceivable.findMany({
        where: { documentId: id },
        include: {
          customerPaymentAllocations: CUSTOMER_PAYMENT_VOID_STATE,
        },
      }),
    ]);

    if (this.hasPayablePayments(freshPayables)) {
      throw new ConflictException(PAYABLE_HAS_PAYMENTS_MESSAGE);
    }

    if (this.hasReceivablePayments(freshReceivables)) {
      throw new ConflictException(RECEIVABLE_HAS_PAYMENTS_MESSAGE);
    }

    if (document.supplierCredits.length > 0) {
      const freshCredit = await tx.supplierCredit.findUnique({
        where: { sourceDocumentId: id },
        include: { applications: SUPPLIER_PAYMENT_VOID_STATE },
      });
      if (freshCredit?.applications.some(isActiveSupplierPaymentLink)) {
        throw new ConflictException(SUPPLIER_CREDIT_APPLIED_MESSAGE);
      }
    }
  }

  private async deletePaymentHistory(
    tx: Prisma.TransactionClient,
    id: string,
    document: DocumentToVoid,
  ) {
    // Solo historial de egresos anulados: una fila vigente colada en paralelo hace fallar la FK y aborta la anulación.
    if (document.accountsPayable.length > 0) {
      await tx.supplierPaymentAllocation.deleteMany({
        where: {
          accountPayable: { documentId: id },
          ...VOIDED_SUPPLIER_PAYMENT_ROW,
        },
      });
      await tx.supplierCreditApplication.deleteMany({
        where: {
          accountPayable: { documentId: id },
          ...VOIDED_SUPPLIER_PAYMENT_ROW,
        },
      });
    }
    if (document.supplierCredits.length > 0) {
      await tx.supplierCreditApplication.deleteMany({
        where: {
          supplierCredit: { sourceDocumentId: id },
          ...VOIDED_SUPPLIER_PAYMENT_ROW,
        },
      });
    }

    // Solo historial de recibos anulados: una fila vigente colada en paralelo hace fallar la FK y aborta la anulación.
    if (document.accountsReceivable.length > 0) {
      await tx.customerPaymentAllocation.deleteMany({
        where: {
          accountReceivable: { documentId: id },
          ...VOIDED_CUSTOMER_PAYMENT_ROW,
        },
      });
      await tx.customerCreditApplication.deleteMany({
        where: {
          accountReceivable: { documentId: id },
          ...VOIDED_CUSTOMER_PAYMENT_ROW,
        },
      });
    }
    if (document.customerCredits.length > 0) {
      await tx.customerCreditApplication.deleteMany({
        where: {
          customerCredit: { sourceDocumentId: id },
          ...VOIDED_CUSTOMER_PAYMENT_ROW,
        },
      });
    }
  }

  private async deleteAccountsAndCredits(
    tx: Prisma.TransactionClient,
    id: string,
    document: DocumentToVoid,
  ) {
    await tx.accountsPayable.deleteMany({ where: { documentId: id } });
    await tx.accountsReceivable.deleteMany({ where: { documentId: id } });

    // Borrado definitivo: antes de la transacción ya se verificó que ninguna
    // nota crédito tiene aplicaciones.
    if (document.supplierCredits.length > 0) {
      await tx.supplierCredit.deleteMany({
        where: { sourceDocumentId: id },
      });
    }

    // DVV anulada: borra el saldo a favor que generó (ya se verificó que no
    // tiene aplicaciones).
    if (document.customerCredits.length > 0) {
      await tx.customerCredit.deleteMany({
        where: { sourceDocumentId: id },
      });
    }
  }
}
