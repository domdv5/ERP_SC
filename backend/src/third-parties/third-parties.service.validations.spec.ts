import { BadRequestException } from '@nestjs/common';
import { ThirdPartiesService } from './third-parties.service';
import type { PrismaService } from '@/prisma/prisma.service';
import type { JwtPayload } from '@/common/types';
import type { CreateThirdPartyDto } from './dto/index';

const USER: JwtPayload = {
  sub: 'u-1',
  name: 'Admin',
  username: 'admin',
  permissions: [
    'thirdparty.role.customer',
    'thirdparty.role.supplier',
    'thirdparty.role.seller',
    'thirdparty.role.receiver',
  ],
  roles: [],
  tokenVersion: 0,
};

const NO_ROLE_MESSAGE =
  'El tercero debe tener al menos un rol: cliente, proveedor, vendedor o recibe mercancía.';
const LEGAL_PERSON_MESSAGE =
  'Una persona jurídica debe usar NIT como tipo de documento.';

const NATURAL_SELLER: CreateThirdPartyDto = {
  name: 'Ana Pérez',
  personType: 'natural',
  firstName: 'Ana',
  lastName: 'Pérez',
  documentType: 'CC',
  documentNumber: '1012345678',
  isSeller: true,
} as CreateThirdPartyDto;

type Stored = Record<string, unknown>;

// `afterUpdate` es lo que devuelve la base tras aplicar el PATCH (estado ya mezclado)
function buildService(stored: Stored, afterUpdate: Stored) {
  const create = jest.fn().mockResolvedValue({ id: 'tp-1' });
  const update = jest.fn().mockResolvedValue(afterUpdate);
  const tx = {
    thirdParty: {
      create,
      update,
      findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'tp-1' }),
    },
  };
  const service = new ThirdPartiesService({
    thirdParty: { findUnique: jest.fn().mockResolvedValue(stored) },
    $transaction: (callback: (client: typeof tx) => Promise<unknown>) =>
      callback(tx),
  } as unknown as PrismaService);
  return { service, create, update };
}

const SELLER_ROW = {
  isCustomer: false,
  isSupplier: false,
  isSeller: true,
  isReceiver: false,
  personType: 'natural',
  documentType: 'CC',
  documentNumber: '1012345678',
};

describe('ThirdPartiesService — validaciones que bloquean', () => {
  it('crear sin ningún rol responde 400 sin escribir', async () => {
    const { service, create } = buildService({}, {});

    await expect(
      service.create({ ...NATURAL_SELLER, isSeller: false }, USER),
    ).rejects.toThrow(new BadRequestException(NO_ROLE_MESSAGE));
    expect(create).not.toHaveBeenCalled();
  });

  it('crear persona jurídica con CC responde 400 sin escribir', async () => {
    const { service, create } = buildService({}, {});

    await expect(
      service.create({ ...NATURAL_SELLER, personType: 'juridica' }, USER),
    ).rejects.toThrow(new BadRequestException(LEGAL_PERSON_MESSAGE));
    expect(create).not.toHaveBeenCalled();
  });

  it('editar quitando todos los roles responde 400', async () => {
    const { service } = buildService(SELLER_ROW, {
      ...SELLER_ROW,
      isSeller: false,
    });

    await expect(
      service.update('tp-1', { isSeller: false }, USER),
    ).rejects.toThrow(new BadRequestException(NO_ROLE_MESSAGE));
  });

  it('editar otro campo de un tercero viejo sin roles no lo bloquea', async () => {
    const legacyRow = { ...SELLER_ROW, isSeller: false };
    const { service, update } = buildService(legacyRow, legacyRow);

    await service.update('tp-1', { phone: '3001112233' }, USER);

    expect(update).toHaveBeenCalled();
  });

  it('editar a persona jurídica con CC guardada responde 400', async () => {
    const { service } = buildService(SELLER_ROW, {
      ...SELLER_ROW,
      personType: 'juridica',
    });

    await expect(
      service.update('tp-1', { personType: 'juridica' }, USER),
    ).rejects.toThrow(new BadRequestException(LEGAL_PERSON_MESSAGE));
  });
});

describe('ThirdPartiesService.update — perfil de proveedor', () => {
  it('con número interno crea o actualiza el proveedor (upsert)', async () => {
    const { service, update } = buildService(SELLER_ROW, SELLER_ROW);

    await service.update(
      'tp-1',
      { isSupplier: true, internalNumber: 123456, discountNotes: 'nota' },
      USER,
    );

    const profile = { internalNumber: 123456, discountNotes: 'nota' };
    expect(update.mock.calls[0][0].data.supplier).toEqual({
      upsert: { create: profile, update: profile },
    });
  });

  it('solo con notas de descuento actualiza sin crear el proveedor', async () => {
    const { service, update } = buildService(SELLER_ROW, SELLER_ROW);

    await service.update(
      'tp-1',
      { isSupplier: true, discountNotes: 'nota' },
      USER,
    );

    expect(update.mock.calls[0][0].data.supplier).toEqual({
      update: { discountNotes: 'nota' },
    });
  });
});
