import { Controller, Post, Get, Delete, Param, Query, Body, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { GetCurrentUser } from '../auth/decorators/get-current-user.decorator';
import { ReturnsService } from './returns.service';
import { CreateSaleReturnDto } from './dto/create-sale-return.dto';
import { CreatePurchaseReturnDto } from './dto/create-purchase-return.dto';

@Controller('returns')
@UseGuards(JwtAuthGuard)
export class ReturnsController {
  constructor(private readonly returnsService: ReturnsService) {}

  @Post('sale')
  async createSaleReturn(
    @Body() dto: CreateSaleReturnDto,
    @GetCurrentUser('id') userId: string,
  ) {
    return this.returnsService.createSaleReturn(dto, userId);
  }

  @Post('purchase')
  async createPurchaseReturn(
    @Body() dto: CreatePurchaseReturnDto,
    @GetCurrentUser('id') userId: string,
  ) {
    return this.returnsService.createPurchaseReturn(dto, userId);
  }

  @Get('sale')
  async findAllSaleReturns() {
    return this.returnsService.findAllSaleReturns();
  }

  @Delete('sale/:id')
  async deleteSaleReturn(
    @Param('id') id: string,
    @GetCurrentUser('id') userId: string,
  ) {
    return this.returnsService.deleteSaleReturn(id, userId);
  }

  @Get('purchase')
  async findAllPurchaseReturns() {
    return this.returnsService.findAllPurchaseReturns();
  }

  @Get('credit-notes')
  async findAllCreditNotes(
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.returnsService.findAllCreditNotes({ startDate, endDate });
  }

  @Get('credit-notes/:id')
  async findOneCreditNote(@Param('id') id: string) {
    return this.returnsService.findOneCreditNote(id);
  }

  @Get('invoice/:invoiceId/returnable')
  async checkReturnability(@Param('invoiceId') invoiceId: string) {
    return this.returnsService.checkReturnability(invoiceId);
  }
}
