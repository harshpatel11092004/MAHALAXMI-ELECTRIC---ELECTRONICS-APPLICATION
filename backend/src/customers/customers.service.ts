import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCustomerDto } from './dto/create-customer.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';
import { RecordPaymentDto } from './dto/record-payment.dto';

@Injectable()
export class CustomersService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Metrics Summary ──────────────────────────────────────────────────────────

  async getMetrics() {
    const customers = await this.prisma.customer.findMany({
      select: {
        outstandingBalance: true,
        creditLimit: true,
      },
    });

    const totalCustomers = customers.length;
    const totalOutstanding = customers.reduce(
      (sum, c) => sum + (c.outstandingBalance || 0),
      0,
    );
    const overLimitCount = customers.filter(
      (c) =>
        c.creditLimit !== null &&
        c.creditLimit !== undefined &&
        c.outstandingBalance > c.creditLimit,
    ).length;

    return {
      totalCustomers,
      totalOutstanding,
      overLimitCount,
    };
  }

  // ── Export CSV ───────────────────────────────────────────────────────────────

  async exportCsv(): Promise<string> {
    const customers = await this.prisma.customer.findMany({
      orderBy: { name: 'asc' },
    });

    const headers = [
      'ID',
      'Name',
      'Phone',
      'GSTIN',
      'Address',
      'Outstanding Balance (INR)',
      'Credit Limit (INR)',
      'WhatsApp Opt-in',
      'Created At',
    ];

    const rows = customers.map((c) => [
      c.id,
      `"${c.name.replace(/"/g, '""')}"`,
      c.phone,
      c.gstin || '',
      `"${(c.address || '').replace(/"/g, '""')}"`,
      c.outstandingBalance || 0,
      c.creditLimit ?? '',
      c.whatsappOptIn ? 'YES' : 'NO',
      new Date(c.createdAt).toISOString(),
    ]);

    return [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
  }

  // ── Create ──────────────────────────────────────────────────────────────────

  async create(dto: CreateCustomerDto) {
    const existing = await this.prisma.customer.findUnique({
      where: { phone: dto.phone },
    });
    if (existing) {
      throw new ConflictException(
        `A customer with phone number ${dto.phone} already exists`,
      );
    }

    const customer = await this.prisma.customer.create({
      data: {
        name: dto.name,
        phone: dto.phone,
        gstin: dto.gstin,
        address: dto.address,
        creditLimit: dto.creditLimit,
        whatsappOptIn: dto.whatsappOptIn ?? false,
      },
    });

    return { customer };
  }

  // ── List / Search ────────────────────────────────────────────────────────────

  async findAll(query: {
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where = query.search
      ? {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' as const } },
            { phone: { contains: query.search } },
          ],
        }
      : {};

    const [customers, total] = await Promise.all([
      this.prisma.customer.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          name: true,
          phone: true,
          gstin: true,
          address: true,
          outstandingBalance: true,
          creditLimit: true,
          whatsappOptIn: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      this.prisma.customer.count({ where }),
    ]);

    return {
      customers,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  // Quick-lookup for POS billing autocomplete
  async search(q: string) {
    if (!q || q.trim().length < 1) return { customers: [] };

    const customers = await this.prisma.customer.findMany({
      where: {
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          { phone: { contains: q } },
        ],
      },
      take: 10,
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        phone: true,
        outstandingBalance: true,
        creditLimit: true,
        whatsappOptIn: true,
      },
    });

    return { customers };
  }

  // ── Find One ─────────────────────────────────────────────────────────────────

  async findOne(id: string) {
    const customer = await this.prisma.customer.findUnique({
      where: { id },
    });
    if (!customer) {
      throw new NotFoundException(`Customer with id ${id} not found`);
    }
    return { customer };
  }

  // ── Update ──────────────────────────────────────────────────────────────────

  async update(id: string, dto: UpdateCustomerDto) {
    // Ensure customer exists
    await this.findOne(id);

    // If phone is being changed, check uniqueness
    if (dto.phone) {
      const duplicate = await this.prisma.customer.findFirst({
        where: { phone: dto.phone, NOT: { id } },
      });
      if (duplicate) {
        throw new ConflictException(
          `Another customer with phone ${dto.phone} already exists`,
        );
      }
    }

    const customer = await this.prisma.customer.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.gstin !== undefined && { gstin: dto.gstin }),
        ...(dto.address !== undefined && { address: dto.address }),
        ...(dto.creditLimit !== undefined && { creditLimit: dto.creditLimit }),
        ...(dto.whatsappOptIn !== undefined && {
          whatsappOptIn: dto.whatsappOptIn,
        }),
      },
    });

    return { customer };
  }

  // ── WhatsApp Opt-In ──────────────────────────────────────────────────────────

  async updateWhatsappOptIn(id: string, optIn: boolean) {
    await this.findOne(id);
    const customer = await this.prisma.customer.update({
      where: { id },
      data: { whatsappOptIn: Boolean(optIn) },
    });
    return {
      customer,
      message: `WhatsApp opt-in updated to ${customer.whatsappOptIn ? 'Opted In' : 'Opted Out'}`,
    };
  }

  // ── Delete ───────────────────────────────────────────────────────────────────

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.customer.delete({ where: { id } });
    return { message: 'Customer deleted successfully' };
  }

  // ── Payment Recording ────────────────────────────────────────────────────────

  async recordPayment(id: string, dto: RecordPaymentDto, recordedBy: string) {
    const { customer } = await this.findOne(id);

    if (dto.amount <= 0) {
      throw new BadRequestException('Payment amount must be greater than zero');
    }

    // Run balance update + payment ledger insert in a transaction
    const [updatedCustomer, payment] = await this.prisma.$transaction([
      this.prisma.customer.update({
        where: { id },
        data: {
          outstandingBalance: {
            decrement: dto.amount,
          },
        },
      }),
      this.prisma.customerPayment.create({
        data: {
          customerId: id,
          amount: dto.amount,
          note: dto.note,
          recordedBy,
        },
      }),
    ]);

    return {
      customer: updatedCustomer,
      payment,
      message: `Payment of ₹${dto.amount} recorded. New balance: ₹${updatedCustomer.outstandingBalance}`,
    };
  }

  // ── Payment History & Financial Ledger ───────────────────────────────────────

  async getPaymentHistory(
    id: string,
    query: { page?: number; limit?: number },
  ) {
    await this.findOne(id);

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const [payments, total] = await Promise.all([
      this.prisma.customerPayment.findMany({
        where: { customerId: id },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.customerPayment.count({ where: { customerId: id } }),
    ]);

    return {
      payments,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  // Unified financial ledger statement
  async getLedger(id: string, query: { page?: number; limit?: number }) {
    const { customer } = await this.findOne(id);

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const payments = await this.prisma.customerPayment.findMany({
      where: { customerId: id },
      orderBy: { createdAt: 'asc' },
    });

    // Map payments to ledger transactions
    const ledgerEntries = payments.map((p) => ({
      id: p.id,
      date: p.createdAt,
      type: 'PAYMENT_RECEIVED' as const,
      description: p.note ? `Payment: ${p.note}` : 'Payment Received',
      credit: p.amount,
      debit: 0,
    }));

    // Sort ascending by date for running balance calculation
    ledgerEntries.sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
    );

    let currentBalance = 0;
    const computedLedger = ledgerEntries.map((entry) => {
      currentBalance = currentBalance + entry.debit - entry.credit;
      return {
        ...entry,
        runningBalance: currentBalance,
      };
    });

    // Sort descending for display
    computedLedger.reverse();

    const total = computedLedger.length;
    const skip = (page - 1) * limit;
    const paginatedEntries = computedLedger.slice(skip, skip + limit);

    return {
      customer,
      ledger: paginatedEntries,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }
}
