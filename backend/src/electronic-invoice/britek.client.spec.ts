import { BritekClient } from './britek.client';
import type { InvoiceData } from './invoice-data';

const data = {
  number: '1',
  notes: '',
  customer: {},
  lines: [],
  totals: { base: '0.00', tax: '0.00', total: '0.00' },
} as unknown as InvoiceData;

const networkError = (cause: object) =>
  Object.assign(new TypeError('fetch failed'), { cause });

describe('BritekClient.register: ¿el envío pudo llegar?', () => {
  const client = new BritekClient({ get: () => 'x' } as any);
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    jest.spyOn((client as any).logger, 'warn').mockImplementation(() => {});
    fetchMock = jest.spyOn(global, 'fetch');
  });
  afterEach(() => jest.restoreAllMocks());

  // Los escapes de XML piden texto: los campos vacíos no importan aquí
  const register = () =>
    client.register({
      ...data,
      customer: new Proxy({}, { get: () => '' }) as InvoiceData['customer'],
    });

  it.each([
    ['sin DNS', { code: 'ENOTFOUND', syscall: 'getaddrinfo' }],
    ['conexión rechazada', { code: 'ECONNREFUSED', syscall: 'connect' }],
    ['no conecta a tiempo', { code: 'UND_ERR_CONNECT_TIMEOUT' }],
    ['URL mal escrita', { code: 'ERR_INVALID_URL' }],
    [
      'varias direcciones, ninguna conecta',
      { errors: [{ syscall: 'connect' }, { syscall: 'connect' }] },
    ],
  ])('%s: no llegó a salir', async (_, cause) => {
    fetchMock.mockRejectedValue(networkError(cause));

    await expect(register()).resolves.toEqual({ kind: 'not_sent' });
  });

  it.each([
    ['conexión cortada', { code: 'ECONNRESET', syscall: 'read' }],
    ['sin respuesta a tiempo', { code: 'UND_ERR_HEADERS_TIMEOUT' }],
  ])('%s: pudo llegar', async (_, cause) => {
    fetchMock.mockRejectedValue(networkError(cause));

    await expect(register()).resolves.toEqual({ kind: 'unknown' });
  });

  it('error HTTP: pudo llegar', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500 } as Response);

    await expect(register()).resolves.toEqual({ kind: 'unknown' });
  });
});
