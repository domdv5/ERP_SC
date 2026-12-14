import {
  Controller,
  Post,
  Get,
  Patch,
  Body,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { CreateBinDto, UpdateBinDto } from './dto';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { BinsService } from './bins.service';

@Controller('warehouses/:warehouseId/zones/:zoneId/bins')
@Permissions('warehouse.manage')
export class BinsController {
  constructor(private readonly binService: BinsService) {}

  @Get()
  findAll(@Param('zoneId', ParseUUIDPipe) zoneId: string) {
    return this.binService.findZoneBins(zoneId);
  }

  @Post()
  create(
    @Param('warehouseId', ParseUUIDPipe) warehouseId: string,
    @Param('zoneId', ParseUUIDPipe) zoneId: string,
    @Body() createBinDto: CreateBinDto,
  ) {
    return this.binService.create(createBinDto, zoneId, warehouseId);
  }

  @Patch(':id')
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateBinDto: UpdateBinDto,
  ) {
    return this.binService.update(updateBinDto, id);
  }
}
