import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DocumentStatus, DocumentType } from '@/common/enums';
import { matchContract, type JwtPayload } from '@/common/types';
import type { DocumentDetail } from '@/contracts';
import { PrismaService } from '@/prisma/prisma.service';
import { SequenceService } from '@/common/sequence/sequence.service';
import { ConvertDocumentDto, CreateDocumentDto } from './dto/index';
import { RESERVATION_TYPES } from './helpers/reservation.helpers';
import { computeItemSubtotal, computeTotal } from './helpers/document-amounts';
import {
  assertDocumentPermission,
  lockDocumentStatus,
} from './helpers/document-guards.helpers';
import { toDocumentResponse } from './helpers/document-response.helper';
import { resolveDocumentDate } from './helpers/document-date.helper';
import { findActiveStore } from './helpers/active-store.helper';
import { DETAIL_INCLUDE } from './documents-query.service';
import { DocumentEffectsRegistry } from './strategies/index';

// Si lo que devuelve el service deja de cumplir el contrato, el backend no compila.
const matchDetailContract = matchContract<DocumentDetail>();

const PURCHASE_TO_DUPLICATE_INCLUDE = {
  documentItems: { include: { product: { select: { brandId: true } } } },
} satisfies Prisma.DocumentInclude;

const RESERVATION_TO_CONVERT_INCLUDE = {
  documentItems: true,
  derivedDocuments: { select: { id: true, status: true } },
} satisfies Prisma.DocumentInclude;

type PurchaseToDuplicate = Prisma.DocumentGetPayload<{
  include: typeof PURCHASE_TO_DUPLICATE_INCLUDE;
}>;

type ReservationToConvert = Prisma.DocumentGetPayload<{
  include: typeof RESERVATION_TO_CONVERT_INCLUDE;
}>;

type DuplicateItemRow = {
  productId: string;
  quantity: number;
  unitCost: number;
  unitPrice: number;
  observaciones?: string;
  subtotal: number;
};

type PendingItem = {
  item: ReservationToConvert['documentItems'][number];
  pendingQuantity: number;
};

const NOT_CONVERTIBLE_MESSAGE =
  'Solo se pueden convertir preventas o remisiones confirmadas';

const ACTIVE_DERIVED_SALE_MESSAGE =
  'Este documento ya tiene una venta derivada activa. Anúlela antes de convertir de nuevo.';

