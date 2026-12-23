import {
  buildInvoiceStateFilter,
  getInvoiceView,
  type InvoiceRow,
} from './invoice-state';

const NOW = new Date('2026-12-23T15:00:00Z');
const minutesFromNow = (minutes: number) =>
  new Date(NOW.getTime() + minutes * 60_000);

const pending: InvoiceRow = {
  status: 'pending',
  lastResponseCode: null,
  lastResponseMessage: null,
  lastAttemptAt: null,
  nextCheckAt: NOW,
  createdAt: NOW,
};
const view = (changes: Partial<InvoiceRow>) =>
  getInvoiceView({ ...pending, ...changes }, NOW);

describe('getInvoiceView', () => {
  it('aceptada: sin mensaje ni reintento', () => {
    expect(
      view({
        status: 'sent',
        lastResponseCode: '00',
        lastResponseMessage: 'Autorizada',
        nextCheckAt: null,
      }),
    ).toEqual({ state: 'accepted', message: null, canRetry: false });
  });

  it('rechazada: muestra el motivo y deja reintentar', () => {
    expect(
      view({
        status: 'rejected',
        lastResponseCode: '89',
        lastResponseMessage: 'Falta la ciudad',
        nextCheckAt: null,
      }),
    ).toEqual({
      state: 'rejected',
      message: 'Falta la ciudad',
      canRetry: true,
    });
  });

  it('recién confirmada: en proceso', () => {
    expect(view({})).toEqual({
      state: 'in_process',
      message: null,
      canRetry: false,
    });
  });

  it('esperando a la DIAN: en proceso, sin mostrar el mensaje técnico', () => {
    expect(
      view({
        lastResponseCode: '30',
        lastResponseMessage: 'Se envió el archivo .zip a la DIAN',
        lastAttemptAt: minutesFromNow(-59),
        nextCheckAt: minutesFromNow(5),
      }),
    ).toEqual({ state: 'in_process', message: null, canRetry: false });
  });

  it('más de 1 hora esperando a la DIAN: revisar, sin reintento', () => {
    expect(
      view({
        lastResponseCode: '30',
        lastAttemptAt: minutesFromNow(-61),
        nextCheckAt: minutesFromNow(5),
      }),
    ).toMatchObject({ state: 'needs_review', canRetry: false });
  });

  it.each(['no_answer', 'not_sent'])(
    'Britek no contestó (%s): en proceso con reintento, y revisar después de 1 hora',
    (lastResponseCode) => {
      const noAnswer = {
        lastResponseCode,
        lastResponseMessage: 'Britek no respondió',
        lastAttemptAt: minutesFromNow(-10),
        nextCheckAt: minutesFromNow(20),
      };
      expect(view(noAnswer)).toEqual({
        state: 'in_process',
        message: 'Britek no respondió',
        canRetry: true,
      });
      expect(
        view({ ...noAnswer, createdAt: minutesFromNow(-61) }),
      ).toMatchObject({ state: 'needs_review', canRetry: true });
    },
  );

  it.each(['exists', '89'])(
    'el sistema dejó de intentar (%s): revisar, sin reintento',
    (lastResponseCode) => {
      expect(
        view({
          lastResponseCode,
          lastResponseMessage: 'revisar en el portal',
          lastAttemptAt: NOW,
          nextCheckAt: null,
        }),
      ).toEqual({
        state: 'needs_review',
        message: 'revisar en el portal',
        canRetry: false,
      });
    },
  );

  it.each(['89', 'refused', 'no_answer'])(
    'recién reintentada una venta vieja (%s): en proceso, sin el motivo anterior',
    (lastResponseCode) => {
      expect(
        view({
          lastResponseCode,
          lastResponseMessage: 'Falta la ciudad',
          lastAttemptAt: minutesFromNow(-600),
          createdAt: minutesFromNow(-600),
        }),
      ).toEqual({ state: 'in_process', message: null, canRetry: false });
    },
  );

  it('nadie la procesó en 1 hora: revisar', () => {
    expect(view({ nextCheckAt: minutesFromNow(-61) }).state).toBe(
      'needs_review',
    );
  });
});

describe('buildInvoiceStateFilter', () => {
  it.each([
    ['accepted', { status: 'sent' }],
    ['rejected', { status: 'rejected' }],
  ] as const)('%s filtra por estado guardado', (state, expected) => {
    expect(buildInvoiceStateFilter(state, NOW)).toEqual(expected);
  });
});
