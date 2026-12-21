import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { DocumentsService } from './documents.service';
import { DocumentsQueryService } from './documents-query.service';
import { DocumentConversionService } from './document-conversion.service';
import { DocumentVoidService } from './document-void.service';
import { DocumentPrintService } from './print/index';
import {
  ConfirmDocumentDto,
  ConvertDocumentDto,
  CreateDocumentDto,
  FindAllDocumentsDto,
  FindPendingOfficialPurchasesDto,
  ReleaseItemsDto,
  UpdateDocumentDto,
  VoidDocumentDto,
} from './dto/index';
import { Permissions } from '@/common/decorators/permissions.decorator';
import { PermissionCheckedInService } from '@/common/decorators/route-access.decorator';
import type { RequestWithUser } from '@/common/types';

// Las rutas @PermissionCheckedInService validan document.{acción}.{TIPO} en el service
@Controller('documents')
export class DocumentsController {
  constructor(
    private readonly documentsService: DocumentsService,
    private readonly documentsQuery: DocumentsQueryService,
    private readonly documentConversion: DocumentConversionService,
    private readonly documentVoid: DocumentVoidService,
    private readonly documentPrintService: DocumentPrintService,
  ) {}

  @Get()
  @Permissions('document.read')
  findAll(
    @Query() findAllDocumentsDto: FindAllDocumentsDto,
    @Req() req: RequestWithUser,
  ) {
    return this.documentsQuery.findDocuments(findAllDocumentsDto, req.user);
  }

  // Antes de @Get(':id') para que "official-purchases" no se interprete como un id.
  @Get('official-purchases/pending')
  @Permissions('document.create.CMO')
  findPendingOfficialPurchases(@Query() dto: FindPendingOfficialPurchasesDto) {
    return this.documentsQuery.findPendingOfficialPurchases(dto);
  }

  // Antes de @Get(':id') para que "customers" no se interprete como un id.
  @Get('customers/:customerId/credit')
  @Permissions('document.create.COT')
  getCreditLimit(@Param('customerId') customerId: string) {
    return this.documentsQuery.getCreditLimitSummary(customerId);
  }

  // No confundir con customers/:customerId/credit (cupo de crédito).
  @Get('customers/:customerId/available-credits')
  @Permissions('document.create.POS')
  findAvailableCustomerCredits(@Param('customerId') customerId: string) {
    return this.documentsQuery.findAvailableCustomerCredits(customerId);
  }

  @Get(':id')
  @Permissions('document.read')
  findOne(@Param('id') id: string, @Req() req: RequestWithUser) {
    return this.documentsQuery.findDocumentDetailForUser(id, req.user);
  }

  @Get(':id/missing-stock')
  @Permissions('document.read')
  findMissingStock(@Param('id') id: string, @Req() req: RequestWithUser) {
    return this.documentsService.findMissingStock(id, req.user);
  }

  @Post()
  @PermissionCheckedInService()
  create(
    @Body() createDocumentDto: CreateDocumentDto,
    @Req() req: RequestWithUser,
  ) {
    return this.documentsService.createDraft(createDocumentDto, req.user);
  }

  @Patch(':id')
  @PermissionCheckedInService()
  update(
    @Param('id') id: string,
    @Body() updateDocumentDto: UpdateDocumentDto,
    @Req() req: RequestWithUser,
  ) {
    return this.documentsService.updateDraft(id, updateDocumentDto, req.user);
  }

  @Post(':id/confirm')
  @PermissionCheckedInService()
  confirm(
    @Param('id') id: string,
    @Body() confirmDocumentDto: ConfirmDocumentDto,
    @Req() req: RequestWithUser,
  ) {
    return this.documentsService.confirmDraft(id, confirmDocumentDto, req.user);
  }

  @Post(':id/void')
  @PermissionCheckedInService()
  void(
    @Param('id') id: string,
    @Body() dto: VoidDocumentDto,
    @Req() req: RequestWithUser,
  ) {
    return this.documentVoid.voidConfirmedDocument(id, req.user, dto);
  }

  @Post(':id/duplicate')
  @PermissionCheckedInService()
  duplicate(@Param('id') id: string, @Req() req: RequestWithUser) {
    return this.documentConversion.duplicatePurchase(id, req.user);
  }

  @Post(':id/convert')
  @PermissionCheckedInService()
  convert(
    @Param('id') id: string,
    @Body() convertDocumentDto: ConvertDocumentDto,
    @Req() req: RequestWithUser,
  ) {
    return this.documentConversion.convertReservationToSale(
      id,
      convertDocumentDto,
      req.user,
    );
  }

  // passthrough: false evita que ResponseFormatInterceptor envuelva el PDF binario en {success, data}.
  @Get(':id/print')
  @Permissions('document.read')
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  async print(
    @Param('id') id: string,
    @Req() req: RequestWithUser,
    @Res({ passthrough: false }) res: Response,
  ) {
    const { buffer, filename } = await this.documentPrintService.print(
      id,
      req.user,
    );
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.setHeader('Content-Length', buffer.length.toString());
    res.send(buffer);
  }

  @Post(':id/release-items')
  @PermissionCheckedInService()
  releaseItems(
    @Param('id') id: string,
    @Body() releaseItemsDto: ReleaseItemsDto,
    @Req() req: RequestWithUser,
  ) {
    return this.documentsService.releaseReservedItems(
      id,
      releaseItemsDto,
      req.user,
    );
  }

  @Delete(':id')
  @PermissionCheckedInService()
  remove(@Param('id') id: string, @Req() req: RequestWithUser) {
    return this.documentsService.deleteDraft(id, req.user);
  }
}
