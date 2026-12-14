import { Controller, Get, Post, Body, Patch, Param } from '@nestjs/common';
import { WarehousesService } from './warehouses.service';
import { CreateWarehouseDto, UpdateWarehouseDto } from './dto/index';
import { Permissions } from '@/common/decorators/permissions.decorator';

@Controller('warehouses')
export class WarehousesController {
  constructor(private readonly warehousesService: WarehousesService) {}

  @Get()
  @Permissions('warehouse.manage')
  findAll() {
    return this.warehousesService.findActiveWarehouses();
  }

  @Get(':id')
  @Permissions('warehouse.manage')
  findOne(@Param('id') id: string) {
    return this.warehousesService.findWarehouseWithZonesAndBins(id);
  }

  @Post()
  @Permissions('warehouse.manage')
  create(@Body() createWarehouseDto: CreateWarehouseDto) {
    return this.warehousesService.create(createWarehouseDto);
  }

  @Patch(':id')
  @Permissions('warehouse.manage')
  update(
    @Param('id') id: string,
    @Body() updateWarehouseDto: UpdateWarehouseDto,
  ) {
    return this.warehousesService.update(id, updateWarehouseDto);
  }
}
