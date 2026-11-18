import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RecordInvoicePaymentDto } from './dto/record-invoice-payment.dto';
import { RecordCustomerPaymentDto } from './dto/record-customer-payment.dto';
import { RecordSupplierPaymentDto } from './dto/record-supplier-payment.dto';
import { PaymentStatus } from '@prisma/client';

@Injectable()
export class PaymentsService {
  constructor(private readonly prisma: PrismaService) {}

  // ── Record Direct Customer Payment (General Account or Linked Invoice) ────

  async recordCustomerPayment(
    customerId: string,
    dto: RecordCustomerPaymentDto,
    userId: string,
  ) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
    });

    if (!customer) {
      throw new NotFoundException(`Customer ${customerId} not found`);
    }

    if (dto.amount <= 0) {
      throw new BadRequestException('Payment amount must be greater than zero');
    }

    const splitSum = dto.splits.reduce((acc, curr) => acc + (curr.amount || 0), 0);
    if (Math.abs(splitSum - dto.amount) > 0.01) {
      throw new BadRequestException(
        `Split amounts (₹${splitSum}) must sum up to total payment amount (₹${dto.amount})`,
      );
    }

    const modeStr =
      dto.splits.length === 1
        ? dto.splits[0].mode
        : JSON.stringify(dto.splits);

    const paymentDate = dto.date ? new Date(dto.date) : new Date();

    const ops: any[] = [
      this.prisma.customer.update({
        where: { id: customerId },
        data: {
          outstandingBalance: {
            decrement: dto.amount,
          },
        },
      }),
      this.prisma.customerPayment.create({
        data: {
          customerId,
          invoiceId: dto.invoiceId || null,
          amount: dto.amount,
          paymentMode: modeStr,
          note: dto.note || 'Customer Receipt',
          recordedBy: userId,
          createdAt: paymentDate,
        },
      }),
    ];

    if (dto.invoiceId) {
      const invoice = await this.prisma.invoice.findUnique({
        where: { id: dto.invoiceId },
      });
      if (invoice) {
        const newAmountPaid = invoice.amountPaid + dto.amount;
        const isFullyPaid = newAmountPaid >= invoice.total - 0.01;
        const newStatus: PaymentStatus = isFullyPaid
          ? PaymentStatus.PAID
          : newAmountPaid > 0
          ? PaymentStatus.PARTIAL
          : PaymentStatus.UNPAID;

        ops.push(
          this.prisma.invoice.update({
            where: { id: dto.invoiceId },
            data: {
              amountPaid: newAmountPaid,
              paymentStatus: newStatus,
            },
          }),
        );
      }
    }

    const [updatedCustomer, payment] = await this.prisma.$transaction(ops);

    return {
      customer: updatedCustomer,
      payment,
      message: `Payment of ₹${dto.amount} recorded for ${customer.name}`,
    };
  }

  // ── Record Customer Payment against Invoice ─────────────────────────────────

  async recordInvoicePayment(
    invoiceId: string,
    dto: RecordInvoicePaymentDto,
    userId: string,
  ) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { customer: true },
    });

    if (!invoice) {
      throw new NotFoundException(`Invoice ${invoiceId} not found`);
    }

    if (invoice.paymentStatus === PaymentStatus.PAID) {
      throw new BadRequestException('This invoice is already fully paid');
    }

    if (dto.amount <= 0) {
      throw new BadRequestException('Payment amount must be greater than zero');
    }

    // Validate splits sum match total amount
    const splitSum = dto.splits.reduce((acc, curr) => acc + (curr.amount || 0), 0);
    if (Math.abs(splitSum - dto.amount) > 0.01) {
      throw new BadRequestException(
        `Split amounts (₹${splitSum}) must sum up to total payment amount (₹${dto.amount})`,
      );
    }

    const newAmountPaid = invoice.amountPaid + dto.amount;
    const isFullyPaid = newAmountPaid >= invoice.total - 0.01;
    const newStatus: PaymentStatus = isFullyPaid
      ? PaymentStatus.PAID
      : newAmountPaid > 0
      ? PaymentStatus.PARTIAL
      : PaymentStatus.UNPAID;

    // Serialize split breakdown into paymentMode string
    const paymentModeStr =
      dto.splits.length === 1
        ? dto.splits[0].mode
        : JSON.stringify(dto.splits);

    const paymentDate = dto.date ? new Date(dto.date) : new Date();

    const ops: any[] = [
      this.prisma.invoice.update({
        where: { id: invoiceId },
        data: {
          amountPaid: newAmountPaid,
          paymentStatus: newStatus,
        },
      }),
      this.prisma.customerPayment.create({
        data: {
          customerId: invoice.customerId || null,
          invoiceId: invoice.id,
          amount: dto.amount,
          paymentMode: paymentModeStr,
          note: dto.note || `Payment for Invoice #${invoice.invoiceNo}`,
          recordedBy: userId,
          createdAt: paymentDate,
        },
      }),
    ];

    if (invoice.customerId) {
      ops.push(
        this.prisma.customer.update({
          where: { id: invoice.customerId },
          data: {
            outstandingBalance: {
              decrement: dto.amount,
            },
          },
        }),
      );
    }

    const [updatedInvoice, payment] = await this.prisma.$transaction(ops);

    return {
      invoice: updatedInvoice,
      payment,
      message: `Payment of ₹${dto.amount} recorded for Invoice #${invoice.invoiceNo}`,
    };
  }

  // ── Record Supplier Payment ────────────────────────────────────────────────

  async recordSupplierPayment(
    supplierId: string,
    dto: RecordSupplierPaymentDto,
    userId: string,
  ) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: supplierId },
    });

    if (!supplier) {
      throw new NotFoundException(`Supplier ${supplierId} not found`);
    }

    if (dto.amount <= 0) {
      throw new BadRequestException('Payment amount must be greater than zero');
    }

    const splitSum = dto.splits.reduce((acc, curr) => acc + (curr.amount || 0), 0);
    if (Math.abs(splitSum - dto.amount) > 0.01) {
      throw new BadRequestException(
        `Split amounts (₹${splitSum}) must sum up to total payment amount (₹${dto.amount})`,
      );
    }

    const modeStr =
      dto.splits.length === 1
        ? dto.splits[0].mode
        : JSON.stringify(dto.splits);

    const paymentDate = dto.date ? new Date(dto.date) : new Date();

    const ops: any[] = [
      this.prisma.supplier.update({
        where: { id: supplierId },
        data: {
          outstandingPayable: {
            decrement: dto.amount,
          },
        },
      }),
      this.prisma.supplierPayment.create({
        data: {
          supplierId,
          purchaseId: dto.purchaseId || null,
          amount: dto.amount,
          mode: modeStr,
          note: dto.note || 'Supplier Payment',
          recordedBy: userId,
          createdAt: paymentDate,
        },
      }),
    ];

    if (dto.purchaseId) {
      const purchase = await this.prisma.purchase.findUnique({
        where: { id: dto.purchaseId },
      });
      if (purchase) {
        const newAmountPaid = purchase.amountPaid + dto.amount;
        const newStatus: PaymentStatus =
          newAmountPaid >= purchase.total - 0.01
            ? PaymentStatus.PAID
            : newAmountPaid > 0
            ? PaymentStatus.PARTIAL
            : PaymentStatus.UNPAID;

        ops.push(
          this.prisma.purchase.update({
            where: { id: dto.purchaseId },
            data: {
              amountPaid: newAmountPaid,
              paymentStatus: newStatus,
            },
          }),
        );
      }
    }

    const [updatedSupplier, payment] = await this.prisma.$transaction(ops);

    return {
      supplier: updatedSupplier,
      payment,
      message: `Payment of ₹${dto.amount} recorded for ${supplier.name}`,
    };
  }

  // ── Get Payments for an Invoice ─────────────────────────────────────────────

  async getInvoicePayments(invoiceId: string) {
    const payments = await this.prisma.customerPayment.findMany({
      where: { invoiceId },
      orderBy: { createdAt: 'desc' },
    });
    return { payments };
  }

  // ── Customer Combined Ledger Statement ─────────────────────────────────────

  async getCustomerStatement(
    customerId: string,
    query: { page?: number; limit?: number },
  ) {
    const customer = await this.prisma.customer.findUnique({
      where: { id: customerId },
    });

    if (!customer) {
      throw new NotFoundException(`Customer ${customerId} not found`);
    }

    const page = query.page ? Number(query.page) : 1;
    const limit = query.limit ? Number(query.limit) : 50;

    const [invoices, payments, creditNotes] = await Promise.all([
      this.prisma.invoice.findMany({
        where: { customerId },
        select: {
          id: true,
          invoiceNo: true,
          date: true,
          createdAt: true,
          total: true,
          paymentStatus: true,
          notes: true,
        },
      }),
      this.prisma.customerPayment.findMany({
        where: { customerId },
        select: {
          id: true,
          amount: true,
          paymentMode: true,
          note: true,
          createdAt: true,
          invoiceId: true,
        },
      }),
      this.prisma.creditNote.findMany({
        where: { customerId },
        select: {
          id: true,
          creditNoteNo: true,
          total: true,
          date: true,
          createdAt: true,
          note: true,
        },
      }),
    ]);

    // Build unified ledger entries
    const entries: any[] = [];

    invoices.forEach((inv) => {
      entries.push({
        id: inv.id,
        date: inv.date || inv.createdAt,
        type: 'INVOICE',
        reference: `#${inv.invoiceNo}`,
        description: `Invoice generated (${inv.paymentStatus})`,
        debit: inv.total,
        credit: 0,
      });
    });

    payments.forEach((p) => {
      entries.push({
        id: p.id,
        date: p.createdAt,
        type: 'PAYMENT',
        reference: `PAY-${p.id.slice(-6).toUpperCase()}`,
        description: p.note || 'Payment received',
        debit: 0,
        credit: p.amount,
        mode: p.paymentMode,
      });
    });

    creditNotes.forEach((cn) => {
      entries.push({
        id: cn.id,
        date: cn.date || cn.createdAt,
        type: 'CREDIT_NOTE',
        reference: `CN-${cn.creditNoteNo}`,
        description: cn.note || 'Credit Note (Return)',
        debit: 0,
        credit: cn.total,
        mode: 'CREDIT',
      });
    });

    // Sort ascending by date for running balance calculation
    entries.sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
    );

    let runningBalance = 0;
    let totalInvoiced = 0;
    let totalPaid = 0;

    const computedStatement = entries.map((entry) => {
      runningBalance = runningBalance + entry.debit - entry.credit;
      totalInvoiced += entry.debit;
      totalPaid += entry.credit;
      return {
        ...entry,
        runningBalance: Math.round(runningBalance * 100) / 100,
      };
    });

    // Sort descending for UI presentation
    computedStatement.reverse();

    const total = computedStatement.length;
    const skip = (page - 1) * limit;
    const paginatedEntries = computedStatement.slice(skip, skip + limit);

    return {
      customer,
      statement: paginatedEntries,
      summary: {
        totalInvoiced,
        totalPaid,
        currentBalance: customer.outstandingBalance,
      },
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  // ── Supplier Combined Ledger Statement ─────────────────────────────────────

  async getSupplierStatement(
    supplierId: string,
    query: { page?: number; limit?: number },
  ) {
    const supplier = await this.prisma.supplier.findUnique({
      where: { id: supplierId },
    });

    if (!supplier) {
      throw new NotFoundException(`Supplier ${supplierId} not found`);
    }

    const page = query.page ? Number(query.page) : 1;
    const limit = query.limit ? Number(query.limit) : 50;

    const [purchases, payments] = await Promise.all([
      this.prisma.purchase.findMany({
        where: { supplierId },
        select: {
          id: true,
          purchaseNo: true,
          date: true,
          createdAt: true,
          total: true,
          paymentStatus: true,
          notes: true,
        },
      }),
      this.prisma.supplierPayment.findMany({
        where: { supplierId },
        select: {
          id: true,
          amount: true,
          mode: true,
          note: true,
          createdAt: true,
          purchaseId: true,
        },
      }),
    ]);

    const entries: any[] = [];

    purchases.forEach((pur) => {
      entries.push({
        id: pur.id,
        date: pur.date || pur.createdAt,
        type: 'PURCHASE',
        reference: `#${pur.purchaseNo}`,
        description: `Purchase order (${pur.paymentStatus})`,
        debit: pur.total,
        credit: 0,
      });
    });

    payments.forEach((p) => {
      entries.push({
        id: p.id,
        date: p.createdAt,
        type: 'PAYMENT',
        reference: `PAY-${p.id.slice(-6).toUpperCase()}`,
        description: p.note || 'Payment sent to supplier',
        debit: 0,
        credit: p.amount,
        mode: p.mode,
      });
    });

    entries.sort(
      (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
    );

    let runningBalance = 0;
    let totalPurchased = 0;
    let totalPaid = 0;

    const computedStatement = entries.map((entry) => {
      runningBalance = runningBalance + entry.debit - entry.credit;
      totalPurchased += entry.debit;
      totalPaid += entry.credit;
      return {
        ...entry,
        runningBalance: Math.round(runningBalance * 100) / 100,
      };
    });

    computedStatement.reverse();

    const total = computedStatement.length;
    const skip = (page - 1) * limit;
    const paginatedEntries = computedStatement.slice(skip, skip + limit);

    return {
      supplier,
      statement: paginatedEntries,
      summary: {
        totalPurchased,
        totalPaid,
        currentPayable: supplier.outstandingPayable,
      },
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  }

  // ── Payments Summary & Dashboard Metrics ───────────────────────────────────

  async getPaymentsSummary() {
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    // Today's collections from CustomerPayment (including cash/upi refunds, excluding pure credit note adjustments)
    const todayCustPayments = await this.prisma.customerPayment.findMany({
      where: {
        createdAt: {
          gte: startOfDay,
          lte: endOfDay,
        },
        paymentMode: { not: 'CREDIT_NOTE' },
      },
      select: { amount: true },
    });

    const todayCollections = todayCustPayments.reduce(
      (sum, p) => sum + p.amount,
      0,
    );

    // Total receivables across all customers
    const customers = await this.prisma.customer.findMany({
      select: { outstandingBalance: true },
    });
    const totalReceivables = customers.reduce(
      (sum, c) => sum + (c.outstandingBalance || 0),
      0,
    );

    // Total payables across all suppliers
    const suppliers = await this.prisma.supplier.findMany({
      select: { outstandingPayable: true },
    });
    const totalPayables = suppliers.reduce(
      (sum, s) => sum + (s.outstandingPayable || 0),
      0,
    );

    // Fetch recent 10 customer payments and 10 supplier payments
    const [recentCustPayments, recentSuppPayments] = await Promise.all([
      this.prisma.customerPayment.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          customer: { select: { id: true, name: true } },
          invoice: { select: { invoiceNo: true } },
        },
      }),
      this.prisma.supplierPayment.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          supplier: { select: { id: true, name: true } },
          purchase: { select: { purchaseNo: true } },
        },
      }),
    ]);

    const recentActivity = [
      ...recentCustPayments.map((p) => ({
        id: p.id,
        type: 'CUSTOMER_RECEIPT' as const,
        partyName: p.customer?.name || 'Customer',
        partyId: p.customerId,
        amount: p.amount,
        mode: p.paymentMode,
        note: p.note,
        date: p.createdAt,
        reference: p.invoice?.invoiceNo ? `#${p.invoice.invoiceNo}` : undefined,
      })),
      ...recentSuppPayments.map((p) => ({
        id: p.id,
        type: 'SUPPLIER_PAYMENT' as const,
        partyName: p.supplier?.name || 'Supplier',
        partyId: p.supplierId,
        amount: p.amount,
        mode: p.mode,
        note: p.note,
        date: p.createdAt,
        reference: p.purchase?.purchaseNo ? `#${p.purchase.purchaseNo}` : undefined,
      })),
    ];

    recentActivity.sort(
      (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime(),
    );

    return {
      todayCollections,
      totalReceivables,
      totalPayables,
      recentActivity: recentActivity.slice(0, 10),
    };
  }
}
