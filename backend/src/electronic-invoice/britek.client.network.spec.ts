import { createServer, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { BritekClient } from './britek.client';
import type { InvoiceData } from './invoice-data';

const data = {
  number: '1',
  notes: '',
  customer: new Proxy({}, { get: () => '' }),
  lines: [],
  totals: { base: '0.00', tax: '0.00', total: '0.00' },
} as unknown as InvoiceData;

// Red real en 127.0.0.1: Britek ya recibió la factura cuando algo falla después
describe('BritekClient.register: Britek recibió la factura', () => {
  let server: Server;
  let received: number;

  const start = async (answer: RequestListener) => {
    received = 0;
    server = createServer((request, response) => {
      request.resume().on('end', () => {
        received++;
        answer(request, response);
      });
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const { port } = server.address() as AddressInfo;
    const client = new BritekClient({
      get: () => `http://127.0.0.1:${port}/`,
    } as any);
    jest.spyOn((client as any).logger, 'warn').mockImplementation(() => {});
    return client;
  };

  const closedPort = async () => {
    const closed = createServer();
    await new Promise<void>((done) => closed.listen(0, '127.0.0.1', done));
    const { port } = closed.address() as AddressInfo;
    await new Promise((done) => closed.close(done));
    return port;
  };

  afterEach(async () => {
    server.closeAllConnections();
    await new Promise((done) => server.close(done));
    jest.restoreAllMocks();
  });

  it.each([302, 307, 308])(
    'redirección %i a un servidor caído: pudo llegar',
    async (status) => {
      const location = `http://127.0.0.1:${await closedPort()}/`;
      const client = await start((_, response) =>
        response.writeHead(status, { location }).end(),
      );

      await expect(client.register(data)).resolves.toEqual({ kind: 'unknown' });
      expect(received).toBe(1);
    },
  );

  it('redirección a una dirección inválida: pudo llegar', async () => {
    const client = await start((_, response) =>
      response.writeHead(302, { location: 'http://' }).end(),
    );

    await expect(client.register(data)).resolves.toEqual({ kind: 'unknown' });
  });

  it('conexión cortada después de recibirla: pudo llegar', async () => {
    const client = await start((request) => request.socket.destroy());

    await expect(client.register(data)).resolves.toEqual({ kind: 'unknown' });
    expect(received).toBe(1);
  });
});
