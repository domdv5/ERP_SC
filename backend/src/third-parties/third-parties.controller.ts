import {
  Controller,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Req,
  Get,
  Query,
} from '@nestjs/common';
import { ThirdPartiesService } from './third-parties.service';
import {
  CreateThirdPartyDto,
  FindAllThirdPartiesDto,
  UpdateCustomerBranchDto,
  UpdateThirdPartyDto,
} from './dto/index';
import { Permissions } from '@/common/decorators/permissions.decorator';
import type { RequestWithUser } from '@/common/types';

@Controller('third-parties')
export class ThirdPartiesController {
  constructor(private readonly thirdPartiesService: ThirdPartiesService) {}

  @Get()
  @Permissions('thirdparty.read')
  findAll(
    @Query() findAllThirdPartiesDto: FindAllThirdPartiesDto,
    @Req() req: RequestWithUser,
  ) {
    return this.thirdPartiesService.findThirdPartiesPage(
      findAllThirdPartiesDto,
      req.user,
    );
  }

  @Get(':id')
  @Permissions('thirdparty.read')
  findOne(@Param('id') id: string) {
    return this.thirdPartiesService.findOne(id);
  }

  @Post()
  @Permissions('thirdparty.create')
  create(
    @Body() createThirdPartyDto: CreateThirdPartyDto,
    @Req() req: RequestWithUser,
  ) {
    return this.thirdPartiesService.create(createThirdPartyDto, req.user);
  }

  @Patch(':id')
  @Permissions('thirdparty.update')
  update(
    @Param('id') id: string,
    @Body() updateThirdPartyDto: UpdateThirdPartyDto,
    @Req() req: RequestWithUser,
  ) {
    return this.thirdPartiesService.update(id, updateThirdPartyDto, req.user);
  }

  @Patch(':id/brands/:brandId')
  @Permissions('thirdparty.update')
  renameBrand(
    @Param('id') id: string,
    @Param('brandId') brandId: string,
    @Body('name') name: string,
    @Req() req: RequestWithUser,
  ) {
    return this.thirdPartiesService.renameBrand(id, brandId, name, req.user);
  }

  @Patch(':id/branches/:branchId')
  @Permissions('thirdparty.update')
  updateBranch(
    @Param('id') id: string,
    @Param('branchId') branchId: string,
    @Body() dto: UpdateCustomerBranchDto,
    @Req() req: RequestWithUser,
  ) {
    return this.thirdPartiesService.updateBranch(id, branchId, dto, req.user);
  }

  @Delete(':id')
  @Permissions('thirdparty.delete')
  remove(@Param('id') id: string, @Req() req: RequestWithUser) {
    return this.thirdPartiesService.deactivateThirdParty(id, req.user.sub);
  }

  @Post(':id/reactivate')
  @Permissions('thirdparty.delete')
  reactivate(@Param('id') id: string) {
    return this.thirdPartiesService.reactivate(id);
  }
}
