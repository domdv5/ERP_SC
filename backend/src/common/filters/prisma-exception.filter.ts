import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

type CheckViolationMeta = {
  driverAdapterError?: { cause?: { code?: string; message?: string } };
};

// Postgres 23514 llega como P2039 (adapter) o P2010 (query cruda); en ambos el SQLSTATE va en driverAdapterError.cause.code.
function isCheckViolation(exception: Prisma.PrismaClientKnownRequestError) {
  const meta = exception.meta as CheckViolationMeta | undefined;
  return meta?.driverAdapterError?.cause?.code === '23514';
}

function findCheckName(exception: Prisma.PrismaClientKnownRequestError) {
  const meta = exception.meta as CheckViolationMeta | undefined;
  const text = `${meta?.driverAdapterError?.cause?.message ?? ''} ${exception.message}`;
  return /check constraint "([^"]+)"/.exec(text)?.[1];
}

@Catch(Prisma.PrismaClientKnownRequestError, Prisma.PrismaClientValidationError)
export class PrismaExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(PrismaExceptionFilter.name);

  catch(
    exception:
      Prisma.PrismaClientKnownRequestError | Prisma.PrismaClientValidationError,
    host: ArgumentsHost,
  ) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      switch (exception.code) {
        // P2002: violación de constraint unique (@@unique / @unique).
        case 'P2002':
          return response.status(HttpStatus.CONFLICT).json({
            statusCode: 409,
            message: 'Ya existe un registro con ese valor',
            field: exception.meta?.target,
          });
        // P2025: la operación esperaba un registro (update/delete/connect) que no existe.
        case 'P2025':
          return response.status(HttpStatus.NOT_FOUND).json({
            statusCode: 404,
            message: 'Registro no encontrado',
          });
        // P2003: violación de foreign key (referencia a un id que no existe).
        case 'P2003':
          return response.status(HttpStatus.BAD_REQUEST).json({
            statusCode: 400,
            message: 'Referencia a un registro que no existe',
            field: exception.meta?.field_name,
          });
        case 'P2007':
          return response.status(HttpStatus.BAD_REQUEST).json({
            statusCode: 400,
            message: 'Formato de datos inválido',
          });
        default:
          if (isCheckViolation(exception)) {
            const checkName = findCheckName(exception);
            this.logger.error(
              checkName
                ? `Violación de CHECK "${checkName}": ${exception.message}`
                : `Violación de CHECK: ${exception.message}`,
            );
            return response.status(HttpStatus.BAD_REQUEST).json({
              statusCode: 400,
              message: 'La operación dejaría datos inválidos',
            });
          }
          this.logger.error(exception);
          return response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
            statusCode: 500,
            message: 'Error de base de datos',
          });
      }
    }

    if (exception instanceof Prisma.PrismaClientValidationError) {
      this.logger.error(exception);
      return response.status(HttpStatus.BAD_REQUEST).json({
        statusCode: 400,
        message: 'Datos inválidos',
      });
    }
  }
}
