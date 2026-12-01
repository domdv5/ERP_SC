import { ParseUUIDPipe, ValidationPipe } from '@nestjs/common';
import { UpdateAuthDto } from './update-auth.dto';

// Mismas opciones que main.ts
const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: true,
});

const validate = (body: unknown) =>
  pipe.transform(body, { type: 'body', metatype: UpdateAuthDto }) as Promise<
    UpdateAuthDto & Record<string, unknown>
  >;

describe('UpdateAuthDto', () => {
  it('sin `active` en el cuerpo no lo agrega (no reactiva usuarios)', async () => {
    const dto = await validate({ password: 'Nueva1234' });
    expect(dto.active).toBeUndefined();
  });

  it('`active: false` se conserva', async () => {
    const dto = await validate({ active: false });
    expect(dto.active).toBe(false);
  });
});

describe('PATCH /auth/:id: id', () => {
  it('rechaza un id que no es UUID', async () => {
    await expect(
      new ParseUUIDPipe().transform('no-es-uuid', { type: 'param' }),
    ).rejects.toThrow();
  });
});
