import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { PaymentsService } from './payments.service';
import { RecordInvoicePaymentDto } from './dto/record-invoice-payment.dto';
import { RecordCustomerPaymentDto } from './dto/record-customer-payment.dto';
import { RecordSupplierPaymentDto } from './dto/record-supplier-payment.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { GetCurrentUser } from '../auth/decorators/get-current-user.decorator';
import { Role } from '@prisma/client';

@Controller('payments')
@UseGuards(JwtAuthGuard, RolesGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get('summary')
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  async getSummary() {
    return this.paymentsService.getPaymentsSummary();
  }

  @Post('customer/:customerId')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  async recordCustomerPayment(
    @Param('customerId') customerId: string,
    @Body() dto: RecordCustomerPaymentDto,
    @GetCurrentUser('userId') userId: string,
  ) {
    return this.paymentsService.recordCustomerPayment(customerId, dto, userId);
  }

  @Post('invoice/:invoiceId')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  async recordInvoicePayment(
    @Param('invoiceId') invoiceId: string,
    @Body() dto: RecordInvoicePaymentDto,
    @GetCurrentUser('userId') userId: string,
  ) {
    return this.paymentsService.recordInvoicePayment(invoiceId, dto, userId);
  }

  @Get('invoice/:invoiceId')
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  async getInvoicePayments(@Param('invoiceId') invoiceId: string) {
    return this.paymentsService.getInvoicePayments(invoiceId);
  }

  @Post('supplier/:supplierId')
  @HttpCode(HttpStatus.OK)
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  async recordSupplierPayment(
    @Param('supplierId') supplierId: string,
    @Body() dto: RecordSupplierPaymentDto,
    @GetCurrentUser('userId') userId: string,
  ) {
    return this.paymentsService.recordSupplierPayment(supplierId, dto, userId);
  }

  @Get('customer/:customerId/statement')
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  async getCustomerStatement(
    @Param('customerId') customerId: string,
    @Query() query: { page?: number; limit?: number },
  ) {
    return this.paymentsService.getCustomerStatement(customerId, query);
  }

  @Get('supplier/:supplierId/statement')
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  async getSupplierStatement(
    @Param('supplierId') supplierId: string,
    @Query() query: { page?: number; limit?: number },
  ) {
    return this.paymentsService.getSupplierStatement(supplierId, query);
  }
}
