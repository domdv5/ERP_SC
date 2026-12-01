import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { Public } from '@/common/decorators/public.decorator';
import {
  AnyLoggedInUser,
  PermissionCheckedInService,
} from '@/common/decorators/route-access.decorator';
import { PermissionsGuard } from './permissions.guard';

@Permissions('label-class')
class ClassPermissionController {
  @AnyLoggedInUser()
  openHandler() {}
}

class EmptyPermissionsController {
  @Permissions()
  handler() {}
}

@AnyLoggedInUser()
class LabelledClassController {
  @Permissions('x')
  handler() {}
}

class BareController {
  handler() {}
}

class OpenHandlerController {
  @AnyLoggedInUser()
  anyUser() {}

  @PermissionCheckedInService()
  inService() {}

  @Public()
  publicRoute() {}

  @Permissions('x')
  needsX() {}
}

@AnyLoggedInUser()
class OpenClassController {
  handler() {}
}

function buildContext(
  controller: new () => object,
  method: string,
  permissions: string[],
): ExecutionContext {
  const handler = (controller.prototype as Record<string, () => void>)[method];
  return {
    getHandler: () => handler,
    getClass: () => controller,
    switchToHttp: () => ({ getRequest: () => ({ user: { permissions } }) }),
  } as unknown as ExecutionContext;
}

describe('PermissionsGuard', () => {
  const guard = new PermissionsGuard(new Reflector());

  it('ruta sin decorador de acceso → 403 aunque el usuario tenga permisos', () => {
    const context = buildContext(BareController, 'handler', ['x']);
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('@AnyLoggedInUser deja pasar', () => {
    const context = buildContext(OpenHandlerController, 'anyUser', []);
    expect(guard.canActivate(context)).toBe(true);
  });

  it('@PermissionCheckedInService deja pasar', () => {
    const context = buildContext(OpenHandlerController, 'inService', []);
    expect(guard.canActivate(context)).toBe(true);
  });

  it('@Public deja pasar', () => {
    const context = buildContext(OpenHandlerController, 'publicRoute', []);
    expect(guard.canActivate(context)).toBe(true);
  });

  it('@Permissions sin el permiso → 403', () => {
    const context = buildContext(OpenHandlerController, 'needsX', ['y']);
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('@Permissions con el permiso deja pasar', () => {
    const context = buildContext(OpenHandlerController, 'needsX', ['x']);
    expect(guard.canActivate(context)).toBe(true);
  });

  it('la etiqueta puesta en la clase aplica a sus rutas', () => {
    const context = buildContext(OpenClassController, 'handler', []);
    expect(guard.canActivate(context)).toBe(true);
  });

  it('@Permissions() vacío sin etiqueta → 403', () => {
    const context = buildContext(EmptyPermissionsController, 'handler', ['x']);
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('@Permissions de la clase gana sobre @AnyLoggedInUser del método → 403 sin el permiso', () => {
    const context = buildContext(ClassPermissionController, 'openHandler', []);
    expect(() => guard.canActivate(context)).toThrow(ForbiddenException);
  });

  it('@Permissions del método sobre una etiqueta de clase exige ese permiso', () => {
    const denied = buildContext(LabelledClassController, 'handler', []);
    expect(() => guard.canActivate(denied)).toThrow(ForbiddenException);
    const allowed = buildContext(LabelledClassController, 'handler', ['x']);
    expect(guard.canActivate(allowed)).toBe(true);
  });
});
