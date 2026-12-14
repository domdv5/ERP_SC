import { BadRequestException } from '@nestjs/common';
import { WarehouseType } from '@prisma/client';
import { PrismaService } from '@/prisma/prisma.service';

// Toda venta, compra y ajuste (salvo el traslado) opera sobre la única tienda activa
export async function findActiveStore(prisma: PrismaService) {
  const store = await prisma.warehouse.findFirst({
    where: { type: WarehouseType.store, active: true },
  });
  if (!store) {
    throw new BadRequestException(
      'No existe una tienda activa para asignar al documento',
    );
  }
  return store;
}
