import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  ConsultResult,
  readConsultResponse,
  readRegisterResponse,
  RegisterResult,
} from './britek-response';
import { buildConsultXml, buildRegisterXml } from './britek-xml';
import type { InvoiceData } from './invoice-data';

const TIMEOUT_MS = 40_000;

// Solo fallos al resolver o conectar: cualquier otro pudo ocurrir después de enviar
function neverConnected(error: unknown): boolean {
  const cause = (error as { cause?: NetworkCause }).cause;
  if (!cause) return false;
  if (
    ['UND_ERR_CONNECT_TIMEOUT', 'ERR_INVALID_URL'].includes(cause.code ?? '')
  ) {
    return true;
  }
  const failures = cause.errors ?? [cause];
  return failures.every((failure) =>
    ['getaddrinfo', 'connect'].includes(failure.syscall ?? ''),
  );
}

interface NetworkCause {
  code?: string;
  syscall?: string;
  errors?: NetworkCause[];
}

@Injectable()
export class BritekClient {
  private readonly logger = new Logger(BritekClient.name);

  constructor(private readonly config: ConfigService) {}

  isConfigured(): boolean {
    const { url, issuerNit, user, passwordHash } = this.readSettings();
    return Boolean(url && issuerNit && user && passwordHash);
  }

  async register(data: InvoiceData): Promise<RegisterResult> {
    const body = buildRegisterXml(this.readSettings(), data);
    const xml = await this.post('RegistrarDocumento', body);
    return xml === null ? { kind: 'not_sent' } : readRegisterResponse(xml);
  }

  async consult(cufe: string): Promise<ConsultResult> {
    const body = buildConsultXml(cufe);
    return readConsultResponse(
      (await this.post('ConsultaEstadoDocumento', body)) ?? '',
    );
  }

  private readSettings() {
    return {
      url: this.config.get<string>('BRITEK_URL') ?? '',
      issuerNit: this.config.get<string>('BRITEK_NIT_EMISOR') ?? '',
      user: this.config.get<string>('BRITEK_USER') ?? '',
      passwordHash: this.config.get<string>('BRITEK_PASSWORD_HASH') ?? '',
    };
  }

  // null = no llegó a conectar; vacío = pudo llegar y no hubo respuesta legible
  private async post(action: string, body: string): Promise<string | null> {
    try {
      const response = await fetch(this.readSettings().url, {
        method: 'POST',
        // Seguir un 3xx haría parecer "no conectó" a un envío que ya llegó
        redirect: 'manual',
        headers: {
          'Content-Type': 'text/xml; charset=utf-8',
          SOAPAction: `"http://tempuri.org/IWsIntermedio/${action}"`,
        },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) {
        this.logger.warn(`Britek ${action}: HTTP ${response.status}`);
        return '';
      }
      return await response.text();
    } catch (error) {
      this.logger.warn(`Britek ${action}: ${(error as Error).message}`);
      return neverConnected(error) ? null : '';
    }
  }
}
