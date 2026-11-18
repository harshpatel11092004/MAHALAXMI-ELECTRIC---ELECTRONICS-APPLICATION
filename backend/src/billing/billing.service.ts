import {
  Injectable,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ConfirmSaleDto } from './dto/confirm-sale.dto';
import { MovementType, PaymentMode, PaymentStatus, InvoiceStatus, WhatsappStatus } from '@prisma/client';
import { InvoicePdfService, InvoicePdfData } from './pdf/invoice-pdf.service';
import { Response } from 'express';
import { ConfigService } from '@nestjs/config';
import { WhatsappService } from '../whatsapp/whatsapp.service';

// Helper: derive numeric GST rate from GstRate enum
const GST_RATE_MAP: Record<string, number> = {
  GST_0: 0,
  GST_5: 5,
  GST_12: 12,
  GST_18: 18,
  GST_28: 28,
};

// Shop constants — in a real system these would come from config/DB
const SHOP_CONFIG = {
  name: 'MAHALAXMI ELECTRIC AND ELECTRONICS',
  address: '13,14,Gajjar Chamber, Opp.Taluka panchayat\nDetroj Road, Kadi, 381715',
  gstin: '24AGTPP7973N1Z8',
  phone: '+91 97266 39036 / +91 99781 67400',
  email: 'info@mahalaxmielectricals.com',
  state: 'Gujarat',
  stateCode: '24',
  pan: 'AGTPP7973N',
  bankName: 'THE MEHSANA URBAN CO-OP. BANK LTD.',
  bankAccount: '00101101001096',
  bankBranch: 'Bhaupura, Kadi',
  bankIfsc: 'MSNU0000010',
  jurisdiction: 'KADI',
};

