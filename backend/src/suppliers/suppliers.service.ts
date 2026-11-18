import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSupplierDto } from './dto/create-supplier.dto';
import { UpdateSupplierDto } from './dto/update-supplier.dto';
import { RecordSupplierPaymentDto } from './dto/record-supplier-payment.dto';
import { PaymentStatus } from '@prisma/client';

@Injectable()
export class SuppliersService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Create ───────────────────────────────────────────────────────────────────

  async create(dto: CreateSupplierDto) {
    const existing = await this.prisma.supplier.findUnique({
      where: { phone: dto.phone },
    });
    if (existing) {
      throw new ConflictException(
        `A supplier with phone ${dto.phone} already exists`,
      );
    }

    const supplier = await this.prisma.supplier.create({
      data: {
        name: dto.name,
        phone: dto.phone,
        gstin: dto.gstin,
        address: dto.address,
      },
    });

    return { supplier };
  }

  // ── List / Search ─────────────────────────────────────────────────────────────

  async findAll(query: { search?: string; page?: number; limit?: number }) {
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

    const [suppliers, total] = await Promise.all([
      this.prisma.supplier.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.supplier.count({ where }),
    ]);

    return {
      suppliers,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async search(q: string) {
    if (!q || q.trim().length < 1) return { suppliers: [] };

    const suppliers = await this.prisma.supplier.findMany({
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
        gstin: true,
        outstandingPayable: true,
      },
    });

    return { suppliers };
  }

  // ── Find One ─────────────────────────────────────────────────────────────────

  async findOne(id: string) {
    const supplier = await this.prisma.supplier.findUnique({ where: { id } });
    if (!supplier) {
      throw new NotFoundException(`Supplier ${id} not found`);
    }
    return { supplier };
  }

  // ── Update ───────────────────────────────────────────────────────────────────

  async update(id: string, dto: UpdateSupplierDto) {
    await this.findOne(id);

    if (dto.phone) {
      const dup = await this.prisma.supplier.findFirst({
        where: { phone: dto.phone, NOT: { id } },
      });
      if (dup) {
        throw new ConflictException(
          `Another supplier with phone ${dto.phone} already exists`,
        );
      }
    }

    const supplier = await this.prisma.supplier.update({
      where: { id },
      data: {
        ...(dto.name !== undefined && { name: dto.name }),
        ...(dto.phone !== undefined && { phone: dto.phone }),
        ...(dto.gstin !== undefined && { gstin: dto.gstin }),
        ...(dto.address !== undefined && { address: dto.address }),
      },
    });

    return { supplier };
  }

  // ── Delete ────────────────────────────────────────────────────────────────────

  async remove(id: string) {
    await this.findOne(id);
    await this.prisma.supplier.delete({ where: { id } });
    return { message: 'Supplier deleted successfully' };
  }

  // ── Payment Recording ─────────────────────────────────────────────────────────

  async recordPayment(
    id: string,
    dto: RecordSupplierPaymentDto,
    recordedBy: string,
  ) {
    await this.findOne(id);

    if (dto.amount <= 0) {
      throw new BadRequestException('Payment amount must be greater than zero');
    }

    const ops: any[] = [
      this.prisma.supplier.update({
        where: { id },
        data: { outstandingPayable: { decrement: dto.amount } },
      }),
      this.prisma.supplierPayment.create({
        data: {
          supplierId: id,
          purchaseId: dto.purchaseId ?? null,
          amount: dto.amount,
          note: dto.note,
          recordedBy,
        },
      }),
    ];

    // If linked to a purchase, update its amountPaid and paymentStatus
    if (dto.purchaseId) {
      const purchase = await this.prisma.purchase.findUnique({
        where: { id: dto.purchaseId },
      });
      if (purchase) {
        const newAmountPaid = purchase.amountPaid + dto.amount;
        const newStatus: PaymentStatus =
          newAmountPaid >= purchase.total
            ? 'PAID'
            : newAmountPaid > 0
              ? 'PARTIAL'
              : 'UNPAID';

        ops.push(
          this.prisma.purchase.update({
            where: { id: dto.purchaseId },
            data: { amountPaid: newAmountPaid, paymentStatus: newStatus },
          }),
        );
      }
    }

    const [updatedSupplier, payment] = await this.prisma.$transaction(ops);

    return {
      supplier: updatedSupplier,
      payment,
      message: `Payment of ₹${dto.amount} recorded. Outstanding: ₹${updatedSupplier.outstandingPayable}`,
    };
  }

  // ── Payment History ───────────────────────────────────────────────────────────

  async getPaymentHistory(
    id: string,
    query: { page?: number; limit?: number },
  ) {
    await this.findOne(id);

    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const [payments, total] = await Promise.all([
      this.prisma.supplierPayment.findMany({
        where: { supplierId: id },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: { purchase: { select: { purchaseNo: true } } },
      }),
      this.prisma.supplierPayment.count({ where: { supplierId: id } }),
    ]);

    return {
      payments,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }
}
