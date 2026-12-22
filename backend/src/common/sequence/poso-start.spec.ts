import { setPosoStart } from './poso-start';

describe('setPosoStart: arranque de la numeración de facturas de venta', () => {
  const client = { $queryRaw: jest.fn() };

  beforeEach(() => {
    jest.resetAllMocks();
  });

  it('con 4820 la próxima factura es la 004821', async () => {
    client.$queryRaw.mockResolvedValue([{ last_value: 4820 }]);

    await expect(setPosoStart(client, ['4820'])).resolves.toBe('004821');

    const [sql, ...values] = client.$queryRaw.mock.calls[0];
    expect(values).toEqual(['POSO', 4820]);
    // La comparación va dentro del UPDATE: leer y escribir aparte dejaría bajar el consecutivo en una carrera.
    expect(sql.join('?').replace(/\s+/g, ' ')).toContain(
      'DO UPDATE SET "last_value" = EXCLUDED."last_value" WHERE "sequence"."last_value" <= EXCLUDED."last_value"',
    );
  });

  it('rechaza un número menor al consecutivo actual', async () => {
    client.$queryRaw.mockResolvedValue([]);

    await expect(setPosoStart(client, ['10'])).rejects.toThrow(
      'El consecutivo de facturas ya va más adelante de 10: solo se puede subir',
    );
  });

  it.each([
    [[]],
    [['']],
    [['abc']],
    [['-5']],
    [['48.2']],
    [['4,820']],
    [['1e3']],
    [['0x10']],
    [['999999']],
    [['4820', '5000']],
  ])('rechaza la entrada %j sin tocar el consecutivo', async (args) => {
    await expect(setPosoStart(client, args)).rejects.toThrow(
      'Uso: pnpm set-poso-start <último número usado>',
    );
    expect(client.$queryRaw).not.toHaveBeenCalled();
  });
});
