import {
  Controller,
  Get,
  Post,
  Delete,
  Param,
  Body,
  Query,
  UseGuards,
  Req,
  Res,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BillingService } from './billing.service';
import { ConfirmSaleDto } from './dto/confirm-sale.dto';
import { SendWhatsappDto } from '../whatsapp/dto/send-whatsapp.dto';
import { GetCurrentUser } from '../auth/decorators/get-current-user.decorator';
import { Response } from 'express';

@Controller('billing')
@UseGuards(JwtAuthGuard)
export class BillingController {
  constructor(private readonly billingService: BillingService) {}

  /**
   * POST /billing/confirm
   * Atomically confirm a sale, generate invoice, deduct stock.
   */
  @Post('confirm')
  @HttpCode(HttpStatus.CREATED)
  async confirmSale(
    @Body() dto: ConfirmSaleDto,
    @GetCurrentUser('id') userId: string,
  ) {
    return this.billingService.confirmSale(dto, userId);
  }

  /**
   * GET /billing
   * Paginated invoice list with optional filters.
   */
  @Get()
  async findAll(
    @Query('search') search?: string,
    @Query('customerId') customerId?: string,
    @Query('paymentMode') paymentMode?: string,
    @Query('invoiceType') invoiceType?: string,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.billingService.findAll({
      search,
      customerId,
      paymentMode,
      invoiceType,
      dateFrom,
      dateTo,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    });
  }

  /**
   * GET /billing/:id
   * Single invoice with all items.
   */
  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.billingService.findOne(id);
  }

  /**
   * GET /billing/:id/pdf
   * Stream A4 PDF invoice.
   */
  @Get(':id/pdf')
  async streamPdf(
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    await this.billingService.streamPdf(id, res);
  }

  /**
   * GET /billing/:id/thermal
   * Stream 80mm thermal receipt PDF.
   */
  @Get(':id/thermal')
  async streamThermalPdf(
    @Param('id') id: string,
    @Res() res: Response,
  ) {
    await this.billingService.streamThermalPdf(id, res);
  }

  /**
   * POST /billing/:id/whatsapp
   * Queue/resend WhatsApp invoice message.
   */
  @Post(':id/whatsapp')
  async sendWhatsApp(
    @Param('id') id: string,
    @Body() dto?: SendWhatsappDto,
  ) {
    return this.billingService.sendWhatsApp(id, dto?.force);
  }

  /**
   * POST /billing/:id/cancel
   * Cancel invoice, revert stock via SALE_RETURN, and update balance.
   */
  @Post(':id/cancel')
  async cancelInvoice(
    @Param('id') id: string,
    @GetCurrentUser('id') userId: string,
    @Body('reason') reason?: string,
  ) {
    return this.billingService.cancelInvoice(id, userId, reason);
  }

  /**
   * DELETE /billing/:id
   * Permanently delete wrong invoice and return stock to inventory.
   */
  @Delete(':id')
  async deleteInvoice(
    @Param('id') id: string,
    @GetCurrentUser('id') userId: string,
    @Body('reason') reason?: string,
  ) {
    return this.billingService.deleteInvoice(id, userId, reason);
  }
}
