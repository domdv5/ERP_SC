import { ThirdPartiesService } from './third-parties.service';
import type { PrismaService } from '@/prisma/prisma.service';
import type { JwtPayload } from '@/common/types';

const user = { permissions: ['thirdparty.read'] } as JwtPayload;

describe('ThirdPartiesService.findAll — búsqueda', () => {
  const findPage = jest.fn();
  const count = jest.fn();
  const prisma = {
    thirdParty: { count },
    paginated: { thirdParty: { findPage } },
  };
  const service = new ThirdPartiesService(prisma as unknown as PrismaService);

  beforeEach(() => {
    findPage.mockReset().mockResolvedValue({
      items: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });
    count.mockReset().mockResolvedValue(0);
  });

  it('busca por nombre, documento y marca activa del proveedor', async () => {
    await service.findAll({ search: 'nike', isSupplier: true }, user);

    expect(findPage.mock.calls[0][0].where).toEqual({
      isActive: true,
      isSupplier: true,
      OR: [
        { name: { contains: 'nike', mode: 'insensitive' } },
        { documentNumber: { contains: 'nike', mode: 'insensitive' } },
        {
          supplier: {
            brands: {
              some: {
                active: true,
                name: { contains: 'nike', mode: 'insensitive' },
              },
            },
          },
        },
      ],
    });
  });
});
