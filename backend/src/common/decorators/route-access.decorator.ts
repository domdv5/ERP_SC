import { SetMetadata } from '@nestjs/common';
import { IS_PUBLIC_KEY } from './public.decorator';

export const ANY_LOGGED_IN_USER_KEY = 'anyLoggedInUser';
export const PERMISSION_CHECKED_IN_SERVICE_KEY = 'permissionCheckedInService';

// Abierta a todo usuario con sesión, a propósito
export const AnyLoggedInUser = () => SetMetadata(ANY_LOGGED_IN_USER_KEY, true);

// El permiso depende de datos del pedido (p. ej. el tipo de documento) y lo valida el service
export const PermissionCheckedInService = () =>
  SetMetadata(PERMISSION_CHECKED_IN_SERVICE_KEY, true);

// Fuente única de las etiquetas que dejan abierta una ruta sin @Permissions
export const OPEN_ON_PURPOSE_KEYS = [
  IS_PUBLIC_KEY,
  ANY_LOGGED_IN_USER_KEY,
  PERMISSION_CHECKED_IN_SERVICE_KEY,
];
