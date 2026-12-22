import { afterConsult, afterRegister } from './invoice-status';

const now = new Date('2026-12-22T15:00:00Z');
const after = (seconds: number) => new Date(now.getTime() + seconds * 1000);

describe('afterRegister', () => {
  it('registrada: guarda el CUFE y consulta en 10 segundos', () => {
    const result = { kind: 'registered', cufe: 'abc' } as const;

    expect(
      afterRegister(result, { attempts: 1, inDoubt: false }, now),
    ).toMatchObject({ cufe: 'abc', nextCheckAt: after(10) });
  });

  it('número que ya existe: queda pendiente y deja de intentar', () => {
    const result = { kind: 'exists', message: 'Ya Existe' } as const;

    expect(afterRegister(result, { attempts: 2, inDoubt: true }, now)).toEqual({
      hasUnansweredSend: true,
      lastResponseCode: 'exists',
      lastResponseMessage: 'Ya existe en la DIAN: revisar en el portal',
      nextCheckAt: null,
    });
  });

  it('false sin envíos anteriores en duda: rechazada', () => {
    const result = {
      kind: 'refused',
      message: 'Usuario no encontrado',
    } as const;

    expect(afterRegister(result, { attempts: 1, inDoubt: false }, now)).toEqual(
      {
        status: 'rejected',
        lastResponseCode: 'refused',
        lastResponseMessage: 'Usuario no encontrado',
        nextCheckAt: null,
      },
    );
  });

  it('false después de un envío sin respuesta: sigue pendiente', () => {
    const result = {
      kind: 'refused',
      message: 'Usuario no encontrado',
    } as const;
    const update = afterRegister(result, { attempts: 2, inDoubt: true }, now);

    expect(update.status).toBeUndefined();
    expect(update).toMatchObject({
      lastResponseCode: 'no_answer',
      nextCheckAt: after(300),
    });
  });

  it.each([false, true])(
    'sin conexión: no agrega duda ni borra la que había (%p)',
    (inDoubt) => {
      const update = afterRegister(
        { kind: 'not_sent' },
        { attempts: 1, inDoubt },
        now,
      );

      expect(update).toEqual({
        hasUnansweredSend: inDoubt,
        lastResponseCode: 'not_sent',
        lastResponseMessage: 'No se pudo conectar con Britek',
        nextCheckAt: after(60),
      });
    },
  );

  it.each([
    [1, 60],
    [2, 300],
    [3, 1800],
    [9, 1800],
  ])('sin respuesta, intento %i: espera %i segundos', (attempts, seconds) => {
    const update = afterRegister(
      { kind: 'unknown' },
      { attempts, inDoubt: false },
      now,
    );

    expect(update.nextCheckAt).toEqual(after(seconds));
    expect(update.status).toBeUndefined();
  });
});

describe('afterConsult', () => {
  const sentAgo = (seconds: number) => after(-seconds);

  it('00: enviada', () => {
    expect(
      afterConsult({ code: '00', message: 'ok' }, sentAgo(15), now),
    ).toMatchObject({ status: 'sent', sentAt: now, nextCheckAt: null });
  });

  it('89 con un envío anterior sin respuesta: no se rechaza', () => {
    const update = afterConsult(
      { code: '89', message: 'Rechazo' },
      sentAgo(15),
      now,
      true,
    );

    expect(update.status).toBeUndefined();
    expect(update).toMatchObject({ lastResponseCode: '89', nextCheckAt: null });
    expect(update.lastResponseMessage).toContain('revisar en el portal');
  });

  it('89: rechazada con el motivo', () => {
    expect(
      afterConsult({ code: '89', message: 'Rechazo' }, sentAgo(15), now),
    ).toEqual({
      status: 'rejected',
      lastResponseCode: '89',
      lastResponseMessage: 'Rechazo',
      nextCheckAt: null,
    });
  });

  it.each([
    [30, 10],
    [300, 60],
    [1800, 300],
    [7200, 1800],
  ])(
    'sin resultado a los %i segundos: vuelve a mirar en %i',
    (age, seconds) => {
      const update = afterConsult(
        { code: '30', message: 'Enviado' },
        sentAgo(age),
        now,
      );

      expect(update.nextCheckAt).toEqual(after(seconds));
      expect(update.status).toBeUndefined();
    },
  );
});
