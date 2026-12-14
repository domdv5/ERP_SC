import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { CreateZoneDto, UpdateZoneDto } from './dto';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { ZonesService } from './zones.service';

@Controller('warehouses/:warehouseId/zones')
@Permissions('warehouse.manage')
export class ZonesController {
  constructor(private readonly zonesService: ZonesService) {}

  @Get()
  findAll(@Param('warehouseId') id: string) {
    return this.zonesService.findWarehouseZones(id);
  }

  @Post()
  create(
    @Body() createZoneDto: CreateZoneDto,
    @Param('warehouseId') id: string,
  ) {
    return this.zonesService.createZoneInActiveWarehouses(createZoneDto, id);
  }

  @Patch(':zoneId')
  update(
    @Param('zoneId', ParseUUIDPipe) zoneId: string,
    @Body() updateZoneDto: UpdateZoneDto,
  ) {
    return this.zonesService.update(updateZoneDto, zoneId);
  }
}
