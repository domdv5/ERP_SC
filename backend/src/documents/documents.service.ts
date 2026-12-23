import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Document, Prisma } from '@prisma/client';
import { DocumentStatus, DocumentType } from '@/common/enums';
import { matchContract, type JwtPayload } from '@/common/types';
import type { DocumentDetail, MissingStockItem } from '@/contracts';
import { PrismaService } from '@/prisma/prisma.service';
import { SequenceService } from '@/common/sequence/sequence.service';
import { todayInBogota } from '@/common/utils/date-range.util';
import {
  ConfirmDocumentDto,
  CreateDocumentDto,
  ReleaseItemsDto,
  UpdateDocumentDto,
} from './dto/index';
import { matchItemsByProduct } from './helpers/conversion.helpers';
import { findActiveStore } from './helpers/active-store.helper';
import { resolveStoredCreditUsableIn } from './helpers/credit-usable-in.helpers';
import {
  DUPLICATE_REQUEST_MESSAGE,
  isIdempotencyKeyConflict,
  isSameDocumentRequest,
} from './helpers/idempotency.helpers';
import {
  assertOfficialFieldsAllowed,
  computeAmounts,
} from './helpers/document-amounts';
import {
  assertDocumentPermission,
  lockDocumentStatus,
} from './helpers/document-guards.helpers';
import { toDocumentResponse } from './helpers/document-response.helper';
import {
  DETAIL_INCLUDE,
  DocumentsQueryService,
} from './documents-query.service';
import { resolveDocumentDate } from './helpers/document-date.helper';
import { createDraftNumber } from './helpers/draft-number.helper';
import {
  DOCUMENT_WITH_ITEMS_INCLUDE,
  DocumentEffectsRegistry,
  isReservationStrategy,
  type DocumentEffectStrategy,
  type DocumentWithItems,
} from './strategies/index';

// Si lo que devuelve el service deja de cumplir el contrato, el backend no compila.
const matchDetailContract = matchContract<DocumentDetail>();
const matchMissingStockContract = matchContract<MissingStockItem[]>();

type DocumentAmounts = ReturnType<typeof computeAmounts>;
type DraftAction = 'editar' | 'confirmar' | 'eliminar';
type DraftFields = Omit<
  UpdateDocumentDto,
  'items' | 'payments' | 'customerCredits'
>;

