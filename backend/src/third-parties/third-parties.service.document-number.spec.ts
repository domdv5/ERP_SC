import { BadRequestException } from '@nestjs/common';
import { ThirdPartiesService } from './third-parties.service';
import type { PrismaService } from '@/prisma/prisma.service';
import type { JwtPayload } from '@/common/types';
import type { CreateThirdPartyDto } from './dto/index';

const USER: JwtPayload = {
  sub: 'u-1',
  name: 'Admin',
  username: 'admin',
  permissions: ['thirdparty.role.seller'],
  roles: [],
  tokenVersion: 0,
};

const SELLER_DTO: CreateThirdPartyDto = {
  name: 'Empresa SAS',
  personType: 'juridica',
  documentType: 'NIT',
  documentNumber: '900.123.185-7',
  isSeller: true,
} as CreateThirdPartyDto;

function buildService(stored = { documentType: 'NIT', documentNumber: '' }) {
  const create = jest.fn().mockResolvedValue({ id: 'tp-1' });
  const update = jest.fn().mockResolvedValue({
    isSeller: true,
    personType: 'natural',
    documentType: 'CC',
  });
  const tx = {
    thirdParty: {
      create,
      update,
      findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'tp-1' }),
    },
  };
  const service = new ThirdPartiesService({
    thirdParty: {
      findUnique: jest.fn().mockResolvedValue({ isSeller: true, ...stored }),
    },
    $transaction: (callback: (client: typeof tx) => Promise<unknown>) =>
      callback(tx),
  } as unknown as PrismaService);
  return { service, create, update };
}

describe('ThirdPartiesService — número de documento limpio', () => {
  it('crear guarda el NIT sin puntos ni dígito de verificación', async () => {
    const { service, create } = buildService();

    await service.create(SELLER_DTO, USER);

    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({ documentNumber: '900123185' }),
    });
  });

  it('crear con dígito equivocado responde 400 sin escribir', async () => {
    const { service, create } = buildService();

    await expect(
      service.create({ ...SELLER_DTO, documentNumber: '900123185-1' }, USER),
    ).rejects.toThrow(
      new BadRequestException(
        'El dígito de verificación no corresponde al NIT',
      ),
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('editar guarda el número limpio', async () => {
    const { service, update } = buildService();

    await service.update(
      'tp-1',
      { documentType: 'CC', documentNumber: '1.234.567' },
      USER,
    );

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ documentNumber: '1234567' }),
      }),
    );
  });

  it('editar una CC con letras responde 400 sin escribir', async () => {
    const { service, update } = buildService();

    await expect(
      service.update(
        'tp-1',
        { documentType: 'CC', documentNumber: '12AB34' },
        USER,
      ),
    ).rejects.toThrow(
      new BadRequestException(
        'El número de documento solo puede tener números',
      ),
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('editar solo el número usa el tipo guardado', async () => {
    const { service, update } = buildService({
      documentType: 'NIT',
      documentNumber: '800000000',
    });

    await service.update('tp-1', { documentNumber: '900123185-7' }, USER);

    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ documentNumber: '900123185' }),
      }),
    );
  });

  it('editar solo el tipo aplica la regla al número guardado', async () => {
    const { service, update } = buildService({
      documentType: 'PAS',
      documentNumber: 'AB123',
    });

    await expect(
      service.update('tp-1', { documentType: 'CC' }, USER),
    ).rejects.toThrow(
      new BadRequestException(
        'El número de documento solo puede tener números',
      ),
    );
    expect(update).not.toHaveBeenCalled();
  });

  it('editar otro campo no toca el número guardado', async () => {
    const { service, update } = buildService({
      documentType: 'CC',
      documentNumber: 'LEGADO-1',
    });

    await service.update('tp-1', { phone: '3001234567' }, USER);

    expect(update.mock.calls[0][0].data).not.toHaveProperty('documentNumber');
  });
});

describe('ThirdPartiesService.findThirdPartiesPage — búsqueda por documento', () => {
  it('un NIT escrito con puntos y dígito busca también el número limpio', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = new ThirdPartiesService({
      thirdParty: { findMany, count: jest.fn().mockResolvedValue(0) },
      $transaction: (ops: Promise<unknown>[]) => Promise.all(ops),
    } as unknown as PrismaService);

    await service.findThirdPartiesPage({ search: '900.123.185-7' }, USER);

    expect(findMany.mock.calls[0][0].where.OR).toEqual(
      expect.arrayContaining([
        { documentNumber: { contains: '900.123.185-7', mode: 'insensitive' } },
        { documentNumber: { contains: '900123185', mode: 'insensitive' } },
      ]),
    );
  });
});
