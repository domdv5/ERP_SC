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

  it.each(['exists', '89', 'no_answer'])(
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

  // Evalúa el filtro como lo haría Postgres: comparar contra null nunca coincide
  const matches = (row: any, filter: any): boolean =>
    Object.entries<any>(filter).every(([field, rule]) => {
      if (field === 'AND') return rule.every((part: any) => matches(row, part));
      if (field === 'OR') return rule.some((part: any) => matches(row, part));
      const value = row[field];
      if (rule === null || typeof rule !== 'object') return value === rule;
      if (value === null) return false;
      return Object.entries<any>(rule).every(([operator, limit]) => {
        if (operator === 'gte') return value >= limit;
        if (operator === 'gt') return value > limit;
        if (operator === 'lte') return value <= limit;
        if (operator === 'lt') return value < limit;
        if (operator === 'in') return limit.includes(value);
        if (operator === 'notIn') return !limit.includes(value);
        throw new Error(`Operador sin evaluar: ${operator}`);
      });
    });

  it('cada factura cae solo en el filtro del estado que muestra el detalle', () => {
    const states = [
      'accepted',
      'rejected',
      'in_process',
      'needs_review',
    ] as const;
    const codes = ['', '30', 'sending', 'no_answer', 'refused', '89', 'exists'];
    const rows = [null, -61, -5, 5].flatMap((nextCheck) =>
      [-10, -61].flatMap((created) => [
        { nextCheck, created, code: null, attempt: null },
        ...codes.flatMap((code) =>
          [-10, -61].map((attempt) => ({ nextCheck, created, code, attempt })),
        ),
      ]),
    );

    for (const { nextCheck, created, code, attempt } of rows) {
      const invoice: InvoiceRow = {
        ...pending,
        lastResponseCode: code,
        lastAttemptAt: attempt === null ? null : minutesFromNow(attempt),
        nextCheckAt: nextCheck === null ? null : minutesFromNow(nextCheck),
        createdAt: minutesFromNow(created),
      };
      const matching = states.filter((state) =>
        matches(invoice, buildInvoiceStateFilter(state, NOW)),
      );
      expect(matching).toEqual([getInvoiceView(invoice, NOW).state]);
    }
  });
});