@Injectable()
export class DocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly effectsRegistry: DocumentEffectsRegistry,
    private readonly sequenceService: SequenceService,
    private readonly documentsQuery: DocumentsQueryService,
  ) {}

  async createDraft(createDocumentDto: CreateDocumentDto, user: JwtPayload) {
    const { type, idempotencyKey } = createDocumentDto;

    assertDocumentPermission(user, type);
    assertOfficialFieldsAllowed(type, {
      officialPurchase: createDocumentDto.officialPurchase,
      supplierInvoiceNumber: createDocumentDto.supplierInvoiceNumber,
      sourceDocumentId: createDocumentDto.sourceDocumentId,
    });

    if (idempotencyKey) {
      const alreadyCreated = await this.findByIdempotencyKey(
        idempotencyKey,
        createDocumentDto,
        user,
      );
      if (alreadyCreated) return alreadyCreated;
    }

    // Falla si el tipo de documento todavía no está implementado.
    const strategy = this.effectsRegistry.get(type);
    const now = new Date();

    await strategy.validateCreate?.(createDocumentDto);

    const warehouseId = await this.resolveWarehouseId(
      type,
      createDocumentDto.warehouseId,
    );

    try {
      const document = await this.insertDraft(createDocumentDto, {
        strategy,
        warehouseId,
        userId: user.sub,
        now,
      });
      return matchDetailContract(toDocumentResponse(document));
    } catch (error) {
      return this.findRaceWinnerOrThrow(error, createDocumentDto, user);
    }
  }

  async updateDraft(
    id: string,
    updateDocumentDto: UpdateDocumentDto,
    user: JwtPayload,
  ) {
    const document = await this.findDocumentOrThrow(id);

    assertDocumentPermission(user, document.type);
    this.assertIsDraft(document.status, 'editar');

    // customerCredits no es columna de Document (solo lo usa la venta a crédito
    // para netear el cupo al validar); se descarta antes de tocar la fila.
    const {
      items,
      payments,
      customerCredits: _customerCredits,
      ...fields
    } = updateDocumentDto;

    assertOfficialFieldsAllowed(document.type, {
      officialPurchase: fields.officialPurchase,
      supplierInvoiceNumber: fields.supplierInvoiceNumber,
      sourceDocumentId: fields.sourceDocumentId,
    });
    const amounts = items && computeAmounts(items, document.type);
    const strategy = this.effectsRegistry.get(document.type);
    const newDate = resolveDocumentDate(strategy.usesTodayDate, fields.date);
    const now = new Date();

    // Al editar un borrador no se vuelven a correr las validaciones de creación.
    // Por eso la confirmación del traslado revalida bulto y bodega desde cero.
    const updated = await this.prisma.$transaction(async (tx) => {
      if (items && amounts) {
        await this.replaceItems(
          tx,
          id,
          this.buildItemRows(items, amounts, strategy, now),
        );
      }

      if (payments) {
        await this.replacePayments(tx, id, payments);
      }

      return tx.document.update({
        where: { id },
        data: this.buildDraftChange(document, fields, {
          strategy,
          amounts,
          newDate,
          userId: user.sub,
          now,
        }),
        include: DETAIL_INCLUDE,
      });
    });

    return matchDetailContract(toDocumentResponse(updated));
  }

  /** Faltantes de stock de un borrador, con la misma regla que usa confirmDraft(); [] si el tipo no valida stock. */
  async findMissingStock(id: string, user: JwtPayload) {
    const document = await this.findDocumentWithItemsOrThrow(id);

    assertDocumentPermission(user, document.type);

    if (
      document.status !== DocumentStatus.draft ||
      document.documentItems.length === 0 ||
      !document.warehouseId
    ) {
      return matchMissingStockContract([]);
    }

    const strategy = this.effectsRegistry.get(document.type);
    if (!strategy.findMissingStock) return matchMissingStockContract([]);

    // Sin $transaction: el FOR UPDATE se libera al instante en autocommit y una lectura nunca retiene locks de inventario.
    return matchMissingStockContract(
      await strategy.findMissingStock(this.prisma, document),
    );
  }

  async confirmDraft(
    id: string,
    dto: ConfirmDocumentDto | undefined,
    user: JwtPayload,
  ) {
    const document = await this.findDocumentWithItemsOrThrow(id);

    assertDocumentPermission(user, document.type);
    this.assertIsDraft(document.status, 'confirmar');
    this.assertHasItems(document);

    const strategy = this.effectsRegistry.get(document.type);

    await this.prisma.$transaction(
      async (tx) => {
        await this.claimDraft(tx, id, strategy, user.sub);

        // context lleva los saldos a favor del cliente citados en el body; solo
        // los usan POS/COT, el resto de estrategias lo ignora.
        await strategy.confirm(tx, document, user.sub, {
          appliedCustomerCredits: dto?.customerCredits,
        });

        await this.consumeSourceReservation(tx, document, user.sub);

        // De último: el consecutivo queda bloqueado hasta el COMMIT y frena las demás confirmaciones
        if (strategy.takesNumberAtConfirm) {
          await this.assignNumber(tx, document);
        }
      },
      { timeout: 30000 },
    );

    return this.documentsQuery.findDocumentDetail(id);
  }

  async deleteDraft(id: string, user: JwtPayload) {
    const document = await this.findDocumentOrThrow(id);

    assertDocumentPermission(user, document.type);
    this.assertIsDraft(document.status, 'eliminar');

    return this.prisma.$transaction(async (tx) => {
      await tx.documentPayment.deleteMany({ where: { documentId: id } });
      await tx.documentItem.deleteMany({ where: { documentId: id } });
      return tx.document.delete({ where: { id } });
    });
  }

  /** Libera, total o parcialmente, la reserva pendiente de un documento confirmado (solo preventas y remisiones). */
  async releaseReservedItems(
    id: string,
    releaseItemsDto: ReleaseItemsDto,
    user: JwtPayload,
  ) {
    const document = await this.findDocumentWithItemsOrThrow(id);

    assertDocumentPermission(user, document.type, 'release');
    this.assertCanRelease(document.status);

    const strategy = this.effectsRegistry.getReservation(document.type);

    await this.prisma.$transaction(async (tx) => {
      // Re-chequeo bajo lock: una anulación concurrente no puede colarse entre el chequeo de arriba y la liberación.
      const status = await lockDocumentStatus(tx, id);
      this.assertCanRelease(status);

      await strategy.releaseItems(
        tx,
        document,
        releaseItemsDto.items,
        user.sub,
        releaseItemsDto.notes,
      );
    });

    return this.documentsQuery.findDocumentDetail(id);
  }

  private async findByIdempotencyKey(
    idempotencyKey: string,
    dto: CreateDocumentDto,
    user: JwtPayload,
  ) {
    const existing = await this.prisma.document.findUnique({
      where: { idempotencyKey },
      include: DETAIL_INCLUDE,
    });
    if (!existing) return null;
    const strategy = this.effectsRegistry.get(dto.type);
    if (!isSameDocumentRequest(dto, existing, user.sub, strategy)) {
      throw new ConflictException(DUPLICATE_REQUEST_MESSAGE);
    }
    return matchDetailContract(toDocumentResponse(existing));
  }

  // Carrera real entre dos pedidos con la misma clave: el @unique revienta con P2002 después de que ambos pasaron la búsqueda.
  private async findRaceWinnerOrThrow(
    error: unknown,
    dto: CreateDocumentDto,
    user: JwtPayload,
  ) {
    if (!dto.idempotencyKey || !isIdempotencyKeyConflict(error)) throw error;

    const winner = await this.findByIdempotencyKey(
      dto.idempotencyKey,
      dto,
      user,
    );
    if (!winner) throw error;
    return winner;
  }

  // Solo el traslado mueve stock entre bodegas que elige el usuario; el resto
  // siempre opera sobre la tienda activa, y la bodega no se recibe desde afuera.
  private async resolveWarehouseId(
    type: DocumentType,
    requestedWarehouseId: string | undefined,
  ) {
    if (type === DocumentType.T) return requestedWarehouseId;
    return (await findActiveStore(this.prisma)).id;
  }

  private insertDraft(
    dto: CreateDocumentDto,
    context: {
      strategy: DocumentEffectStrategy;
      warehouseId: string | undefined;
      userId: string;
      now: Date;
    },
  ) {
    return this.prisma.$transaction(async (tx) => {
      const number = context.strategy.takesNumberAtConfirm
        ? createDraftNumber()
        : await this.sequenceService.next(tx, dto.type);
      const amounts = computeAmounts(dto.items, dto.type);

      return tx.document.create({
        data: this.buildNewDraftData(dto, { ...context, number, amounts }),
        include: DETAIL_INCLUDE,
      });
    });
  }

  private buildNewDraftData(
    dto: CreateDocumentDto,
    {
      strategy,
      warehouseId,
      userId,
      now,
      number,
      amounts,
    }: {
      strategy: DocumentEffectStrategy;
      warehouseId: string | undefined;
      userId: string;
      now: Date;
      number: string;
      amounts: DocumentAmounts;
    },
  ) {
    return {
      type: dto.type,
      number,
      date: resolveDocumentDate(strategy.usesTodayDate, dto.date),
      thirdPartyId: dto.thirdPartyId,
      sellerId: dto.sellerId,
      receiverId: strategy.tracksReceiver ? dto.receiverId : undefined,
      brandId: strategy.tracksBrand ? dto.brandId : undefined,
      customerBranchId: strategy.tracksCustomerBranch
        ? (dto.customerBranchId ?? null)
        : null,
      userId,
      status: DocumentStatus.draft,
      total: amounts.total,
      taxTotal: amounts.taxTotal,
      notes: dto.notes,
      warehouseId,
      destWarehouseId: dto.destWarehouseId,
      destBinId: dto.destBinId,
      sourceBinId: dto.sourceBinId,
      adjustmentReason: dto.adjustmentReason,
      adjustmentReasonOther: dto.adjustmentReasonOther,
      refundMethod: dto.refundMethod ?? null,
      creditUsableIn: resolveStoredCreditUsableIn(
        dto.refundMethod,
        dto.creditUsableIn,
      ),
      officialPurchase: dto.officialPurchase ?? false,
      supplierInvoiceNumber: dto.supplierInvoiceNumber?.trim() || null,
      sourceDocumentId: dto.sourceDocumentId ?? null,
      idempotencyKey: dto.idempotencyKey ?? null,
      ...(dto.payments && { payments: { create: dto.payments } }),
      documentItems: {
        create: this.buildItemRows(dto.items, amounts, strategy, now),
      },
    } satisfies Prisma.DocumentUncheckedCreateInput;
  }

  private buildItemRows(
    items: CreateDocumentDto['items'],
    amounts: DocumentAmounts,
    strategy: DocumentEffectStrategy,
    now: Date,
  ) {
    return items.map((item, index) => ({
      productId: item.productId,
      quantity: item.quantity,
      unitCost: item.unitCost ?? 0,
      unitPrice: item.unitPrice ?? 0,
      subtotal: amounts.lines[index].subtotal,
      taxAmount: amounts.lines[index].taxAmount,
      observaciones: item.observaciones ?? null,
      addedAt: strategy.resolveItemAddedAt(item.addedAt, now),
    }));
  }

  private async replaceItems(
    tx: Prisma.TransactionClient,
    documentId: string,
    rows: ReturnType<DocumentsService['buildItemRows']>,
  ) {
    await tx.documentItem.deleteMany({ where: { documentId } });
    await tx.documentItem.createMany({
      data: rows.map((row) => ({ documentId, ...row })),
    });
  }

  private async replacePayments(
    tx: Prisma.TransactionClient,
    documentId: string,
    payments: NonNullable<UpdateDocumentDto['payments']>,
  ) {
    await tx.documentPayment.deleteMany({ where: { documentId } });
    await tx.documentPayment.createMany({
      data: payments.map((payment) => ({ documentId, ...payment })),
    });
  }

  private buildDraftChange(
    document: Document,
    fields: DraftFields,
    {
      strategy,
      amounts,
      newDate,
      userId,
      now,
    }: {
      strategy: DocumentEffectStrategy;
      amounts: DocumentAmounts | undefined;
      newDate: Date | undefined;
      userId: string;
      now: Date;
    },
  ) {
    const {
      date: _date,
      supplierInvoiceNumber,
      receiverId,
      brandId,
      customerBranchId,
      creditUsableIn,
      ...rest
    } = fields;
    const change: Prisma.DocumentUncheckedUpdateInput = {
      ...rest,
      updatedById: userId,
      editedAt: now,
    };

    if (rest.refundMethod !== undefined || creditUsableIn !== undefined) {
      change.creditUsableIn = resolveStoredCreditUsableIn(
        rest.refundMethod ?? document.refundMethod,
        creditUsableIn ?? document.creditUsableIn,
      );
    }
    if (strategy.tracksReceiver && receiverId !== undefined) {
      change.receiverId = receiverId;
    }
    if (strategy.tracksBrand && brandId !== undefined) {
      change.brandId = brandId;
    }
    if (strategy.tracksCustomerBranch && customerBranchId !== undefined) {
      change.customerBranchId = customerBranchId;
    }
    if (newDate) change.date = newDate;
    if (supplierInvoiceNumber !== undefined) {
      change.supplierInvoiceNumber = supplierInvoiceNumber.trim() || null;
    }
    if (amounts) {
      change.total = amounts.total;
      change.taxTotal = amounts.taxTotal;
    }
    return change;
  }

  // Si otro proceso ya confirmó o anuló el documento, no aplicar efectos.
  private async claimDraft(
    tx: Prisma.TransactionClient,
    documentId: string,
    strategy: DocumentEffectStrategy,
    userId: string,
  ) {
    const claimed = await tx.document.updateMany({
      where: { id: documentId, status: DocumentStatus.draft },
      data: {
        status: DocumentStatus.confirmed,
        confirmedById: userId,
        confirmedAt: new Date(),
        ...(strategy.usesTodayDate && { date: todayInBogota() }),
      },
    });

    if (claimed.count === 0) {
      throw new ConflictException(
        'Solo se pueden confirmar documentos en borrador',
      );
    }
  }

  private async assignNumber(
    tx: Prisma.TransactionClient,
    document: DocumentWithItems,
  ) {
    const number = await this.sequenceService.next(tx, document.type);
    await tx.document.update({ where: { id: document.id }, data: { number } });
  }

  // Si este documento nació de convertir una preventa o remisión, descuenta
  // lo vendido de la reserva original en la misma transacción (todo o nada).
  private async consumeSourceReservation(
    tx: Prisma.TransactionClient,
    document: DocumentWithItems,
    userId: string,
  ) {
    if (!document.sourceDocumentId) return;

    const source = await tx.document.findUnique({
      where: { id: document.sourceDocumentId },
      include: DOCUMENT_WITH_ITEMS_INCLUDE,
    });
    if (!source) return;

    const sourceStrategy = this.effectsRegistry.get(source.type);
    if (!isReservationStrategy(sourceStrategy)) return;

    const conversions = matchItemsByProduct(
      source.documentItems,
      document.documentItems,
    );
    await sourceStrategy.consumeForConversion(tx, source, conversions, userId);
  }

  private async findDocumentOrThrow(id: string) {
    const document = await this.prisma.document.findUnique({ where: { id } });
    if (!document) throw new NotFoundException('Documento no encontrado');
    return document;
  }

  private async findDocumentWithItemsOrThrow(id: string) {
    const document = await this.prisma.document.findUnique({
      where: { id },
      include: DOCUMENT_WITH_ITEMS_INCLUDE,
    });
    if (!document) throw new NotFoundException('Documento no encontrado');
    return document;
  }

  private assertIsDraft(status: string, action: DraftAction) {
    if (status !== DocumentStatus.draft) {
      throw new ConflictException(
        `Solo se pueden ${action} documentos en borrador`,
      );
    }
  }

  private assertHasItems(document: DocumentWithItems) {
    if (document.documentItems.length === 0) {
      throw new BadRequestException(
        'El documento no tiene ítems para confirmar',
      );
    }
  }

  private assertCanRelease(status: string | null | undefined) {
    if (status !== DocumentStatus.confirmed) {
      throw new ConflictException(
        'Solo se pueden liberar reservas de documentos confirmados',
      );
    }
  }
}
