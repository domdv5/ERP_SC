import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { JwtPayload } from '@/common/types';
import { PrismaService } from '@/prisma/prisma.service';
import { AuthService } from './auth.service';

const ADMIN_ROLE_ID = 'role-admin';
const ACCOUNTS_ADMIN_ROLE_ID = 'role-accounts-admin';
const SYSTEM_ONLY_ROLE_ID = 'role-system-only';
const BILLING_ROLE_ID = 'role-billing';
const WAREHOUSE_ROLE_ID = 'role-warehouse';
const EMPTY_ROLE_ID = 'role-empty';

const ACCOUNTS_ADMIN_PERMISSIONS = [
  'user.manage',
  'system.manage',
  'accounts.read',
];

const buildActor = (
  sub: string,
  roles: string[],
  permissions: string[],
): JwtPayload => ({
  sub,
  name: sub,
  username: sub,
  permissions,
  roles,
  tokenVersion: 0,
});

const buildRole = (permissionCodes: string[]) => ({
  rolePermissions: permissionCodes.map((code) => ({ permission: { code } })),
});

describe('AuthService: límites de quien administra usuarios', () => {
  const prisma = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    role: { findMany: jest.fn() },
    userRole: { findMany: jest.fn() },
  };
  const jwt = { sign: jest.fn() };
  const service = new AuthService(
    prisma as unknown as PrismaService,
    jwt as unknown as JwtService,
  );

  const accountsAdmin = buildActor(
    '3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b',
    ['accounts_admin'],
    ACCOUNTS_ADMIN_PERMISSIONS,
  );
  const admin = buildActor(
    'admin-1',
    ['admin'],
    [...ACCOUNTS_ADMIN_PERMISSIONS, 'document.create.POS'],
  );

  const rolesById: Record<string, ReturnType<typeof buildRole>> = {
    [ADMIN_ROLE_ID]: buildRole([
      ...ACCOUNTS_ADMIN_PERMISSIONS,
      'document.create.POS',
    ]),
    [ACCOUNTS_ADMIN_ROLE_ID]: buildRole(ACCOUNTS_ADMIN_PERMISSIONS),
    [SYSTEM_ONLY_ROLE_ID]: buildRole(['system.manage']),
    [BILLING_ROLE_ID]: buildRole(['document.create.POS', 'product.read']),
    [WAREHOUSE_ROLE_ID]: buildRole(['warehouses.read']),
    [EMPTY_ROLE_ID]: buildRole([]),
  };

  const targetRoleIds: Record<string, string[]> = {
    'target-admin': [ADMIN_ROLE_ID],
    'target-accounts-admin': [ACCOUNTS_ADMIN_ROLE_ID],
    'target-mixed': [WAREHOUSE_ROLE_ID, ACCOUNTS_ADMIN_ROLE_ID],
    'target-warehouse': [WAREHOUSE_ROLE_ID],
    'target-empty': [EMPTY_ROLE_ID],
  };

  const expectNoWrite = () => {
    expect(prisma.user.create).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  };

  const newUser = (roleIds: string[]) => ({
    name: 'Nuevo',
    username: 'nuevo',
    password: 'Clave123',
    roleIds,
    active: true,
  });

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.role.findMany.mockImplementation(
      ({ where }: { where: { id: { in: string[] } } }) =>
        Promise.resolve(
          where.id.in
            .filter((roleId) => roleId in rolesById)
            .map((roleId) => rolesById[roleId]),
        ),
    );
    prisma.user.findUnique.mockImplementation(
      ({ where }: { where: { id: string } }) =>
        Promise.resolve(
          where.id in targetRoleIds
            ? {
                userRoles: targetRoleIds[where.id].map((roleId) => ({
                  role: rolesById[roleId],
                })),
              }
            : null,
        ),
    );
    prisma.userRole.findMany.mockResolvedValue([]);
    prisma.user.create.mockResolvedValue({ id: 'new' });
    prisma.user.update.mockResolvedValue({ id: 'target' });
  });

  describe('rechazos', () => {
    it('quien administra cuentas no se edita a sí mismo', async () => {
      await expect(
        service.update(accountsAdmin.sub, { active: false }, accountsAdmin),
      ).rejects.toThrow(ForbiddenException);
      expectNoWrite();
    });

    it('el id propio en mayúsculas tampoco deja editarse', async () => {
      await expect(
        service.update(
          accountsAdmin.sub.toUpperCase(),
          { roleIds: [ADMIN_ROLE_ID] },
          accountsAdmin,
        ),
      ).rejects.toThrow(ForbiddenException);
      expectNoWrite();
    });

    it('el admin no se desactiva a sí mismo', async () => {
      await expect(
        service.update(admin.sub, { active: false }, admin),
      ).rejects.toThrow(ForbiddenException);
      expectNoWrite();
    });

    it('quien administra cuentas no le asigna el rol admin a otro usuario', async () => {
      await expect(
        service.update(
          'target-warehouse',
          { roleIds: [ADMIN_ROLE_ID] },
          accountsAdmin,
        ),
      ).rejects.toThrow(ForbiddenException);
      expectNoWrite();
    });

    it('roles mezclados [billing, admin] se rechazan completos', async () => {
      await expect(
        service.update(
          'target-warehouse',
          { roleIds: [BILLING_ROLE_ID, ADMIN_ROLE_ID] },
          accountsAdmin,
        ),
      ).rejects.toThrow(ForbiddenException);
      expectNoWrite();
    });

    it('quien administra cuentas no crea un usuario con rol que gestiona usuarios', async () => {
      await expect(
        service.create(newUser([ACCOUNTS_ADMIN_ROLE_ID]), accountsAdmin),
      ).rejects.toThrow(ForbiddenException);
      expectNoWrite();
    });

    it('quien administra cuentas no crea un usuario con rol que solo gestiona el sistema', async () => {
      await expect(
        service.create(newUser([SYSTEM_ONLY_ROLE_ID]), accountsAdmin),
      ).rejects.toThrow(ForbiddenException);
      expectNoWrite();
    });

    it('quien administra cuentas no cambia la contraseña de un admin', async () => {
      await expect(
        service.update(
          'target-admin',
          { password: 'Nueva1234' },
          accountsAdmin,
        ),
      ).rejects.toThrow(ForbiddenException);
      expectNoWrite();
    });

    it('un administrador de cuentas no le toma la cuenta a otro (contraseña)', async () => {
      await expect(
        service.update(
          'target-accounts-admin',
          { password: 'Nueva1234' },
          accountsAdmin,
        ),
      ).rejects.toThrow(ForbiddenException);
      expectNoWrite();
    });

    it('quien administra cuentas no desactiva a un admin', async () => {
      await expect(
        service.update('target-admin', { active: false }, accountsAdmin),
      ).rejects.toThrow(ForbiddenException);
      expectNoWrite();
    });

    it('un destino con varios roles se rechaza si uno gestiona usuarios', async () => {
      await expect(
        service.update('target-mixed', { name: 'Otro' }, accountsAdmin),
      ).rejects.toThrow(ForbiddenException);
      expectNoWrite();
    });

    it('crear con un rol que no existe da 404', async () => {
      await expect(
        service.create(newUser(['role-missing']), admin),
      ).rejects.toThrow(NotFoundException);
      expectNoWrite();
    });

    it('editar un usuario que no existe da 404', async () => {
      await expect(
        service.update('target-missing', { name: 'Otro' }, admin),
      ).rejects.toThrow(NotFoundException);
      expectNoWrite();
    });
  });

  describe('permitidos', () => {
    it('quien administra cuentas crea un usuario de facturación aunque el rol tenga permisos que no tiene', async () => {
      await service.create(newUser([BILLING_ROLE_ID]), accountsAdmin);
      expect(prisma.user.create).toHaveBeenCalledTimes(1);
    });

    it('quien administra cuentas cambia la contraseña de un usuario de bodega', async () => {
      await service.update(
        'target-warehouse',
        { password: 'Nueva1234' },
        accountsAdmin,
      );
      expect(prisma.user.update).toHaveBeenCalledTimes(1);
    });

    it('quien administra cuentas desactiva a un usuario de bodega', async () => {
      await service.update(
        'target-warehouse',
        { active: false },
        accountsAdmin,
      );
      expect(prisma.user.update.mock.calls[0][0].data.active).toBe(false);
    });

    it('quien administra cuentas edita a un usuario cuyo rol no tiene permisos', async () => {
      await service.update('target-empty', { name: 'Otro' }, accountsAdmin);
      expect(prisma.user.update).toHaveBeenCalledTimes(1);
    });

    it('el admin crea un usuario administrador de cuentas', async () => {
      await service.create(newUser([ACCOUNTS_ADMIN_ROLE_ID]), admin);
      expect(prisma.user.create).toHaveBeenCalledTimes(1);
    });

    it('el admin edita a otro admin', async () => {
      await service.update('target-admin', { name: 'Otro' }, admin);
      expect(prisma.user.update).toHaveBeenCalledTimes(1);
    });
  });
});
