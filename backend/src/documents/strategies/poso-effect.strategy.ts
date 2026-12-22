import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DocumentType } from '@/common/enums';
import { CreateDocumentDto } from '@/documents/dto/index';
import { BaseEffectStrategy } from './base-effect.strategy';
import {
  assertNoCreditPayment,
  assertPaymentsMatchTotal,
} from '@/documents/helpers/payment.helpers';
import { assertInvoiceAllowsVoid } from '@/documents/helpers/electronic-invoice.helpers';
import type {
  ConfirmContext,
  DocumentToVoid,
  DocumentWithItems,
} from './document-effect.strategy';

/** POS oficial: solo alimenta el libro de control oficial; no valida ni mueve stock, ni crea cuentas, ni aplica saldos a favor. Sí exige la sucursal del cliente y deja la factura electrónica pendiente de envío. */
@Injectable()
export class PosoEffectStrategy extends BaseEffectStrategy {
  readonly type = DocumentType.POSO;
  readonly tracksCustomerBranch = true;
  readonly usesTodayDate = true;
  readonly takesNumberAtConfirm = true;
  protected readonly tracksItemAddedAt = true;

  async validateCreate(createDocumentDto: CreateDocumentDto) {
    await this.validateCashSale(createDocumentDto);
    await this.assertValidCustomerBranch(
      createDocumentDto.thirdPartyId,
      createDocumentDto.customerBranchId,
    );
  }

  async confirm(
    tx: Prisma.TransactionClient,
    document: DocumentWithItems,
    _userId: string,
    context?: ConfirmContext,
  ): Promise<void> {
    // Re-chequeo: editar un borrador no vuelve a correr validateCreate.
    this.assertPricesAboveFloor(
      document.documentItems.map((item) => ({
        code: item.product.code,
        unitPrice: Number(item.unitPrice),
        minSalePrice: item.product.minSalePrice,
      })),
    );

    if (context?.appliedCustomerCredits?.length) {
      throw new BadRequestException(
        'Los saldos a favor no aplican a una factura de venta',
      );
    }

    await this.assertValidCustomerBranch(
      document.thirdPartyId,
      document.customerBranchId,
    );

    // document.total ya incluye el IVA en POSO.
    assertNoCreditPayment(document.payments);
    assertPaymentsMatchTotal(document.payments, document.total);

    await tx.electronicInvoice.create({ data: { documentId: document.id } });
  }

  async assertCanVoid(tx: Prisma.TransactionClient, document: DocumentToVoid) {
    const invoice = await tx.electronicInvoice.findUnique({
      where: { documentId: document.id },
      select: { status: true, attempts: true },
    });
    assertInvoiceAllowsVoid(invoice);
  }
}
