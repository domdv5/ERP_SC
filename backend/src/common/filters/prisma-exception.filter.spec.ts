import { ArgumentsHost, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaExceptionFilter } from './prisma-exception.filter';

describe('PrismaExceptionFilter', () => {
  const filter = new PrismaExceptionFilter();
  const json = jest.fn();
  const status = jest.fn(() => ({ json }));
  const host = {
    switchToHttp: () => ({ getResponse: () => ({ status }) }),
  } as unknown as ArgumentsHost;

  const buildError = (code: string, meta?: Record<string, unknown>) =>
    new Prisma.PrismaClientKnownRequestError('error', {
      code,
      clientVersion: 'test',
      meta,
    });

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(Logger.prototype, 'error').mockImplementation();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });

  it('violación de CHECK del adapter (P2039 + 23514) responde 400 genérico', () => {
    filter.catch(
      buildError('P2039', {
        driverAdapterError: { cause: { code: '23514' } },
      }),
      host,
    );
    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      statusCode: 400,
      message: 'La operación dejaría datos inválidos',
    });
  });

  it('violación de CHECK en query cruda (P2010 + 23514) responde 400 genérico', () => {
    filter.catch(buildError('P2010', { code: '23514' }), host);
    expect(status).toHaveBeenCalledWith(400);
  });

  it('otro error de adapter sigue siendo 500', () => {
    filter.catch(
      buildError('P2039', {
        driverAdapterError: { cause: { code: '40001' } },
      }),
      host,
    );
    expect(status).toHaveBeenCalledWith(500);
    expect(json).toHaveBeenCalledWith({
      statusCode: 500,
      message: 'Error de base de datos',
    });
  });

  it('P2002 sigue respondiendo 409 sin cambios', () => {
    filter.catch(buildError('P2002', { target: ['code'] }), host);
    expect(status).toHaveBeenCalledWith(409);
    expect(json).toHaveBeenCalledWith({
      statusCode: 409,
      message: 'Ya existe un registro con ese valor',
      field: ['code'],
    });
  });
});
