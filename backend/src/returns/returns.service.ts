import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateSaleReturnDto } from './dto/create-sale-return.dto';
import { CreatePurchaseReturnDto } from './dto/create-purchase-return.dto';
import { MovementType, InvoiceStatus, PaymentStatus } from '@prisma/client';

@Injectable()
export class ReturnsService {
  constructor(private readonly prisma: PrismaService) {}

  private async generateCreditNoteNo(): Promise<string> {
    const now = new Date();
    const month = now.getMonth();
    const year = now.getFullYear();

    const fyStart = month >= 3 ? year : year - 1;
    const fyEnd = fyStart + 1;
    const fyLabel = `${fyStart}-${String(fyEnd).slice(2)}`;

    const fyStartDate = new Date(`${fyStart}-04-01T00:00:00.000Z`);
    const fyEndDate = new Date(`${fyEnd}-04-01T00:00:00.000Z`);

    const count = await this.prisma.creditNote.count({
      where: {
        date: { gte: fyStartDate, lt: fyEndDate },
      },
    });

    const seq = String(count + 1).padStart(5, '0');
    return `CN/${fyLabel}/${seq}`;
  }

  async checkReturnability(invoiceId: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        items: true,
        customer: true,
      },
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID ${invoiceId} not found`);
    }

    const items = invoice.items.map((item) => {
      const returnedQty = item.returnedQty || 0;
      const returnableQty = Math.max(0, item.qty - returnedQty);
      return {
        invoiceItemId: item.id,
        productId: item.productId,
        productName: item.productName,
        originalQty: item.qty,
        returnedQty,
        returnableQty,
        rate: item.rate,
        gstRate: item.gstRate,
        discount: item.discount,
        warrantyStatus: item.warrantyStatus || (returnableQty > 0 ? 'ACTIVE' : 'CANCELLED_RETURNED'),
      };
    });

    return {
      invoiceId: invoice.id,
      invoiceNo: invoice.invoiceNo,
      invoiceStatus: invoice.invoiceStatus,
      customer: invoice.customer ? { id: invoice.customer.id, name: invoice.customer.name, phone: invoice.customer.phone } : null,
      items,
    };
  }

  async createSaleReturn(dto: CreateSaleReturnDto, userId: string) {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('At least one item must be returned');
    }

    const invoice = await this.prisma.invoice.findUnique({
      where: { id: dto.invoiceId },
      include: { items: true, customer: true },
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice with ID ${dto.invoiceId} not found`);
    }

    const invoiceItemMap = new Map(invoice.items.map((i) => [i.id, i]));
    const returnLines: Array<{
      invItem: typeof invoice.items[0];
      returnQty: number;
      reason?: string;
      lineSubtotal: number;
      lineGst: number;
      lineTotal: number;
      lineDiscountProp: number;
    }> = [];

    for (const itemDto of dto.items) {
      const invItem = invoiceItemMap.get(itemDto.invoiceItemId);
      if (!invItem) {
        throw new BadRequestException(`Item ${itemDto.invoiceItemId} does not belong to Invoice ${invoice.invoiceNo}`);
      }

      const currentReturned = invItem.returnedQty || 0;
      const returnable = invItem.qty - currentReturned;

      if (itemDto.qty > returnable) {
        throw new BadRequestException(
          `Return qty (${itemDto.qty}) exceeds remaining returnable qty (${returnable}) for product "${invItem.productName}" (Already returned: ${currentReturned}/${invItem.qty})`,
        );
      }

      const rate = invItem.rate;
      const lineGross = rate * itemDto.qty;
      const discountProp = invItem.qty > 0 ? (invItem.discount / invItem.qty) * itemDto.qty : 0;
      const lineSubtotal = lineGross - discountProp;
      const lineGst = lineSubtotal * (invItem.gstRate / 100);
      const lineTotal = lineSubtotal + lineGst;

      returnLines.push({
        invItem,
        returnQty: itemDto.qty,
        reason: itemDto.reason,
        lineSubtotal,
        lineGst,
        lineTotal,
        lineDiscountProp: discountProp,
      });
    }

    const subtotal = returnLines.reduce((sum, l) => sum + l.lineSubtotal, 0);
    const gstAmount = returnLines.reduce((sum, l) => sum + l.lineGst, 0);
    const totalCredit = returnLines.reduce((sum, l) => sum + l.lineTotal, 0);
    const refundMode = dto.refundMode || 'CASH';

    const creditNoteNo = await this.generateCreditNoteNo();

    return await this.prisma.$transaction(async (tx) => {
      // 1. Create Credit Note
      const creditNote = await tx.creditNote.create({
        data: {
          creditNoteNo,
          invoiceId: invoice.id,
          customerId: invoice.customerId || null,
          subtotal,
          gstAmount,
          total: totalCredit,
          refundMode,
          note: returnLines.map((l) => `${l.invItem.productName}: ${l.returnQty} qty (${l.reason || 'No reason'})`).join('; '),
          createdBy: userId,
          items: {
            create: returnLines.map((l) => ({
              invoiceItemId: l.invItem.id,
              productId: l.invItem.productId,
              productName: l.invItem.productName,
              qty: l.returnQty,
              rate: l.invItem.rate,
              gstRate: l.invItem.gstRate,
              discount: l.lineDiscountProp,
              amount: l.lineTotal,
            })),
          },
        },
        include: { items: true, customer: true, invoice: true },
      });

      // 2. Update InvoiceItems & Stock
      for (const line of returnLines) {
        const newReturnedQty = (line.invItem.returnedQty || 0) + line.returnQty;
        const isFullyReturned = newReturnedQty >= line.invItem.qty - 0.001;

        await tx.invoiceItem.update({
          where: { id: line.invItem.id },
          data: {
            returnedQty: newReturnedQty,
            warrantyStatus: isFullyReturned ? 'CANCELLED_RETURNED' : 'PARTIALLY_CANCELLED',
          },
        });

        // Restock product
        await tx.product.update({
          where: { id: line.invItem.productId },
          data: { currentStock: { increment: line.returnQty } },
        });

        // Stock movement
        await tx.stockMovement.create({
          data: {
            productId: line.invItem.productId,
            type: MovementType.SALE_RETURN,
            qty: line.returnQty,
            referenceId: creditNote.id,
            note: `Credit Note ${creditNoteNo} - Invoice ${invoice.invoiceNo}. Reason: ${line.reason || 'Return'}`,
            createdBy: userId,
          },
        });
      }

      // 3. Check and update Invoice Status
      const updatedInvoiceItems = await tx.invoiceItem.findMany({
        where: { invoiceId: invoice.id },
      });

      const allFullyReturned = updatedInvoiceItems.every((item) => item.returnedQty >= item.qty - 0.001);
      const anyReturned = updatedInvoiceItems.some((item) => item.returnedQty > 0);

      let newInvoiceStatus: InvoiceStatus = InvoiceStatus.ACTIVE;
      if (allFullyReturned) {
        newInvoiceStatus = InvoiceStatus.FULLY_RETURNED;
      } else if (anyReturned) {
        newInvoiceStatus = InvoiceStatus.PARTIALLY_RETURNED;
      }

      await tx.invoice.update({
        where: { id: invoice.id },
        data: { invoiceStatus: newInvoiceStatus },
      });

      // 4. Update Customer Ledger & Payment Collections
      if (refundMode === 'CREDIT' && invoice.customerId) {
        await tx.customer.update({
          where: { id: invoice.customerId },
          data: { outstandingBalance: { decrement: totalCredit } },
        });
      } else {
        // Refund paid out to customer (CASH, UPI, BANK, etc.)
        // Record negative payment to deduct from today's collection & total payments
        await tx.customerPayment.create({
          data: {
            customerId: invoice.customerId || null,
            invoiceId: invoice.id,
            amount: -totalCredit,
            paymentMode: refundMode,
            note: `Refund for Credit Note ${creditNoteNo} (${refundMode})`,
            recordedBy: userId,
          },
        });

        const newPaid = Math.max(0, invoice.amountPaid - totalCredit);
        await tx.invoice.update({
          where: { id: invoice.id },
          data: {
            amountPaid: newPaid,
            paymentStatus:
              newPaid <= 0
                ? PaymentStatus.UNPAID
                : newPaid >= invoice.total - 0.01
                ? PaymentStatus.PAID
                : PaymentStatus.PARTIAL,
          },
        });
      }

      return {
        message: 'Sale return processed and Credit Note generated successfully',
        creditNote,
        invoiceStatus: newInvoiceStatus,
      };
    });
  }

  async createPurchaseReturn(dto: CreatePurchaseReturnDto, userId: string) {
    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('At least one item must be returned');
    }

    const purchase = await this.prisma.purchase.findUnique({
      where: { id: dto.purchaseId },
      include: { items: true, supplier: true },
    });

    if (!purchase) {
      throw new NotFoundException(`Purchase record with ID ${dto.purchaseId} not found`);
    }

    const purchaseItemMap = new Map(purchase.items.map((i) => [i.id, i]));
    const returnDetails: Array<{
      purchaseItem: typeof purchase.items[0];
      qty: number;
      reason?: string;
    }> = [];

    for (const itemDto of dto.items) {
      const purItem = purchaseItemMap.get(itemDto.purchaseItemId);
      if (!purItem) {
        throw new BadRequestException(
          `Item ${itemDto.purchaseItemId} does not belong to Purchase ${purchase.purchaseNo}`,
        );
      }
      if (itemDto.qty > purItem.qty) {
        throw new BadRequestException(
          `Return qty (${itemDto.qty}) exceeds purchased qty (${purItem.qty})`,
        );
      }

      const product = await this.prisma.product.findUnique({ where: { id: purItem.productId } });
      if (product && product.currentStock < itemDto.qty) {
        throw new BadRequestException(
          `Insufficient stock to return ${product.name}. Available: ${product.currentStock}`,
        );
      }

      returnDetails.push({
        purchaseItem: purItem,
        qty: itemDto.qty,
        reason: itemDto.reason,
      });
    }

    const totalReturnCredit = returnDetails.reduce(
      (sum, detail) => sum + detail.qty * detail.purchaseItem.rate,
      0,
    );

    return await this.prisma.$transaction(async (tx) => {
      const createdMovements = [];

      for (const detail of returnDetails) {
        await tx.product.update({
          where: { id: detail.purchaseItem.productId },
          data: { currentStock: { decrement: detail.qty } },
        });

        const movement = await tx.stockMovement.create({
          data: {
            productId: detail.purchaseItem.productId,
            type: MovementType.PURCHASE_RETURN,
            qty: detail.qty,
            referenceId: purchase.id,
            note: `Supplier Return - Purchase ${purchase.purchaseNo}. Reason: ${detail.reason || 'Not specified'}`,
            createdBy: userId,
          },
        });
        createdMovements.push(movement);
      }

      if (purchase.supplierId) {
        await tx.supplier.update({
          where: { id: purchase.supplierId },
          data: { outstandingPayable: { decrement: totalReturnCredit } },
        });
      }

      return {
        message: 'Purchase return processed successfully',
        purchaseNo: purchase.purchaseNo,
        returnCredit: totalReturnCredit,
        itemsCount: returnDetails.length,
        movements: createdMovements,
      };
    });
  }

  async findAllCreditNotes(query: { startDate?: string; endDate?: string }) {
    const where: any = {};
    if (query.startDate || query.endDate) {
      where.date = {};
      if (query.startDate) where.date.gte = new Date(query.startDate);
      if (query.endDate) where.date.lte = new Date(new Date(query.endDate).setHours(23, 59, 59, 999));
    }

    return this.prisma.creditNote.findMany({
      where,
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        invoice: { select: { id: true, invoiceNo: true } },
        items: true,
      },
      orderBy: { date: 'desc' },
    });
  }

  async findOneCreditNote(id: string) {
    const cn = await this.prisma.creditNote.findUnique({
      where: { id },
      include: {
        customer: true,
        invoice: { include: { items: true } },
        items: true,
      },
    });

    if (!cn) {
      throw new NotFoundException(`Credit Note with ID ${id} not found`);
    }

    return cn;
  }

  async findAllSaleReturns() {
    return this.prisma.stockMovement.findMany({
      where: {
        type: MovementType.SALE_RETURN,
        NOT: {
          note: { startsWith: 'Deleted Wrong Invoice' },
        },
      },
      include: {
        product: { select: { id: true, name: true, sellingUnit: true, brand: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findAllPurchaseReturns() {
    return this.prisma.stockMovement.findMany({
      where: { type: MovementType.PURCHASE_RETURN },
      include: {
        product: { select: { id: true, name: true, purchaseUnit: true, brand: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async deleteSaleReturn(id: string, userId: string) {
    const movement = await this.prisma.stockMovement.findUnique({
      where: { id },
      include: { product: true },
    });

    if (!movement) {
      throw new NotFoundException(`Stock return entry with ID ${id} not found`);
    }

    if (movement.type !== MovementType.SALE_RETURN) {
      throw new BadRequestException(`Movement ${id} is not a SALE_RETURN`);
    }

    return await this.prisma.$transaction(async (tx) => {
      // 1. Revert restocked quantity from product inventory
      await tx.product.update({
        where: { id: movement.productId },
        data: {
          currentStock: { decrement: movement.qty },
        },
      });

      // 2. If this movement came from a Credit Note
      if (movement.referenceId) {
        const cn = await tx.creditNote.findUnique({
          where: { id: movement.referenceId },
          include: { items: true, invoice: true },
        });

        if (cn) {
          const cnItem = cn.items.find((item) => item.productId === movement.productId);
          if (cnItem) {
            const invItem = await tx.invoiceItem.findUnique({
              where: { id: cnItem.invoiceItemId },
            });
            if (invItem) {
              const newReturnedQty = Math.max(0, (invItem.returnedQty || 0) - movement.qty);
              await tx.invoiceItem.update({
                where: { id: invItem.id },
                data: {
                  returnedQty: newReturnedQty,
                  warrantyStatus: newReturnedQty > 0 ? 'PARTIALLY_CANCELLED' : 'ACTIVE',
                },
              });
            }
          }

          const remainingMovements = await tx.stockMovement.count({
            where: { referenceId: cn.id, id: { not: movement.id } },
          });

          if (remainingMovements === 0) {
            if (cn.refundMode === 'CREDIT' && cn.customerId) {
              await tx.customer.update({
                where: { id: cn.customerId },
                data: { outstandingBalance: { increment: cn.total } },
              });
            }

            await tx.customerPayment.deleteMany({
              where: { note: { contains: cn.creditNoteNo } },
            });

            if (cn.invoice && cn.refundMode !== 'CREDIT') {
              const restoredPaid = Math.min(cn.invoice.total, cn.invoice.amountPaid + cn.total);
              await tx.invoice.update({
                where: { id: cn.invoice.id },
                data: {
                  amountPaid: restoredPaid,
                  paymentStatus:
                    restoredPaid >= cn.invoice.total - 0.01
                      ? PaymentStatus.PAID
                      : restoredPaid > 0
                      ? PaymentStatus.PARTIAL
                      : PaymentStatus.UNPAID,
                  invoiceStatus: InvoiceStatus.ACTIVE,
                },
              });
            }

            await tx.creditNoteItem.deleteMany({ where: { creditNoteId: cn.id } });
            await tx.creditNote.delete({ where: { id: cn.id } });
          }
        }
      }

      // 3. Delete the StockMovement
      await tx.stockMovement.delete({ where: { id } });

      return {
        message: `Stock return entry deleted successfully. Reverted ${movement.qty} ${movement.product?.sellingUnit || 'pcs'} from ${movement.product?.name || 'product'}.`,
        movementId: id,
      };
    });
  }
}
