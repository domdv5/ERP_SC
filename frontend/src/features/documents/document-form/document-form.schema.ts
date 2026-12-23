import { z } from 'zod'

export const documentItemSchema = z.object({
  productId: z.string().min(1, 'Selecciona un producto'),
  productCode: z.string(),
  productDesc: z.string(),
  quantity: z.coerce.number().positive('La cantidad debe ser mayor a 0'),
  unitCost: z.coerce.number().nonnegative('El costo no puede ser negativo').optional(),
  // Preventas y remisiones: precio de venta de la línea; si se omite, el backend usa el precio de venta del producto.
  unitPrice: z.coerce.number().nonnegative('El precio no puede ser negativo').optional(),
  // Nota de talla por línea: solo se usa en traslados. Se admite la cadena vacía para que el
  // campo vacío del formulario no falle la validación.
  observaciones: z.string().max(500, 'Máximo 500 caracteres').optional().or(z.literal('')),
  // Instante ISO en que se agregó o se pistoleó por última vez el producto
  addedAt: z.string().optional(),
})

export const documentFormSchema = z
  .object({
    // POS/COT solo para que el tipo encaje al reabrir en edición; el form redirige al checkout si detecta un borrador de venta.
    type: z.enum([
      'CM',
      'DVC',
      'EAI',
      'SAJ',
      'T',
      'PV',
      'REM',
      'DVV',
      'POS',
      'COT',
      'CMO',
      'POSO',
    ] as const),
    date: z.string().min(1, 'La fecha es requerida'),
    thirdPartyId: z.string().optional(),
    customerBranchId: z.string().optional(),
    // Preventas y remisiones: vendedora responsable de la operación.
    sellerId: z.string().optional(),
    receiverId: z.string().optional(),
    // Solo CM: marca del proveedor a la que pertenece la compra.
    brandId: z.string().optional(),
    warehouseId: z.string().optional(),
    sourceBinId: z.string().optional(),
    destWarehouseId: z.string().optional(),
    destBinId: z.string().optional(),
    // Solo en entradas por ajuste: el motivo. La explicación libre se valida como obligatoria más
    // abajo, solo cuando el motivo es "otro".
    adjustmentReason: z
      .enum(['negativo', 'inventario_general', 'traspaso_costo', 'otro'] as const)
      .optional(),
    adjustmentReasonOther: z
      .string()
      .max(300, 'Máximo 300 caracteres')
      .optional()
      .or(z.literal('')),
    // Devoluciones en venta: modalidad de la devolución. Obligatoria solo para DVV (se valida más abajo).
    refundMethod: z
      .enum(['saldo_a_favor', 'cambio_producto', 'devolucion_dinero'] as const)
      .optional(),
    // Solo DVV con saldo a favor: dónde se usa el saldo. Sin valor por defecto, el operador debe elegir.
    creditUsableIn: z.enum(['facturacion', 'administracion'] as const).optional(),
    // CM: marca de compra oficial. CM oficial y CMO: factura del proveedor (obligatoria, se valida abajo).
    officialPurchase: z.boolean().optional(),
    supplierInvoiceNumber: z.string().max(50, 'Máximo 50 caracteres').optional(),
    // Solo CMO: CM de origen cuando se llega desde la bandeja.
    sourceDocumentId: z.string().optional(),
    notes: z.string().optional(),
    items: z.array(documentItemSchema).min(1, 'Agrega al menos un ítem'),
  })
  .superRefine((data, ctx) => {
    if (data.type === 'CM' || data.type === 'DVC' || data.type === 'CMO') {
      if (!data.thirdPartyId) {
        ctx.addIssue({
          code: 'custom',
          message: 'El proveedor es requerido',
          path: ['thirdPartyId'],
        })
      }
    }
    if (
      (data.type === 'CM' && data.officialPurchase && !data.supplierInvoiceNumber?.trim()) ||
      (data.type === 'CMO' && !data.supplierInvoiceNumber?.trim())
    ) {
      ctx.addIssue({
        code: 'custom',
        message: 'El número de factura del proveedor es requerido',
        path: ['supplierInvoiceNumber'],
      })
    }
    if (data.type === 'CMO') {
      data.items.forEach((item, index) => {
        if (item.unitCost === undefined || item.unitCost <= 0) {
          ctx.addIssue({
            code: 'custom',
            message: 'El valor unitario (sin IVA) es obligatorio y debe ser mayor a cero',
            path: ['items', index, 'unitCost'],
          })
        }
      })
    }
    // Preventas y remisiones comparten campos de venta: cliente y vendedora obligatorios.
    if (data.type === 'PV' || data.type === 'REM') {
      if (!data.thirdPartyId) {
        ctx.addIssue({
          code: 'custom',
          message: 'El cliente es requerido',
          path: ['thirdPartyId'],
        })
      }
      if (!data.sellerId) {
        ctx.addIssue({
          code: 'custom',
          message: 'La vendedora es requerida',
          path: ['sellerId'],
        })
      }
    }
    if (data.type === 'CM' && !data.brandId) {
      ctx.addIssue({
        code: 'custom',
        message: 'La marca es requerida',
        path: ['brandId'],
      })
    }
    if (data.type === 'CM' && !data.receiverId) {
      ctx.addIssue({
        code: 'custom',
        message: 'Indica quién recibió la mercancía',
        path: ['receiverId'],
      })
    }
    // Devolución en venta: cliente y modalidad obligatorios. No cuelga del bloque PV/REM porque
    // la DVV no lleva vendedora.
    if (data.type === 'DVV') {
      if (!data.thirdPartyId) {
        ctx.addIssue({
          code: 'custom',
          message: 'El cliente es requerido',
          path: ['thirdPartyId'],
        })
      }
      if (!data.refundMethod) {
        ctx.addIssue({
          code: 'custom',
          message: 'La modalidad de devolución es requerida',
          path: ['refundMethod'],
        })
      }
      if (data.refundMethod === 'saldo_a_favor' && !data.creditUsableIn) {
        ctx.addIssue({
          code: 'custom',
          message: 'Elige dónde se usa el saldo a favor: en facturación o en administración',
          path: ['creditUsableIn'],
        })
      }
    }
    if (data.type === 'EAI') {
      data.items.forEach((item, index) => {
        if (item.unitCost === undefined || item.unitCost <= 0) {
          ctx.addIssue({
            code: 'custom',
            message: 'El costo unitario es obligatorio y debe ser mayor a cero',
            path: ['items', index, 'unitCost'],
          })
        }
      })
      if (!data.adjustmentReason) {
        ctx.addIssue({
          code: 'custom',
          message: 'El motivo del ajuste es requerido',
          path: ['adjustmentReason'],
        })
      }
      if (data.adjustmentReason === 'otro' && !data.adjustmentReasonOther?.trim()) {
        ctx.addIssue({
          code: 'custom',
          message: 'Describe el motivo del ajuste',
          path: ['adjustmentReasonOther'],
        })
      }
    }
    if (data.type === 'T') {
      if (!data.warehouseId) {
        ctx.addIssue({
          code: 'custom',
          message: 'La bodega origen es requerida',
          path: ['warehouseId'],
        })
      }
      if (!data.destWarehouseId) {
        ctx.addIssue({
          code: 'custom',
          message: 'La bodega destino es requerida',
          path: ['destWarehouseId'],
        })
      }
      if (data.warehouseId && data.destWarehouseId && data.warehouseId === data.destWarehouseId) {
        ctx.addIssue({
          code: 'custom',
          message: 'Las bodegas origen y destino deben ser distintas',
          path: ['destWarehouseId'],
        })
      }
      if (data.destBinId) {
        const distinctProductIds = new Set(data.items.map((item) => item.productId))
        if (distinctProductIds.size > 1) {
          ctx.addIssue({
            code: 'custom',
            message: 'Un traslado a bulto solo puede contener un único producto',
            path: ['destBinId'],
          })
        }
      }
    }
  })

export type DocumentFormValues = z.infer<typeof documentFormSchema>
