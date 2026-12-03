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

  it('violación de CHECK en query cruda (P2010 + driverAdapterError 23514) responde 400 genérico', () => {
    filter.catch(
      buildError('P2010', {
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

  it('P2010 con meta.code 23514 (forma que Prisma 7 no produce) ya no cuenta como CHECK', () => {
    filter.catch(buildError('P2010', { code: '23514' }), host);
    expect(status).toHaveBeenCalledWith(500);
  });

  it('violación de CHECK se registra como error con el nombre del CHECK', () => {
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    filter.catch(
      buildError('P2039', {
        driverAdapterError: {
          cause: {
            code: '23514',
            message:
              'new row for relation "inventory" violates check constraint "inventory_quantity_non_negative_chk"',
          },
        },
      }),
      host,
    );
    expect(error).toHaveBeenCalledWith(
      expect.stringContaining('inventory_quantity_non_negative_chk'),
    );
    expect(warn).not.toHaveBeenCalled();
    expect(json).toHaveBeenCalledWith({
      statusCode: 400,
      message: 'La operación dejaría datos inválidos',
    });
  });

  it('violación de CHECK sin nombre disponible igual se registra como error', () => {
    const error = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    filter.catch(
      buildError('P2039', {
        driverAdapterError: { cause: { code: '23514' } },
      }),
      host,
    );
    expect(error).toHaveBeenCalledTimes(1);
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
