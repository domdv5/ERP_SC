import { Module } from '@nestjs/common';
import { BritekClient } from './britek.client';
import { ElectronicInvoiceController } from './electronic-invoice.controller';
import { ElectronicInvoiceService } from './electronic-invoice.service';
import { ElectronicInvoiceWorker } from './electronic-invoice.worker';

@Module({
  controllers: [ElectronicInvoiceController],
  providers: [BritekClient, ElectronicInvoiceService, ElectronicInvoiceWorker],
})
export class ElectronicInvoiceModule {}
