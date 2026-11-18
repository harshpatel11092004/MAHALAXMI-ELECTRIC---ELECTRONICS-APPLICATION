import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  Res,
  Header,
} from '@nestjs/common';
import { CustomersService } from './customers.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { RecordPaymentDto } from './dto/record-payment.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { GetCurrentUser } from '../auth/decorators/get-current-user.decorator';
import { Role } from '@prisma/client';
import { Response } from 'express';

@Controller('customers')
@UseGuards(JwtAuthGuard, RolesGuard)
export class CustomersController {
  constructor(private readonly customersService: CustomersService) {}

  @Get('metrics')
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  async getMetrics() {
    return this.customersService.getMetrics();
  }

  @Get('export-csv')
  @Roles(Role.ADMIN, Role.ACCOUNTANT)
  @Header('Content-Type', 'text/csv')
  @Header('Content-Disposition', 'attachment; filename="customers_list.csv"')
  async exportCsv(@Res() res: Response) {
    const csv = await this.customersService.exportCsv();
    return res.send(csv);
  }

  // ── Quick search (for POS autocomplete) ───────────────────────────────────
  @Get('search')
  @Roles(Role.ADMIN, Role.STAFF)
  async search(@Query('q') q: string) {
    return this.customersService.search(q ?? '');
  }

  // ── CRUD ──────────────────────────────────────────────────────────────────

  @Post()
  @Roles(Role.ADMIN, Role.STAFF)
  @HttpCode(HttpStatus.CREATED)
  async create(@Body() dto: CreateCustomerDto) {
    return this.customersService.create(dto);
  }

  @Get()
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  async findAll(
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.customersService.findAll({
      search,
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    });
  }

  @Get(':id')
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  async findOne(@Param('id') id: string) {
    return this.customersService.findOne(id);
  }

  @Patch(':id')
  @Roles(Role.ADMIN, Role.STAFF)
  async update(@Param('id') id: string, @Body() dto: UpdateCustomerDto) {
    return this.customersService.update(id, dto);
  }

  @Patch(':id/whatsapp-optin')
  @Roles(Role.ADMIN, Role.STAFF)
  async updateWhatsappOptIn(
    @Param('id') id: string,
    @Body('optIn') optIn: boolean,
  ) {
    return this.customersService.updateWhatsappOptIn(id, optIn);
  }

  @Delete(':id')
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  async remove(@Param('id') id: string) {
    return this.customersService.remove(id);
  }

  // ── Payment Ledger & Statements ──────────────────────────────────────────

  @Post(':id/payments')
  @Roles(Role.ADMIN, Role.STAFF)
  @HttpCode(HttpStatus.CREATED)
  async recordPayment(
    @Param('id') id: string,
    @Body() dto: RecordPaymentDto,
    @GetCurrentUser('userId') userId: string,
  ) {
    return this.customersService.recordPayment(id, dto, userId);
  }

  @Get(':id/payments')
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  async getPaymentHistory(
    @Param('id') id: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.customersService.getPaymentHistory(id, {
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    });
  }

  @Get(':id/ledger')
  @Roles(Role.ADMIN, Role.STAFF, Role.ACCOUNTANT)
  async getLedger(
    @Param('id') id: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.customersService.getLedger(id, {
      page: page ? parseInt(page, 10) : 1,
      limit: limit ? parseInt(limit, 10) : 20,
    });
  }
}
