import 'reflect-metadata';
import { readdirSync, statSync } from 'fs';
import { join } from 'path';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Controller, Get } from '@nestjs/common';
import {
  Permissions,
  PERMISSIONS_KEY,
} from '@/common/decorators/permissions.decorator';
import { Public } from '@/common/decorators/public.decorator';
import {
  AnyLoggedInUser,
  OPEN_ON_PURPOSE_KEYS,
  PermissionCheckedInService,
} from '@/common/decorators/route-access.decorator';

const SRC_DIR = join(__dirname, '..', '..');
const MIN_CONTROLLERS = 18;

type ControllerClass = new () => object;

function findControllerFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const fullPath = join(directory, entry);
    if (statSync(fullPath).isDirectory()) return findControllerFiles(fullPath);
    return entry.endsWith('.controller.ts') ? [fullPath] : [];
  });
}

function loadControllers(directory: string): ControllerClass[] {
  return findControllerFiles(directory).flatMap((file) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const exported = require(file) as Record<string, unknown>;
    return Object.values(exported).filter(
      (value): value is ControllerClass =>
        typeof value === 'function' &&
        Reflect.getMetadata(PATH_METADATA, value) !== undefined,
    );
  });
}

// Si el recorrido no encuentra controllers, la prueba pasaría vacía
function assertEnoughControllers(controllers: ControllerClass[]) {
  if (controllers.length < MIN_CONTROLLERS) {
    throw new Error(
      `Se encontraron ${controllers.length} controllers y se esperaban al menos ${MIN_CONTROLLERS}: el recorrido de la prueba está roto.`,
    );
  }
}

function findRouteNames(controller: ControllerClass) {
  const prototype = controller.prototype as Record<string, unknown>;
  return Object.getOwnPropertyNames(prototype).filter(
    (name) =>
      typeof prototype[name] === 'function' &&
      Reflect.getMetadata(METHOD_METADATA, prototype[name]) !== undefined,
  );
}

// Un @Permissions vacío cuenta como no declarado, igual que en el guard
function hasPermissions(target: object) {
  const permissions = Reflect.getMetadata(PERMISSIONS_KEY, target) as
    string[] | undefined;
  return !!permissions?.length;
}

function hasOpenLabel(target: object) {
  return OPEN_ON_PURPOSE_KEYS.some(
    (key) => Reflect.getMetadata(key, target) !== undefined,
  );
}

function findRouteAccessProblems(controllers: ControllerClass[]) {
  const missing: string[] = [];
  const contradictory: string[] = [];
  for (const controller of controllers) {
    const prototype = controller.prototype as Record<string, object>;
    for (const name of findRouteNames(controller)) {
      const handler = prototype[name];
      const route = `${controller.name}.${name}`;
      const hasAccess =
        hasPermissions(handler) ||
        hasPermissions(controller) ||
        hasOpenLabel(handler) ||
        hasOpenLabel(controller);
      if (!hasAccess) missing.push(route);
      // El @Permissions de la clase gana sobre la etiqueta del método
      if (hasPermissions(controller) && hasOpenLabel(handler)) {
        contradictory.push(route);
      }
    }
  }
  return { missing, contradictory };
}

describe('acceso de las rutas', () => {
  const controllers = loadControllers(SRC_DIR);

  it('el recorrido encuentra los controllers del proyecto', () => {
    expect(() => assertEnoughControllers(controllers)).not.toThrow();
  });

  it('un recorrido que no encuentra controllers falla', () => {
    expect(() => assertEnoughControllers([])).toThrow(/recorrido/);
  });

  it('toda ruta declara quién entra', () => {
    const { missing } = findRouteAccessProblems(controllers);
    if (missing.length > 0) {
      throw new Error(
        `Rutas sin declarar acceso (darían 403 a todos): ${missing.join(', ')}. ` +
          'Agrega @Permissions(...), @Public(), @AnyLoggedInUser() o @PermissionCheckedInService().',
      );
    }
  });

  it('ninguna ruta mezcla @Permissions de la clase con una etiqueta de acceso abierto', () => {
    const { contradictory } = findRouteAccessProblems(controllers);
    if (contradictory.length > 0) {
      throw new Error(
        `Rutas con acceso contradictorio: ${contradictory.join(', ')}. ` +
          'El @Permissions de la clase gana sobre la etiqueta del método: quita uno de los dos o mueve @Permissions a cada método.',
      );
    }
  });

  describe('detección con controllers de ejemplo', () => {
    @Controller('bare')
    class BareController {
      @Get()
      list() {}
    }

    @Controller('empty')
    class EmptyPermissionsController {
      @Permissions()
      @Get()
      list() {}
    }

    @Controller('ok')
    class DeclaredController {
      @Permissions('x')
      @Get()
      withPermission() {}

      @Public()
      @Get('public')
      publicRoute() {}
    }

    @Permissions('x')
    @Controller('class-permission')
    class ClassPermissionController {
      @Get()
      plain() {}

      @AnyLoggedInUser()
      @Get('any')
      withAnyUser() {}

      @Public()
      @Get('public')
      withPublic() {}

      @PermissionCheckedInService()
      @Get('service')
      withService() {}
    }

    it('una ruta sin decorador cuenta como sin declarar', () => {
      const { missing } = findRouteAccessProblems([BareController]);
      expect(missing).toEqual(['BareController.list']);
    });

    it('@Permissions() vacío cuenta como no declarado', () => {
      const { missing } = findRouteAccessProblems([EmptyPermissionsController]);
      expect(missing).toEqual(['EmptyPermissionsController.list']);
    });

    it('rutas con @Permissions o etiqueta no se reportan', () => {
      const problems = findRouteAccessProblems([DeclaredController]);
      expect(problems).toEqual({ missing: [], contradictory: [] });
    });

    it('@Permissions en la clase y etiqueta abierta en el método es contradictorio', () => {
      const { missing, contradictory } = findRouteAccessProblems([
        ClassPermissionController,
      ]);
      expect(missing).toEqual([]);
      expect(contradictory).toEqual([
        'ClassPermissionController.withAnyUser',
        'ClassPermissionController.withPublic',
        'ClassPermissionController.withService',
      ]);
    });
  });
});