@Injectable()
export class DocumentConversionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly effectsRegistry: DocumentEffectsRegistry,
    private readonly sequenceService: SequenceService,
  ) {}

  async duplicatePurchase(id: string, user: JwtPayload) {
    const source = await this.findPurchaseToDuplicateOrThrow(id);
    assertDocumentPermission(user, source.type);
    this.assertIsPurchase(source.type);
    const brandId = this.findBrandIdToDuplicate(source);
    await this.assertPurchaseCanBeCreated(source, brandId);

    const itemRows = this.buildDuplicateItemRows(source);
    const document = await this.prisma.$transaction((tx) =>
      this.insertPurchaseDraft(tx, source, {
        itemRows,
        brandId,
        userId: user.sub,
      }),
    );

    return matchDetailContract(toDocumentResponse(document));
  }

  /** Convierte una preventa o remisión confirmada en una venta real; el descuento de la reserva ocurre al confirmar la derivada, no acá. */
  async convertReservationToSale(
    sourceId: string,
    dto: ConvertDocumentDto,
    user: JwtPayload,
  ) {
    const source = await this.findReservationToConvertOrThrow(sourceId);
    this.assertIsConfirmedReservation(source);
    // El permiso depende del tipo de origen: convertir preventas o convertir remisiones.
    assertDocumentPermission(user, source.type, 'convert');
    this.assertSupportedTargetType(dto.targetType);
    this.assertHasNoActiveDerivedSale(source);

    const pendingItems = this.findPendingItemsOrThrow(source);
    const saleInput = this.buildSaleInput(source, dto.targetType, pendingItems);

    // Revalida contra las reglas del tipo destino (p. ej. cupo de crédito); si el piso de precio subió, puede rechazarse — es lo esperado.
    const targetStrategy = this.effectsRegistry.get(dto.targetType);
    await targetStrategy.validateCreate?.(saleInput);

    const store = await findActiveStore(this.prisma);

    const saleDraft = await this.prisma.$transaction(async (tx) => {
      await this.lockAndRecheckSource(tx, source.id);
      const created = await this.insertSaleDraft(tx, {
        source,
        saleInput,
        usesTodayDate: targetStrategy.usesTodayDate,
        warehouseId: store.id,
        userId: user.sub,
      });
      await this.markSourceAsConverted(tx, source.id, user.sub);
      return created;
    });

    // La respuesta es la venta derivada, así que el bloque de conversión sale
    // vacío; se mantiene la misma forma que el resto de las lecturas.
    return matchDetailContract(toDocumentResponse(saleDraft));
  }

  private async findPurchaseToDuplicateOrThrow(id: string) {
    const source = await this.prisma.document.findUnique({
      where: { id },
      include: PURCHASE_TO_DUPLICATE_INCLUDE,
    });
    if (!source) {
      throw new NotFoundException('Documento no encontrado');
    }
    return source;
  }

  private assertIsPurchase(type: DocumentType) {
    if (type !== DocumentType.CM) {
      throw new BadRequestException('Solo se pueden duplicar compras (CM)');
    }
  }

  // Las compras anteriores al campo no tienen marca: se toma la de sus productos si es una sola.
  private findBrandIdToDuplicate(source: PurchaseToDuplicate) {
    if (source.brandId) return source.brandId;

    const productBrandIds = new Set(
      source.documentItems.map((item) => item.product.brandId),
    );
    if (productBrandIds.size > 1) {
      throw new BadRequestException(
        'La compra original tiene productos de varias marcas; crea una compra por cada marca',
      );
    }
    return [...productBrandIds][0];
  }

  // Igual que al crear: revalida receptor, marca y que los productos sean de esa marca.
  private async assertPurchaseCanBeCreated(
    source: PurchaseToDuplicate,
    brandId: string | undefined,
  ) {
    const purchaseInput: CreateDocumentDto = {
      type: DocumentType.CM,
      date: new Date().toISOString(),
      thirdPartyId: source.thirdPartyId ?? undefined,
      receiverId: source.receiverId ?? undefined,
      brandId,
      items: source.documentItems.map((item) => ({
        productId: item.productId,
        quantity: item.quantity,
      })),
    };
    await this.effectsRegistry
      .get(DocumentType.CM)
      .validateCreate?.(purchaseInput);
  }

  private buildDuplicateItemRows(
    source: PurchaseToDuplicate,
  ): DuplicateItemRow[] {
    return source.documentItems.map((item) => {
      const row = {
        productId: item.productId,
        quantity: item.quantity,
        unitCost: Number(item.unitCost),
        unitPrice: Number(item.unitPrice),
      };
      return {
        ...row,
        observaciones: item.observaciones ?? undefined,
        subtotal: computeItemSubtotal(row, DocumentType.CM),
      };
    });
  }

  private async insertPurchaseDraft(
    tx: Prisma.TransactionClient,
    source: PurchaseToDuplicate,
    {
      itemRows,
      brandId,
      userId,
    }: {
      itemRows: DuplicateItemRow[];
      brandId: string | undefined;
      userId: string;
    },
  ) {
    const number = await this.sequenceService.next(tx, DocumentType.CM);
    return tx.document.create({
      data: {
        type: DocumentType.CM,
        number,
        status: DocumentStatus.draft,
        date: new Date(),
        userId,
        // Se copia la bodega del original: si la tienda activa cambió, el duplicado apunta a la vieja (aceptado por ahora).
        warehouseId: source.warehouseId,
        thirdPartyId: source.thirdPartyId,
        receiverId: source.receiverId,
        brandId,
        notes: source.notes,
        documentItems: { create: itemRows },
        total: computeTotal(itemRows, DocumentType.CM),
      },
      include: DETAIL_INCLUDE,
    });
  }

  private async findReservationToConvertOrThrow(id: string) {
    const source = await this.prisma.document.findUnique({
      where: { id },
      include: RESERVATION_TO_CONVERT_INCLUDE,
    });
    if (!source) {
      throw new NotFoundException('Documento no encontrado');
    }
    return source;
  }

  private assertIsConfirmedReservation(source: ReservationToConvert) {
    if (
      !RESERVATION_TYPES.includes(source.type) ||
      source.status !== DocumentStatus.confirmed
    ) {
      throw new BadRequestException(NOT_CONVERTIBLE_MESSAGE);
    }
  }

  // Confirmar la venta derivada ya exige su propio permiso de creación; acá solo se restringe a los tipos de venta que admiten conversión.
  private assertSupportedTargetType(targetType: DocumentType) {
    if (targetType !== DocumentType.POS && targetType !== DocumentType.COT) {
      throw new BadRequestException(`Conversión a ${targetType} no soportada`);
    }
  }

  // Solo conversión total: una segunda conversión sin este guard dejaría un borrador que nunca se puede confirmar.
  private assertHasNoActiveDerivedSale(source: ReservationToConvert) {
    const hasActiveDerivedSale = source.derivedDocuments.some(
      (derivedDocument) => derivedDocument.status !== DocumentStatus.voided,
    );
    if (hasActiveDerivedSale) {
      throw new ConflictException(ACTIVE_DERIVED_SALE_MESSAGE);
    }
  }

  private findPendingItemsOrThrow(source: ReservationToConvert): PendingItem[] {
    const pendingItems = source.documentItems
      .map((item) => ({
        item,
        pendingQuantity:
          item.quantity - item.releasedQuantity - item.convertedQuantity,
      }))
      .filter(({ pendingQuantity }) => pendingQuantity > 0);

    if (pendingItems.length === 0) {
      throw new BadRequestException(
        'El documento ya fue completamente convertido o liberado',
      );
    }
    return pendingItems;
  }

  private buildSaleInput(
    source: ReservationToConvert,
    targetType: DocumentType,
    pendingItems: PendingItem[],
  ): CreateDocumentDto {
    return {
      type: targetType,
      date: new Date().toISOString(),
      thirdPartyId: source.thirdPartyId ?? undefined,
      sellerId: source.sellerId ?? undefined,
      customerBranchId: source.customerBranchId ?? undefined,
      items: pendingItems.map(({ item, pendingQuantity }) => ({
        productId: item.productId,
        quantity: pendingQuantity,
        unitPrice: Number(item.unitPrice),
      })),
    };
  }

  // Bloquea el origen y re-chequea: dos conversiones simultáneas pasarían ambas los chequeos de afuera.
  private async lockAndRecheckSource(
    tx: Prisma.TransactionClient,
    sourceId: string,
  ) {
    const status = await lockDocumentStatus(tx, sourceId);
    if (status !== DocumentStatus.confirmed) {
      throw new ConflictException(NOT_CONVERTIBLE_MESSAGE);
    }
    const activeDerived = await tx.document.count({
      where: {
        sourceDocumentId: sourceId,
        status: { not: DocumentStatus.voided },
      },
    });
    if (activeDerived > 0) {
      throw new ConflictException(ACTIVE_DERIVED_SALE_MESSAGE);
    }
  }

  private async insertSaleDraft(
    tx: Prisma.TransactionClient,
    draftData: {
      source: ReservationToConvert;
      saleInput: CreateDocumentDto;
      usesTodayDate: boolean;
      warehouseId: string;
      userId: string;
    },
  ) {
    const { source, saleInput, usesTodayDate, warehouseId, userId } = draftData;
    const number = await this.sequenceService.next(tx, saleInput.type);
    return tx.document.create({
      data: {
        type: saleInput.type,
        number,
        date: resolveDocumentDate(usesTodayDate, new Date().toISOString()),
        thirdPartyId: source.thirdPartyId,
        sellerId: source.sellerId,
        customerBranchId: source.customerBranchId,
        userId,
        status: DocumentStatus.draft,
        total: computeTotal(saleInput.items, saleInput.type),
        warehouseId,
        sourceDocumentId: source.id,
        documentItems: {
          create: saleInput.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
            unitPrice: item.unitPrice ?? 0,
            subtotal: computeItemSubtotal(item, saleInput.type),
          })),
        },
      },
      include: DETAIL_INCLUDE,
    });
  }

  private markSourceAsConverted(
    tx: Prisma.TransactionClient,
    sourceId: string,
    userId: string,
  ) {
    return tx.document.update({
      where: { id: sourceId },
      data: { convertedById: userId, convertedAt: new Date() },
    });
  }
}
