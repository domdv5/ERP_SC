import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsDateString,
  IsEnum,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsPositive,
  IsString,
  IsUUID,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  CustomerCreditUsableIn,
  DocumentType,
  DvvRefundMethod,
  EaiAdjustmentReason,
  PaymentMethod,
} from '@/common/enums';
import { AppliedCustomerCreditDto } from './confirm-document.dto';

export class DocumentPaymentDto {
  @IsEnum(PaymentMethod)
  method!: PaymentMethod;

  @IsNumber({ maxDecimalPlaces: 2 })
  @IsPositive()
  amount!: number;
}

export class CreateDocumentItemDto {
  @IsUUID()
  productId!: string;

  @IsInt()
  @IsPositive()
  quantity!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  unitCost?: number;

  // Solo se usa y se guarda en los tipos valorados a precio de venta
  // (preventas, remisiones y ventas).
  @IsOptional()
  @IsNumber()
  @Min(0)
  unitPrice?: number;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  observaciones?: string;

  @IsOptional()
  @IsISO8601()
  addedAt?: string;
}

export class CreateDocumentDto {
  @IsEnum(DocumentType)
  type!: DocumentType;

  @IsDateString()
  date!: string;

  @IsOptional()
  @IsUUID()
  thirdPartyId?: string;

  // Solo se envía y valida en preventas y remisiones; debe ser un tercero marcado como vendedora.
  @IsOptional()
  @IsUUID()
  sellerId?: string;

  // Solo se exige en compras (CM); debe ser un tercero con el rol de recibe mercancía.
  @IsOptional()
  @IsUUID()
  receiverId?: string;

  // Solo se exige en compras (CM); debe ser una marca activa del proveedor.
  @IsOptional()
  @IsUUID()
  brandId?: string;

  // Solo en ventas (PV, REM, COT, POS, DVV); obligatoria si el cliente tiene sucursales activas.
  @IsOptional()
  @IsUUID()
  customerBranchId?: string;

  // Solo se envía en traslados; el resto de tipos siempre opera sobre la tienda
  // activa, que resuelve el service.
  @IsOptional()
  @IsUUID()
  warehouseId?: string;

  @IsOptional()
  @IsUUID()
  destWarehouseId?: string;

  @IsOptional()
  @IsUUID()
  destBinId?: string;

  @IsOptional()
  @IsUUID()
  sourceBinId?: string;

  @IsOptional()
  @IsString()
  notes?: string;

  // Solo se envía y valida en entradas por ajuste.
  @IsOptional()
  @IsEnum(EaiAdjustmentReason)
  adjustmentReason?: EaiAdjustmentReason;

  // Obligatorio solo cuando el motivo del ajuste es "otro".
  @IsOptional()
  @IsString()
  @MaxLength(300)
  adjustmentReasonOther?: string;

  // Solo ventas de contado (POS/POSO); la suma contra el total se valida al confirmar.
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DocumentPaymentDto)
  payments?: DocumentPaymentDto[];

  // Solo se envía en devoluciones en venta (DVV); la obligatoriedad la impone
  // la estrategia, igual que adjustmentReason en EAI.
  @IsOptional()
  @IsEnum(DvvRefundMethod)
  refundMethod?: DvvRefundMethod;

  // Solo DVV con saldo_a_favor: dónde se usa el saldo; la obligatoriedad la impone la estrategia.
  @IsOptional()
  @IsEnum(CustomerCreditUsableIn)
  creditUsableIn?: CustomerCreditUsableIn;

  // Solo CM: marca la compra como oficial (con factura); exige supplierInvoiceNumber.
  @IsOptional()
  @IsBoolean()
  officialPurchase?: boolean;

  // Solo CM oficial y CMO.
  @IsOptional()
  @IsString()
  @MaxLength(50)
  supplierInvoiceNumber?: string;

  // Solo CMO: CM oficial confirmada de la que se precarga la compra oficial.
  @IsOptional()
  @IsUUID()
  sourceDocumentId?: string;

  // Solo en COT: saldos a favor que la venta va a aplicar. No se persiste — solo
  // lo lee CotEffectStrategy.validateCreate para netear antes del chequeo de cupo.
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => AppliedCustomerCreditDto)
  customerCredits?: AppliedCustomerCreditDto[];

  // La genera el frontend al abrir el formulario; un reintento con la misma clave no duplica si el pedido coincide (ver DocumentsService.createDraft).
  @IsOptional()
  @IsUUID()
  idempotencyKey?: string;

  @IsArray()
  @ArrayNotEmpty()
  @ValidateNested({ each: true })
  @Type(() => CreateDocumentItemDto)
  items!: CreateDocumentItemDto[];
}
