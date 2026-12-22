import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { BritekClient } from './britek.client';
import { ElectronicInvoiceService } from './electronic-invoice.service';

@Injectable()
export class ElectronicInvoiceWorker {
  private readonly logger = new Logger(ElectronicInvoiceWorker.name);
  private isRunning = false;

  constructor(
    private readonly invoices: ElectronicInvoiceService,
    private readonly britek: BritekClient,
  ) {}

  @Cron(CronExpression.EVERY_5_SECONDS)
  async processPending(): Promise<void> {
    if (this.isRunning || !this.britek.isConfigured()) return;
    this.isRunning = true;
    try {
      for (const invoiceId of await this.invoices.findDueIds()) {
        await this.processSafely(invoiceId);
      }
    } finally {
      this.isRunning = false;
    }
  }

  private async processSafely(invoiceId: string) {
    try {
      await this.invoices.process(invoiceId);
    } catch (error) {
      this.logger.error(
        `Factura electrónica ${invoiceId}: ${(error as Error).message}`,
      );
    }
  }
}