@Injectable()
export class BillingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pdfService: InvoicePdfService,
    private readonly config: ConfigService,
    private readonly whatsappService: WhatsappService,
  ) {}

  // ── Generate sequential invoice number ──────────────────────────────────────

  private async generateInvoiceNo(invoiceType: 'TAX_INVOICE' | 'BILL_OF_SUPPLY' = 'TAX_INVOICE'): Promise<string> {
    const now = new Date();
    const month = now.getMonth(); // 0-indexed, April = 3
    const year = now.getFullYear();

    // Financial year: April to March
    const fyStart = month >= 3 ? year : year - 1;
    const fyEnd = fyStart + 1;
    const fyLabel = `${fyStart}-${String(fyEnd).slice(2)}`; // e.g. 2026-27

    // Count invoices in this financial year
    const fyStartDate = new Date(`${fyStart}-04-01T00:00:00.000Z`);
    const fyEndDate = new Date(`${fyEnd}-04-01T00:00:00.000Z`);

    const count = await this.prisma.invoice.count({
      where: {
        date: { gte: fyStartDate, lt: fyEndDate },
        invoiceType: invoiceType as any,
      },
    });

    const seq = String(count + 1).padStart(5, '0');
    const prefix = invoiceType === 'BILL_OF_SUPPLY' ? 'BOS' : 'MEE';
    return `${prefix}/${fyLabel}/${seq}`;
  }

  // ── Confirm Sale (atomic transaction) ───────────────────────────────────────

  async confirmSale(dto: ConfirmSaleDto, userId: string) {
    if (!userId) {
      const adminUser = await this.prisma.user.findFirst({ select: { id: true } });
      if (!adminUser) throw new BadRequestException('User ID is required');
      userId = adminUser.id;
    }

    if (!dto.items || dto.items.length === 0) {
      throw new BadRequestException('Cart is empty');
    }

    const isBOS = dto.invoiceType === 'BILL_OF_SUPPLY';
    const targetInvoiceType = isBOS ? 'BILL_OF_SUPPLY' : 'TAX_INVOICE';

    // Validate customer if provided
    let customer: { id: string; name: string; phone: string; gstin?: string | null; outstandingBalance: number } | null = null;
    if (dto.customerId) {
      customer = await this.prisma.customer.findUnique({
        where: { id: dto.customerId },
        select: { id: true, name: true, phone: true, gstin: true, outstandingBalance: true },
      });
      if (!customer) throw new NotFoundException(`Customer ${dto.customerId} not found`);
    }

    // Check if inter-state (compare shop state vs customer GSTIN state code)
    const customerGstin = customer?.gstin || null;
    const isInterState = this.detectInterState(customerGstin);

    // Validate all products exist and fetch GST rates
    interface ItemDetail {
      productId: string;
      productName: string;
      hsnCode: string | null;
      sellingUnit: string;
      qty: number;
      rate: number;
      gstRateNumeric: number; // 0 for BOS, else 0/5/12/18/28
      itemDiscount: number;
      lineBase: number;
      gstOnLine: number;
      lineTotal: number;
      warrantyStartDate: Date | null;
      warrantyEndDate: Date | null;
      serialNumber: string | null;
    }

    const itemDetails: ItemDetail[] = [];
    const now = new Date();

    for (const item of dto.items) {
      const product = await this.prisma.product.findUnique({
        where: { id: item.productId },
      });
      if (!product) throw new NotFoundException(`Product ${item.productId} not found`);
      if (product.currentStock < item.qty) {
        throw new BadRequestException(
          `Insufficient stock for "${product.name}": available ${product.currentStock} ${product.sellingUnit}`,
        );
      }

      // If Bill of Supply, force GST rate to 0
      const gstRateNumeric = isBOS ? 0 : (item.gstRate !== undefined ? item.gstRate : (GST_RATE_MAP[product.gstRate] ?? 0));
      const itemDiscount = item.discount ?? 0;
      // Taxable Line Base = (rate * qty) - itemDiscount
      const grossLine = item.rate * item.qty;
      const lineBase = grossLine - itemDiscount;
      const gstOnLine = isBOS ? 0 : lineBase * (gstRateNumeric / 100);
      const lineTotal = lineBase + gstOnLine; // Taxable + GST

      let warrantyStartDate: Date | null = null;
      let warrantyEndDate: Date | null = null;
      if (product.warrantyMonths && product.warrantyMonths > 0) {
        warrantyStartDate = now;
        warrantyEndDate = new Date(now);
        warrantyEndDate.setMonth(warrantyEndDate.getMonth() + product.warrantyMonths);
      }

      itemDetails.push({
        productId: item.productId,
        productName: product.name,
        hsnCode: product.hsnCode,
        sellingUnit: product.sellingUnit,
        qty: item.qty,
        rate: item.rate,
        gstRateNumeric,
        itemDiscount,
        lineBase,
        gstOnLine,
        lineTotal,
        warrantyStartDate,
        warrantyEndDate,
        serialNumber: item.serialNumber || null,
      });
    }

    // Compute totals: Subtotal is sum of Taxable Line Bases
    const subtotal = itemDetails.reduce((s, i) => s + i.lineBase, 0);
    const billDiscount = dto.billDiscount ?? 0;
    const taxableAfterDiscount = subtotal - billDiscount;
    const totalDiscountAmount = billDiscount + itemDetails.reduce((s, i) => s + i.itemDiscount, 0);

    // Compute GST taxes on top of taxable amount
    let cgst = 0, sgst = 0, igst = 0;
    if (!isBOS) {
      if (isInterState) {
        igst = itemDetails.reduce((s, i) => s + (i.lineBase - (billDiscount * (i.lineBase / (subtotal || 1)))) * (i.gstRateNumeric / 100), 0);
      } else {
        cgst = itemDetails.reduce((s, i) => s + (i.lineBase - (billDiscount * (i.lineBase / (subtotal || 1)))) * (i.gstRateNumeric / 200), 0);
        sgst = cgst;
      }
    }
    const gstAmount = isBOS ? 0 : (isInterState ? igst : (cgst + sgst));
    const rawTotal = taxableAfterDiscount + gstAmount;
    const grandTotal = Math.round(rawTotal);

    const invoiceNo = await this.generateInvoiceNo(targetInvoiceType);

    const result = await this.prisma.$transaction(async (tx) => {
      // 1. Create Invoice
      const invoice = await tx.invoice.create({
        data: {
          invoiceNo,
          invoiceType: targetInvoiceType as any,
          customerId: dto.customerId || null,
          customerName: customer?.name || dto.customerName || 'Walk-in Customer',
          customerPhone: customer?.phone || dto.customerPhone || null,
          customerGstin: customerGstin || null,
          subtotal,
          discountAmount: billDiscount,
          gstAmount,
          cgst,
          sgst,
          igst,
          total: grandTotal,
          amountPaid: dto.paymentMode === 'CREDIT' ? 0 : grandTotal,
          paymentMode: dto.paymentMode as unknown as PaymentMode,
          paymentStatus: dto.paymentMode === 'CREDIT' ? PaymentStatus.UNPAID : PaymentStatus.PAID,
          whatsappStatus: WhatsappStatus.NOT_SENT,
          notes: dto.notes,
          createdBy: userId,
          items: {
            create: itemDetails.map((i) => ({
              productId: i.productId,
              productName: i.productName,
              hsnCode: i.hsnCode,
              qty: i.qty,
              rate: i.rate,
              gstRate: i.gstRateNumeric,
              discount: i.itemDiscount,
              amount: i.lineTotal,
              warrantyStartDate: i.warrantyStartDate,
              warrantyEndDate: i.warrantyEndDate,
              serialNumber: i.serialNumber,
            })),
          },
        },
        include: {
          items: true,
          customer: { select: { id: true, name: true, phone: true } },
        },
      });

      // 2. Deduct stock via SALE_OUT movements
      for (const item of itemDetails) {
        await tx.product.update({
          where: { id: item.productId },
          data: { currentStock: { decrement: item.qty } },
        });

        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            type: MovementType.SALE_OUT,
            qty: item.qty,
            referenceId: invoice.id,
            movementDate: new Date(),
            note: `Sale Invoice: ${invoiceNo}`,
            createdBy: userId,
          },
        });
      }

      // 3. Handle payment status & customer balance
      if (dto.paymentMode === 'CREDIT') {
        if (dto.customerId) {
          await tx.customer.update({
            where: { id: dto.customerId },
            data: { outstandingBalance: { increment: grandTotal } },
          });
        }
      } else {
        // Record immediate CustomerPayment for POS receipt
        await tx.customerPayment.create({
          data: {
            customerId: dto.customerId || null,
            invoiceId: invoice.id,
            amount: grandTotal,
            paymentMode: dto.paymentMode as string,
            note: `POS Invoice #${invoiceNo} (${dto.paymentMode})`,
            recordedBy: userId,
            createdAt: now,
          },
        });
      }

      return invoice;
    });

    // 4. Deliver invoice via WhatsApp (non-blocking — fire & forget)
    this.whatsappService.sendInvoiceMessage(result.id).catch((err) => {
      console.warn('[WhatsApp] Background dispatch error:', err?.message);
    });

    return { invoice: result, invoiceNo };
  }

  // ── Stream PDF ───────────────────────────────────────────────────────────────

  async streamPdf(invoiceId: string, res: Response): Promise<void> {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        items: {
          include: {
            product: { select: { sellingUnit: true } },
          },
        },
        customer: { select: { name: true, phone: true, gstin: true, address: true } },
      },
    });
    if (!invoice) throw new NotFoundException(`Invoice ${invoiceId} not found`);

    const isInterState = this.detectInterState(invoice.customerGstin || null);

    // Compute round-off
    const roundOff = Math.round(invoice.total) - invoice.total;
    const grandTotal = invoice.total + roundOff;

    const pdfData: InvoicePdfData = {
      invoiceNo: invoice.invoiceNo,
      invoiceType: invoice.invoiceType as any,
      date: invoice.date,
      shopName: SHOP_CONFIG.name,
      shopAddress: SHOP_CONFIG.address,
      shopGstin: SHOP_CONFIG.gstin,
      shopPhone: SHOP_CONFIG.phone,
      shopEmail: SHOP_CONFIG.email,
      shopState: SHOP_CONFIG.state,
      shopStateCode: SHOP_CONFIG.stateCode,
      shopPan: SHOP_CONFIG.pan,
      shopBankName: SHOP_CONFIG.bankName,
      shopBankAccount: SHOP_CONFIG.bankAccount,
      shopBankIfsc: SHOP_CONFIG.bankIfsc,
      shopBankBranch: SHOP_CONFIG.bankBranch,
      customerName: invoice.customerName || 'Walk-in Customer',
      customerPhone: invoice.customerPhone || undefined,
      customerGstin: invoice.customerGstin || undefined,
      customerAddress: (invoice.customer as any)?.address || undefined,
      isInterState,
      paymentMode: invoice.paymentMode,
      items: invoice.items.map((i) => {
        const unit = i.product?.sellingUnit || 'pcs';
        // Rate stored is GST-inclusive; derive ex-GST rate for invoice display
        const exGstRate = i.rate / (1 + i.gstRate / 100);
        const taxableAmt = exGstRate * i.qty - i.discount;
        const discountPct = i.discount > 0 ? (i.discount / (exGstRate * i.qty)) * 100 : 0;
        return {
          name: i.productName,
          hsnCode: i.hsnCode || undefined,
          qty: i.qty,
          unit,
          rate: exGstRate,
          gstRate: i.gstRate,
          discountPct,
          taxableAmount: taxableAmt,
          amount: i.amount,
        };
      }),
      subtotal: invoice.subtotal,
      discountAmount: invoice.discountAmount,
      cgst: invoice.cgst,
      sgst: invoice.sgst,
      igst: invoice.igst,
      gstAmount: invoice.gstAmount,
      total: invoice.total,
      roundOff,
      grandTotal,
      notes: invoice.notes || undefined,
    };

    await this.pdfService.generateAndStream(pdfData, res);
  }

  // ── List Invoices ─────────────────────────────────────────────────────────

  async findAll(query: {
    search?: string;
    customerId?: string;
    paymentMode?: string;
    invoiceType?: string;
    dateFrom?: string;
    dateTo?: string;
    page?: number;
    limit?: number;
  }) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: any = {};
    if (query.customerId) where.customerId = query.customerId;
    if (query.paymentMode) where.paymentMode = query.paymentMode;
    if (query.invoiceType) where.invoiceType = query.invoiceType;
    if (query.search) {
      where.OR = [
        { invoiceNo: { contains: query.search, mode: 'insensitive' } },
        { customerName: { contains: query.search, mode: 'insensitive' } },
        { customerPhone: { contains: query.search, mode: 'insensitive' } },
      ];
    }
    if (query.dateFrom || query.dateTo) {
      where.date = {};
      if (query.dateFrom) where.date.gte = new Date(query.dateFrom);
      if (query.dateTo) where.date.lte = new Date(query.dateTo);
    }

    const [invoices, total] = await Promise.all([
      this.prisma.invoice.findMany({
        where,
        orderBy: { date: 'desc' },
        skip,
        take: limit,
        include: {
          customer: { select: { id: true, name: true } },
          _count: { select: { items: true } },
        },
      }),
      this.prisma.invoice.count({ where }),
    ]);

    return {
      invoices,
      pagination: { total, page, limit, totalPages: Math.ceil(total / limit) || 1 },
    };
  }

  // ── Find One Invoice ──────────────────────────────────────────────────────

  async findOne(id: string) {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id },
      include: {
        items: true,
        customer: { select: { id: true, name: true, phone: true, gstin: true } },
      },
    });
    if (!invoice) throw new NotFoundException(`Invoice ${id} not found`);

    const isPaid = invoice.paymentStatus === 'PAID' || invoice.paymentMode !== 'CREDIT';
    const effectiveAmountPaid = (invoice.amountPaid && invoice.amountPaid > 0)
      ? invoice.amountPaid
      : (isPaid ? invoice.total : 0);

    return {
      invoice: {
        ...invoice,
        amountPaid: effectiveAmountPaid,
      },
    };
  }

  // ── Stream Thermal Receipt (80mm) ───────────────────────────────────────────

  async streamThermalPdf(invoiceId: string, res: Response): Promise<void> {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: {
        items: {
          include: {
            product: { select: { sellingUnit: true } },
          },
        },
        customer: { select: { name: true, phone: true, gstin: true } },
      },
    });
    if (!invoice) throw new NotFoundException(`Invoice ${invoiceId} not found`);

    const isInterState = this.detectInterState(invoice.customerGstin || null);
    const roundOff = Math.round(invoice.total) - invoice.total;
    const grandTotal = invoice.total + roundOff;

    const pdfData: InvoicePdfData = {
      invoiceNo: invoice.invoiceNo,
      date: invoice.date,
      shopName: SHOP_CONFIG.name,
      shopAddress: SHOP_CONFIG.address,
      shopGstin: SHOP_CONFIG.gstin,
      shopPhone: SHOP_CONFIG.phone,
      shopEmail: SHOP_CONFIG.email,
      shopState: SHOP_CONFIG.state,
      shopStateCode: SHOP_CONFIG.stateCode,
      shopPan: SHOP_CONFIG.pan,
      customerName: invoice.customerName || 'Walk-in Customer',
      customerPhone: invoice.customerPhone || undefined,
      customerGstin: invoice.customerGstin || undefined,
      isInterState,
      paymentMode: invoice.paymentMode,
      items: invoice.items.map((i) => ({
        name: i.productName,
        hsnCode: i.hsnCode || undefined,
        qty: i.qty,
        unit: i.product?.sellingUnit || 'pcs',
        rate: i.rate,
        gstRate: i.gstRate,
        discountPct: i.discount > 0 ? (i.discount / (i.rate * i.qty)) * 100 : 0,
        taxableAmount: i.amount / (1 + i.gstRate / 100),
        amount: i.amount,
      })),
      subtotal: invoice.subtotal,
      discountAmount: invoice.discountAmount,
      cgst: invoice.cgst,
      sgst: invoice.sgst,
      igst: invoice.igst,
      gstAmount: invoice.gstAmount,
      total: invoice.total,
      roundOff,
      grandTotal,
      notes: invoice.notes || undefined,
    };

    await this.pdfService.generateThermalAndStream(pdfData, res);
  }

  // ── Manual WhatsApp Delivery ────────────────────────────────────────────────

  async sendWhatsApp(invoiceId: string, force?: boolean): Promise<{ success: boolean; message: string; whatsappStatus?: WhatsappStatus }> {
    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
    });
    if (!invoice) throw new NotFoundException(`Invoice ${invoiceId} not found`);
    if (!invoice.customerPhone) {
      throw new BadRequestException('Invoice does not have a customer phone number');
    }

    return this.whatsappService.sendInvoiceMessage(invoiceId, { force });
  }

  // ── Cancel / Return Invoice ─────────────────────────────────────────────────

  async cancelInvoice(invoiceId: string, userId: string, reason?: string) {
    if (!userId) {
      const adminUser = await this.prisma.user.findFirst({ select: { id: true } });
      if (!adminUser) throw new BadRequestException('User ID is required');
      userId = adminUser.id;
    }

    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { items: true },
    });
    if (!invoice) throw new NotFoundException(`Invoice ${invoiceId} not found`);

    return await this.prisma.$transaction(async (tx) => {
      // 1. Revert stock via SALE_RETURN movements
      for (const item of invoice.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { currentStock: { increment: item.qty } },
        });

        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            type: MovementType.SALE_RETURN,
            qty: item.qty,
            referenceId: invoice.id,
            movementDate: new Date(),
            note: `Cancelled Invoice ${invoice.invoiceNo}: ${reason || 'Customer Return'}`,
            createdBy: userId,
          },
        });
      }

      // 2. If CREDIT, decrement customer's outstanding balance
      if (invoice.paymentMode === 'CREDIT' && invoice.customerId) {
        await tx.customer.update({
          where: { id: invoice.customerId },
          data: { outstandingBalance: { decrement: invoice.total } },
        });
      }

      // If payments were collected, record negative refund so collections decrease
      if (invoice.amountPaid > 0) {
        await tx.customerPayment.create({
          data: {
            customerId: invoice.customerId || null,
            invoiceId: invoice.id,
            amount: -invoice.amountPaid,
            paymentMode: invoice.paymentMode || 'CASH',
            note: `Refund on Cancelled Invoice ${invoice.invoiceNo}: ₹${invoice.amountPaid}`,
            recordedBy: userId,
          },
        });
      }

      // 3. Mark payment status as UNPAID, amountPaid = 0, status FULLY_RETURNED
      const updated = await tx.invoice.update({
        where: { id: invoiceId },
        data: {
          amountPaid: 0,
          paymentStatus: PaymentStatus.UNPAID,
          invoiceStatus: InvoiceStatus.FULLY_RETURNED,
          notes: `[CANCELLED] ${reason || 'Customer Return'} | Prev notes: ${invoice.notes || ''}`,
        },
      });

      return updated;
    });
  }

  // ── Hard Delete Invoice ───────────────────────────────────────────────────

  async deleteInvoice(invoiceId: string, userId: string, reason?: string) {
    if (!userId) {
      const adminUser = await this.prisma.user.findFirst({ select: { id: true } });
      if (!adminUser) throw new BadRequestException('User ID is required');
      userId = adminUser.id;
    }

    const invoice = await this.prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { items: true },
    });
    if (!invoice) throw new NotFoundException(`Invoice ${invoiceId} not found`);

    return await this.prisma.$transaction(async (tx) => {
      // 1. Revert stock via ADJUSTMENT movements
      for (const item of invoice.items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { currentStock: { increment: item.qty } },
        });

        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            type: MovementType.ADJUSTMENT,
            qty: item.qty,
            referenceId: invoice.id,
            movementDate: new Date(),
            note: `Restock from Deleted Invoice ${invoice.invoiceNo}: ${reason || 'User Deletion'}`,
            createdBy: userId,
          },
        });
      }

      // 2. If CREDIT, decrement customer's outstanding balance
      if (invoice.paymentMode === 'CREDIT' && invoice.customerId) {
        await tx.customer.update({
          where: { id: invoice.customerId },
          data: { outstandingBalance: { decrement: invoice.total } },
        });
      }

      // 3. Delete dependent CustomerPayment & CreditNote records
      await tx.customerPayment.deleteMany({
        where: { invoiceId: invoiceId },
      });

      await tx.creditNote.deleteMany({
        where: { invoiceId: invoiceId },
      });

      // 4. Delete invoice items & invoice
      await tx.invoiceItem.deleteMany({
        where: { invoiceId: invoiceId },
      });

      const deleted = await tx.invoice.delete({
        where: { id: invoiceId },
      });

      return { success: true, message: `Invoice ${invoice.invoiceNo} deleted permanently and stock returned.`, deleted };
    });
  }

  // ── Helpers ───────────────────────────────────────────────────────────────

  private detectInterState(customerGstin: string | null): boolean {
    if (!customerGstin || customerGstin.length < 2) return false;
    const shopStateCode = '24'; // Gujarat
    const customerStateCode = customerGstin.substring(0, 2);
    return customerStateCode !== shopStateCode;
  }
}
