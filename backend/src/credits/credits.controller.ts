import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { CreditsService } from './credits.service';
import { FindCreditsDto } from './dto/index';

@Controller('credits')
export class CreditsController {
  constructor(private readonly creditsService: CreditsService) {}

  @Get('customers')
  @Permissions('ar.read')
  findCustomers(@Query() findCreditsDto: FindCreditsDto) {
    return this.creditsService.findCustomersWithCredits(findCreditsDto);
  }

  @Get('customers/:id')
  @Permissions('ar.read')
  findCustomerDetail(@Param('id', ParseUUIDPipe) id: string) {
    return this.creditsService.findCustomerCreditsDetail(id);
  }

  @Get('suppliers')
  @Permissions('ap.read')
  findSuppliers(@Query() findCreditsDto: FindCreditsDto) {
    return this.creditsService.findSuppliersWithCredits(findCreditsDto);
  }

  @Get('suppliers/:id')
  @Permissions('ap.read')
  findSupplierDetail(@Param('id', ParseUUIDPipe) id: string) {
    return this.creditsService.findSupplierCreditsDetail(id);
  }
}
