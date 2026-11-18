import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePurchaseDto } from './dto/create-purchase.dto';
import { PaymentStatus, MovementType } from '@prisma/client';

@Injectable()
export class PurchasesService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Generate sequential purchase number ───────────────────────────────────────

  private async generatePurchaseNo(): Promise<string> {
    const count = await this.prisma.purchase.count();
    const seq = String(count + 1).padStart(5, '0');
    return `PUR-${seq}`;
  }

  // ── Create Purchase ───────────────────────────────────────────────────────────

  async create(dto: CreatePurchaseDto, createdBy: string) {
    // Validate supplier
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: dto.supplierId },
    });
    if (!supplier) {
      throw new NotFoundException(`Supplier ${dto.supplierId} not found`);
    }

    // Validate all products exist and compute totals
    const itemDetails: {
      productId: string;
      qty: number;
      rate: number;
      amount: number;
    }[] = [];

    for (const item of dto.items) {
      const product = await this.prisma.product.findUnique({
        where: { id: item.productId },
      });
      if (!product) {
        throw new NotFoundException(`Product ${item.productId} not found`);
      }
      itemDetails.push({
        productId: item.productId,
        qty: item.qty,
        rate: item.rate,
        amount: item.qty * item.rate,
      });
    }

    const total = itemDetails.reduce((sum, i) => sum + i.amount, 0);
    const purchaseNo = await this.generatePurchaseNo();
    const purchaseDate = dto.date ? new Date(dto.date) : new Date();

    // Atomic transaction:
    // 1. Create Purchase & PurchaseItems
    // 2. Update Product currentStock & purchasePrice
    // 3. Create StockMovement (PURCHASE_IN) per item
    // 4. Increment Supplier outstandingPayable
    const result = await this.prisma.$transaction(async (tx) => {
      const paid = Math.min(dto.amountPaid || 0, total);
      const paymentStatus: PaymentStatus =
        paid >= total - 0.01
          ? PaymentStatus.PAID
          : paid > 0
          ? PaymentStatus.PARTIAL
          : PaymentStatus.UNPAID;
      const netPayableIncrement = total - paid;

      // Create purchase record
      const purchase = await tx.purchase.create({
        data: {
          supplierId: dto.supplierId,
          purchaseNo,
          invoiceRef: dto.invoiceRef,
          date: purchaseDate,
          total,
          amountPaid: paid,
          paymentStatus,
          notes: dto.notes,
          createdBy,
          items: {
            create: itemDetails.map((i) => ({
              productId: i.productId,
              qty: i.qty,
              rate: i.rate,
              amount: i.amount,
            })),
          },
        },
        include: {
          items: {
            include: {
              product: {
                select: {
                  id: true,
                  name: true,
                  purchaseUnit: true,
                  sellingUnit: true,
                  sellingPrice: true,
                },
              },
            },
          },
          supplier: { select: { id: true, name: true } },
        },
      });

      // Update product currentStock + purchasePrice + record StockMovement
      for (const item of itemDetails) {
        await tx.product.update({
          where: { id: item.productId },
          data: {
            currentStock: { increment: item.qty },
            purchasePrice: item.rate, // latest purchase price rate
          },
        });

        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            type: MovementType.PURCHASE_IN,
            qty: item.qty,
            referenceId: purchase.id,
            movementDate: purchaseDate,
            note: `Purchase Order: ${purchaseNo}${dto.invoiceRef ? ' (Inv: ' + dto.invoiceRef + ')' : ''}`,
            createdBy,
          },
        });
      }

      // Record SupplierPayment if paid > 0
      if (paid > 0) {
        await tx.supplierPayment.create({
          data: {
            supplierId: dto.supplierId,
            purchaseId: purchase.id,
            amount: paid,
            mode: dto.paymentMode || 'CASH',
            note: `Purchase Order #${purchaseNo} payout (${dto.paymentMode || 'CASH'})`,
            recordedBy: createdBy,
            createdAt: purchaseDate,
          },
        });
      }

      // Increment net supplier outstanding payable
      if (netPayableIncrement !== 0) {
        await tx.supplier.update({
          where: { id: dto.supplierId },
          data: { outstandingPayable: { increment: netPayableIncrement } },
        });
      }

      return purchase;
    });

    return { purchase: result };
  }

  // ── List ──────────────────────────────────────────────────────────────────────

  async findAll(query: {
    supplierId?: string;
    status?: string;
    search?: string;
    page?: number;
    limit?: number;
  }) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.supplierId) where.supplierId = query.supplierId;
    if (query.status) where.paymentStatus = query.status as PaymentStatus;
    if (query.search) {
      where.OR = [
        { purchaseNo: { contains: query.search, mode: 'insensitive' } },
        { invoiceRef: { contains: query.search, mode: 'insensitive' } },
      ];
    }

    const [purchases, total] = await Promise.all([
      this.prisma.purchase.findMany({
        where,
        orderBy: { date: 'desc' },
        skip,
        take: limit,
        include: {
          supplier: { select: { id: true, name: true } },
          _count: { select: { items: true } },
        },
      }),
      this.prisma.purchase.count({ where }),
    ]);

    return {
      purchases,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  // ── Find One ──────────────────────────────────────────────────────────────────

  async findOne(id: string) {
    const purchase = await this.prisma.purchase.findUnique({
      where: { id },
      include: {
        supplier: true,
        items: {
          include: {
            product: {
              select: {
                id: true,
                name: true,
                purchaseUnit: true,
                sellingUnit: true,
                sellingPrice: true,
                barcodes: true,
              },
            },
          },
        },
        payments: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!purchase) {
      throw new NotFoundException(`Purchase ${id} not found`);
    }

    return { purchase };
  }
}
