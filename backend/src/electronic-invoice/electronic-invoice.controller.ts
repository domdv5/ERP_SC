import { Controller, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { ElectronicInvoiceService } from './electronic-invoice.service';

@Controller('documents/:documentId/electronic-invoice')
export class ElectronicInvoiceController {
  constructor(private readonly invoices: ElectronicInvoiceService) {}

  @Post('retry')
  @Permissions('document.create.POSO')
  retry(@Param('documentId', ParseUUIDPipe) documentId: string) {
    return this.invoices.retry(documentId);
  }
}
