import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DocumentType, MovementType } from '@/common/enums';
import { CreateDocumentDto } from '@/documents/dto/index';
import { BaseEffectStrategy } from './base-effect.strategy';
import type {
  DocumentToVoid,
  DocumentWithItems,
} from './document-effect.strategy';
import { computeNewAvgCost } from '@/documents/helpers/stock.helpers';

/** Compra de mercancía: suma stock, recalcula el costo promedio y crea la cuenta por pagar. */
@Injectable()
export class CmEffectStrategy extends BaseEffectStrategy {
  readonly type = DocumentType.CM;
  readonly tracksReceiver = true;
  readonly tracksBrand = true;

  undoEffects(tx: Prisma.TransactionClient, document: DocumentToVoid) {
    return this.undoCosts(tx, document, {
      revertsLastCost: true,
      affectsCost: () => true,
    });
  }

  async validateCreate(createDocumentDto: CreateDocumentDto) {
    await this.assertValidSupplier(createDocumentDto.thirdPartyId);
    await this.assertValidReceiver(createDocumentDto.receiverId);
    this.assertOfficialInvoice(
      createDocumentDto.officialPurchase,
      createDocumentDto.supplierInvoiceNumber,
    );

    const products = await this.prisma.product.findMany({
      where: {
        id: { in: createDocumentDto.items.map((item) => item.productId) },
      },
      select: { brandId: true },
    });

    await this.assertValidBrand(
      createDocumentDto.thirdPartyId!,
      createDocumentDto.brandId,
      products.map((product) => product.brandId),
    );
  }

  async confirm(
    tx: Prisma.TransactionClient,
    document: DocumentWithItems,
    userId: string,
  ) {
    const warehouseId = this.requireWarehouse(document);
    const supplier = document.thirdParty?.supplier;

    if (!supplier) {
      throw new BadRequestException(
        'El documento requiere un proveedor válido',
      );
    }

    await this.assertValidReceiver(document.receiverId);

    this.assertOfficialInvoice(
      document.officialPurchase,
      document.supplierInvoiceNumber,
    );

    // Editar un borrador no vuelve a validar: la marca se revisa otra vez al confirmar.
    await this.assertValidBrand(
      supplier.id,
      document.brandId,
      document.documentItems.map((item) => item.product.brandId),
    );

    for (const item of document.documentItems) {
      const quantity = item.quantity;
      const unitCost = Number(item.unitCost);

      // Costo promedio repartido sobre el stock total ANTES de esta entrada.
      const newAvgCost = await computeNewAvgCost(
        tx,
        item.productId,
        Number(item.product.avgCost),
        quantity,
        unitCost,
      );

      await tx.product.update({
        where: { id: item.productId },
        data: { avgCost: newAvgCost, lastCost: unitCost },
      });

      // Sin bulto: las compras solo entran al inventario de la bodega, nunca a un
      // bulto; el stock queda sin bulto asignado hasta que un traslado lo mueva.
      await this.moveStock(tx, {
        productId: item.productId,
        warehouseId,
        movementType: MovementType.purchase,
        quantity,
        unitCost,
        documentId: document.id,
        documentItemId: item.id,
        userId,
      });
    }

    // Redondeado a pesos enteros (el sistema no maneja centavos); se acepta hasta ~1 peso de diferencia con el total del documento.
    await tx.accountsPayable.create({
      data: {
        supplierId: supplier.id,
        documentId: document.id,
        totalAmount: Math.round(Number(document.total)),
        status: 'pending',
      },
    });
  }

  private async assertValidReceiver(receiverId?: string | null) {
    if (!receiverId) {
      throw new BadRequestException(
        'La compra requiere indicar quién recibió la mercancía',
      );
    }

    const receiver = await this.prisma.thirdParty.findUnique({
      where: { id: receiverId },
      select: { isReceiver: true, isActive: true },
    });

    if (!receiver?.isReceiver || !receiver.isActive) {
      throw new BadRequestException(
        'La persona que recibió la mercancía no es válida',
      );
    }
  }

  private async assertValidBrand(
    supplierId: string,
    brandId: string | null | undefined,
    productBrandIds: string[],
  ) {
    if (!brandId) {
      throw new BadRequestException('La compra requiere indicar la marca');
    }

    const brand = await this.prisma.brand.findFirst({
      where: { id: brandId, supplierId, active: true },
      select: { id: true },
    });
    if (!brand) {
      throw new BadRequestException(
        'La marca no pertenece al proveedor seleccionado o está inactiva',
      );
    }

    if (productBrandIds.some((productBrandId) => productBrandId !== brandId)) {
      throw new BadRequestException(
        'Uno o más productos no pertenecen a la marca de la compra',
      );
    }
  }

  private assertOfficialInvoice(
    officialPurchase?: boolean | null,
    supplierInvoiceNumber?: string | null,
  ) {
    if (officialPurchase && !supplierInvoiceNumber?.trim()) {
      throw new BadRequestException(
        'La compra con factura requiere el número de factura del proveedor',
      );
    }
  }
}
