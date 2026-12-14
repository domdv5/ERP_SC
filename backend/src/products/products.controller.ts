import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Req,
  Query,
} from '@nestjs/common';
import { ProductsService } from './products.service';
import {
  CreateProductDto,
  FindAllProductsDto,
  UpdateProductDto,
} from './dto/index';
import { Permissions } from '@/common/decorators/permissions.decorator';
import type { RequestWithUser } from '@/common/types';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get()
  @Permissions('product.read')
  findAll(@Query() findAllProductsDto: FindAllProductsDto) {
    return this.productsService.findProductsPage(findAllProductsDto);
  }

  @Get('brands')
  @Permissions('product.read')
  getBrands() {
    return this.productsService.getBrands();
  }

  @Get('genders')
  @Permissions('product.read')
  getGenders() {
    return this.productsService.getGenders();
  }

  @Get('categories')
  @Permissions('product.read')
  getCategories() {
    return this.productsService.getCategories();
  }

  @Get('by-code/:code')
  @Permissions('product.read')
  findByCode(@Param('code') code: string) {
    return this.productsService.findProductWithStockByCode(code);
  }

  @Get('by-code/:code/locations')
  @Permissions('inventory.manage')
  findLocationsByCode(@Param('code') code: string) {
    return this.productsService.findLocationsByCode(code);
  }

  @Get(':id')
  @Permissions('product.read')
  findOne(@Param('id') id: string) {
    return this.productsService.findOne(id);
  }

  @Post()
  @Permissions('product.create')
  create(@Body() createProductDto: CreateProductDto) {
    return this.productsService.create(createProductDto);
  }

  @Patch(':id')
  @Permissions('product.update')
  update(@Param('id') id: string, @Body() updateProductDto: UpdateProductDto) {
    return this.productsService.update(id, updateProductDto);
  }

  @Delete(':id')
  @Permissions('product.delete')
  remove(@Param('id') id: string, @Req() req: RequestWithUser) {
    return this.productsService.deactivateProduct(id, req.user.sub);
  }

  @Post(':id/reactivate')
  @Permissions('product.delete')
  reactivate(@Param('id') id: string) {
    return this.productsService.reactivate(id);
  }
}
