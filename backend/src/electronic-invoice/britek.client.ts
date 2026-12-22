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
    return readRegisterResponse(await this.post('RegistrarDocumento', body));
  }

  async consult(cufe: string): Promise<ConsultResult> {
    const body = buildConsultXml(cufe);
    return readConsultResponse(
      await this.post('ConsultaEstadoDocumento', body),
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

  // Un fallo de red devuelve vacío: se trata igual que una respuesta ilegible
  private async post(action: string, body: string): Promise<string> {
    try {
      const response = await fetch(this.readSettings().url, {
        method: 'POST',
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
      return '';
    }
  }
}
