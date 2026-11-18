import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Role } from '@prisma/client';

export interface LowStockAlert {
  id: string;
  name: string;
  currentStock: number;
  reorderLevel: number;
  unit: string;
}

export interface OverdueCustomerAlert {
  id: string;
  name: string;
  phone: string;
  outstandingBalance: number;
  overdueInvoiceCount: number;
}

export interface WhatsappFailedAlert {
  id: string;
  invoiceNo: string;
  customerName: string | null;
  customerPhone: string | null;
  createdAt: Date;
}

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async getSummary(role: Role) {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const isFinancialRole = role === Role.ADMIN || role === Role.ACCOUNTANT;

    // Execute the queries in parallel
    const [activeProducts, customersWithOverdue, failedInvoices] = await Promise.all([
      // 1. Low stock alerts (currentStock <= reorderLevel & reorderLevel > 0 & isActive)
      this.prisma.product.findMany({
        where: {
          isActive: true,
          reorderLevel: { gt: 0 },
        },
        select: {
          id: true,
          name: true,
          currentStock: true,
          reorderLevel: true,
          sellingUnit: true,
        },
      }),

      // 2. Payment due reminders (ADMIN & ACCOUNTANT only)
      isFinancialRole
        ? this.prisma.customer.findMany({
            where: {
              outstandingBalance: { gt: 0 },
              invoices: {
                some: {
                  paymentStatus: { in: ['UNPAID', 'PARTIAL'] },
                  createdAt: { lt: thirtyDaysAgo },
                },
              },
            },
            select: {
              id: true,
              name: true,
              phone: true,
              outstandingBalance: true,
              _count: {
                select: {
                  invoices: {
                    where: {
                      paymentStatus: { in: ['UNPAID', 'PARTIAL'] },
                      createdAt: { lt: thirtyDaysAgo },
                    },
                  },
                },
              },
            },
          })
        : Promise.resolve([]),

      // 3. WhatsApp delivery failures (last 7 days)
      this.prisma.invoice.findMany({
        where: {
          whatsappStatus: 'FAILED',
          createdAt: { gte: sevenDaysAgo },
        },
        select: {
          id: true,
          invoiceNo: true,
          customerName: true,
          customerPhone: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
    ]);

    const lowStock: LowStockAlert[] = activeProducts
      .filter((p) => p.currentStock <= p.reorderLevel)
      .map((p) => ({
        id: p.id,
        name: p.name,
        currentStock: p.currentStock,
        reorderLevel: p.reorderLevel,
        unit: p.sellingUnit || 'pcs',
      }));

    const overdueCustomers: OverdueCustomerAlert[] = customersWithOverdue.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      outstandingBalance: c.outstandingBalance,
      overdueInvoiceCount: c._count.invoices,
    }));

    const whatsappFailed: WhatsappFailedAlert[] = failedInvoices.map((inv) => ({
      id: inv.id,
      invoiceNo: inv.invoiceNo,
      customerName: inv.customerName,
      customerPhone: inv.customerPhone,
      createdAt: inv.createdAt,
    }));

    const totalCount =
      lowStock.length + overdueCustomers.length + whatsappFailed.length;

    return {
      lowStock,
      overdueCustomers,
      whatsappFailed,
      totalCount,
    };
  }
}
