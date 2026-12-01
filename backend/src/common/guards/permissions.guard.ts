import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PERMISSIONS_KEY } from '@/common/decorators/permissions.decorator';
import { OPEN_ON_PURPOSE_KEYS } from '@/common/decorators/route-access.decorator';
import { RequestWithUser } from '@/common/types';

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<string[]>(
      PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );

    // Cerrado por defecto: una ruta sin declarar quién entra da 403 a todos
    if (!required?.length) {
      const isOpenOnPurpose = OPEN_ON_PURPOSE_KEYS.some((key) =>
        this.reflector.getAllAndOverride<boolean>(key, [
          context.getHandler(),
          context.getClass(),
        ]),
      );
      if (isOpenOnPurpose) return true;
      throw new ForbiddenException(
        'No tienes permisos para realizar esta acción',
      );
    }

    // `user.permissions` viene del JWT: cambiar permisos de un rol no afecta tokens ya emitidos.
    const { user } = context.switchToHttp().getRequest<RequestWithUser>();
    const hasAll = required.every((permission) =>
      user.permissions.includes(permission),
    );

    if (!hasAll) {
      throw new ForbiddenException(
        'No tienes permisos para realizar esta acción',
      );
    }

    return true;
  }
}
