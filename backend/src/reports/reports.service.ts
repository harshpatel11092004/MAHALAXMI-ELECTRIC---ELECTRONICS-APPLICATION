import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ExpensesService } from '../expenses/expenses.service';
import { ReportQueryDto } from './dto/report-query.dto';
import { Response } from 'express';

// ── GST Rate Map ────────────────────────────────────────────────────────────────
const GST_RATE_MAP: Record<string, number> = {
  GST_0: 0, GST_5: 5, GST_12: 12, GST_18: 18, GST_28: 28,
};

@Injectable()
export class ReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly expensesService: ExpensesService,
  ) {}

  // ── Helpers ─────────────────────────────────────────────────────────────────

  private getDateRange(query: ReportQueryDto): { start: Date; end: Date } {
    const now = new Date();
    const start = query.startDate
      ? new Date(query.startDate)
      : new Date(now.getFullYear(), now.getMonth(), 1); // default: start of current month
    const end = query.endDate
      ? new Date(new Date(query.endDate).setHours(23, 59, 59, 999))
      : new Date(now.setHours(23, 59, 59, 999));
    return { start, end };
  }

  private periodKey(date: Date, period: string): string {
    const d = new Date(date);
    if (period === 'daily') {
      return d.toISOString().substring(0, 10); // YYYY-MM-DD
    } else if (period === 'weekly') {
      // ISO week
      const tmp = new Date(d);
      tmp.setHours(0, 0, 0, 0);
      tmp.setDate(tmp.getDate() + 3 - ((tmp.getDay() + 6) % 7));
      const week1 = new Date(tmp.getFullYear(), 0, 4);
      const week = 1 + Math.round(((tmp.getTime() - week1.getTime()) / 86400000 - 3 + ((week1.getDay() + 6) % 7)) / 7);
      return `${tmp.getFullYear()}-W${String(week).padStart(2, '0')}`;
    } else {
      return d.toISOString().substring(0, 7); // YYYY-MM
    }
  }

  // ── 1. Sales Summary ─────────────────────────────────────────────────────────

  async getSalesSummary(query: ReportQueryDto) {
    const { start, end } = this.getDateRange(query);
    const period = query.period || 'daily';

    const invoices = await this.prisma.invoice.findMany({
      where: {
        date: { gte: start, lte: end },
        NOT: { notes: { startsWith: '[CANCELLED]' } },
      },
      select: {
        date: true,
        subtotal: true,
        discountAmount: true,
        gstAmount: true,
        total: true,
        amountPaid: true,
        paymentMode: true,
        paymentStatus: true,
      },
    });

    // Fetch credit notes in range to deduct returns from revenue & collections
    const creditNotes = await this.prisma.creditNote.findMany({
      where: { date: { gte: start, lte: end } },
      select: {
        date: true,
        subtotal: true,
        gstAmount: true,
        total: true,
      },
    });

    // Group by period
    const grouped: Record<string, {
      period: string;
      invoiceCount: number;
      subtotal: number;
      discountAmount: number;
      gstAmount: number;
      total: number;
      amountPaid: number;
      outstanding: number;
    }> = {};

    for (const inv of invoices) {
      const key = this.periodKey(inv.date, period);
      if (!grouped[key]) {
        grouped[key] = { period: key, invoiceCount: 0, subtotal: 0, discountAmount: 0, gstAmount: 0, total: 0, amountPaid: 0, outstanding: 0 };
      }
      grouped[key].invoiceCount++;
      grouped[key].subtotal += inv.subtotal;
      grouped[key].discountAmount += inv.discountAmount;
      grouped[key].gstAmount += inv.gstAmount;
      grouped[key].total += inv.total;
      grouped[key].amountPaid += inv.amountPaid;
      grouped[key].outstanding += (inv.total - inv.amountPaid);
    }

    // Deduct returns (Credit Notes) from period totals
    for (const cn of creditNotes) {
      const key = this.periodKey(cn.date, period);
      if (!grouped[key]) {
        grouped[key] = { period: key, invoiceCount: 0, subtotal: 0, discountAmount: 0, gstAmount: 0, total: 0, amountPaid: 0, outstanding: 0 };
      }
      grouped[key].subtotal -= cn.subtotal;
      grouped[key].gstAmount -= cn.gstAmount;
      grouped[key].total -= cn.total;
      grouped[key].amountPaid -= cn.total;
    }

    const rows = Object.values(grouped).sort((a, b) => a.period.localeCompare(b.period));

    const totals = rows.reduce(
      (acc, r) => ({
        invoiceCount: acc.invoiceCount + r.invoiceCount,
        subtotal: acc.subtotal + r.subtotal,
        discountAmount: acc.discountAmount + r.discountAmount,
        gstAmount: acc.gstAmount + r.gstAmount,
        total: acc.total + r.total,
        amountPaid: acc.amountPaid + r.amountPaid,
        outstanding: acc.outstanding + r.outstanding,
      }),
      { invoiceCount: 0, subtotal: 0, discountAmount: 0, gstAmount: 0, total: 0, amountPaid: 0, outstanding: 0 },
    );

    return { rows, totals, period, startDate: start, endDate: end };
  }

  // ── 2. Best-Selling Products ─────────────────────────────────────────────────

  async getBestSellingProducts(query: ReportQueryDto) {
    const { start, end } = this.getDateRange(query);

    const items = await this.prisma.invoiceItem.findMany({
      where: {
        invoice: {
          date: { gte: start, lte: end },
          NOT: { notes: { startsWith: '[CANCELLED]' } },
        },
      },
      select: {
        productId: true,
        productName: true,
        qty: true,
        returnedQty: true,
        amount: true,
        product: { select: { category: { select: { name: true } } } },
      },
    });

    const map: Record<string, { productId: string; productName: string; category: string; totalQty: number; totalRevenue: number }> = {};
    for (const item of items) {
      const returnedQty = item.returnedQty || 0;
      const netQty = Math.max(0, item.qty - returnedQty);
      if (netQty <= 0) continue;

      const netRevenue = (netQty / item.qty) * item.amount;

      if (!map[item.productId]) {
        map[item.productId] = {
          productId: item.productId,
          productName: item.productName,
          category: item.product?.category?.name || '—',
          totalQty: 0,
          totalRevenue: 0,
        };
      }
      map[item.productId].totalQty += netQty;
      map[item.productId].totalRevenue += netRevenue;
    }

    const rows = Object.values(map);
    const byQty = [...rows].sort((a, b) => b.totalQty - a.totalQty);
    const byRevenue = [...rows].sort((a, b) => b.totalRevenue - a.totalRevenue);

    return { byQty, byRevenue, startDate: start, endDate: end };
  }

  // ── 3. Low Stock / Reorder Alert ─────────────────────────────────────────────

  async getLowStockAlerts(_query: ReportQueryDto) {
    const products = await this.prisma.product.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        brand: true,
        currentStock: true,
        reorderLevel: true,
        purchasePrice: true,
        sellingPrice: true,
        sellingUnit: true,
        category: { select: { name: true } },
      },
    });

    const lowStock = products
      .filter((p) => p.currentStock <= p.reorderLevel)
      .map((p) => ({
        ...p,
        category: p.category?.name || '—',
        deficit: Math.max(0, p.reorderLevel - p.currentStock),
        stockValue: p.currentStock * p.purchasePrice,
      }))
      .sort((a, b) => a.currentStock - b.currentStock);

    return { rows: lowStock, count: lowStock.length };
  }

  // ── 4. Profit Margin Report ──────────────────────────────────────────────────

  async getProfitMarginReport(query: ReportQueryDto) {
    const { start, end } = this.getDateRange(query);

    const items = await this.prisma.invoiceItem.findMany({
      where: {
        invoice: {
          date: { gte: start, lte: end },
          NOT: { notes: { startsWith: '[CANCELLED]' } },
        },
      },
      select: {
        productId: true,
        productName: true,
        qty: true,
        returnedQty: true,
        rate: true,
        amount: true,
        discount: true,
        gstRate: true,
        product: {
          select: {
            purchasePrice: true,
            categoryId: true,
            category: { select: { name: true } },
          },
        },
      },
    });

    // Per product
    const productMap: Record<string, {
      productId: string;
      productName: string;
      category: string;
      totalQty: number;
      totalRevenue: number;
      totalCost: number;
      totalDiscount: number;
      grossProfit: number;
      marginPct: number;
    }> = {};

    for (const item of items) {
      const returnedQty = item.returnedQty || 0;
      const netQty = Math.max(0, item.qty - returnedQty);
      if (netQty <= 0) continue;

      const purchasePrice = item.product?.purchasePrice ?? 0;
      const cost = netQty * purchasePrice;
      const gstMultiplier = 1 + (item.gstRate || 0) / 100;
      const netItemAmount = (netQty / item.qty) * item.amount;
      const preGstRevenue = netItemAmount / gstMultiplier;
      const grossProfit = preGstRevenue - cost;

      if (!productMap[item.productId]) {
        productMap[item.productId] = {
          productId: item.productId,
          productName: item.productName,
          category: item.product?.category?.name || '—',
          totalQty: 0,
          totalRevenue: 0,
          totalCost: 0,
          totalDiscount: 0,
          grossProfit: 0,
          marginPct: 0,
        };
      }
      productMap[item.productId].totalQty += netQty;
      productMap[item.productId].totalRevenue += preGstRevenue;
      productMap[item.productId].totalCost += cost;
      productMap[item.productId].totalDiscount += (netQty / item.qty) * item.discount;
      productMap[item.productId].grossProfit += grossProfit;
    }

    // Calculate margin %
    for (const p of Object.values(productMap)) {
      p.marginPct = p.totalRevenue > 0 ? (p.grossProfit / p.totalRevenue) * 100 : 0;
    }

    const productRows = Object.values(productMap).sort((a, b) => b.grossProfit - a.grossProfit);

    // Per category
    const categoryMap: Record<string, { category: string; totalRevenue: number; totalCost: number; grossProfit: number; marginPct: number }> = {};
    for (const p of productRows) {
      if (!categoryMap[p.category]) {
        categoryMap[p.category] = { category: p.category, totalRevenue: 0, totalCost: 0, grossProfit: 0, marginPct: 0 };
      }
      categoryMap[p.category].totalRevenue += p.totalRevenue;
      categoryMap[p.category].totalCost += p.totalCost;
      categoryMap[p.category].grossProfit += p.grossProfit;
    }
    for (const c of Object.values(categoryMap)) {
      c.marginPct = c.totalRevenue > 0 ? (c.grossProfit / c.totalRevenue) * 100 : 0;
    }

    const totalRevenue = productRows.reduce((s, p) => s + p.totalRevenue, 0);
    const totalCost = productRows.reduce((s, p) => s + p.totalCost, 0);
    const totalProfit = totalRevenue - totalCost;

    // Fetch operating expenses for net profit calculation
    const expenses = await this.prisma.expense.findMany({
      where: { date: { gte: start, lte: end } },
      select: { amount: true, category: true },
    });
    const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);
    const netProfit = totalProfit - totalExpenses;
    const netMarginPct = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

    return {
      productRows,
      categoryRows: Object.values(categoryMap),
      summary: {
        totalRevenue,
        totalCost,
        totalProfit, // Gross profit
        overallMarginPct: totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0,
        totalExpenses,
        netProfit,
        netMarginPct,
      },
      startDate: start,
      endDate: end,
    };
  }


  // ── 5. GST Tax Summary ───────────────────────────────────────────────────────

  async getGstSummary(query: ReportQueryDto) {
    const { start, end } = this.getDateRange(query);

    const invoices = await this.prisma.invoice.findMany({
      where: {
        date: { gte: start, lte: end },
        NOT: { notes: { startsWith: '[CANCELLED]' } },
      },
      select: {
        id: true,
        invoiceNo: true,
        date: true,
        subtotal: true,
        discountAmount: true,
        gstAmount: true,
        cgst: true,
        sgst: true,
        igst: true,
        total: true,
        customerGstin: true,
        items: {
          select: { gstRate: true, amount: true, qty: true, rate: true, discount: true, hsnCode: true },
        },
      },
    });

    // Group by GST slab
    const slabMap: Record<number, { gstRate: number; taxableAmount: number; cgst: number; sgst: number; igst: number; totalTax: number }> = {};
    let totalCgst = 0, totalSgst = 0, totalIgst = 0, totalGst = 0, totalTaxable = 0;

    for (const inv of invoices) {
      for (const item of inv.items) {
        const rate = item.gstRate || 0;
        const gstMul = 1 + rate / 100;
        const taxable = item.amount / gstMul;
        const itemGst = item.amount - taxable;
        const isIgst = inv.cgst === 0 && inv.igst > 0;
        const itemCgst = isIgst ? 0 : itemGst / 2;
        const itemSgst = isIgst ? 0 : itemGst / 2;
        const itemIgst = isIgst ? itemGst : 0;

        if (!slabMap[rate]) {
          slabMap[rate] = { gstRate: rate, taxableAmount: 0, cgst: 0, sgst: 0, igst: 0, totalTax: 0 };
        }
        slabMap[rate].taxableAmount += taxable;
        slabMap[rate].cgst += itemCgst;
        slabMap[rate].sgst += itemSgst;
        slabMap[rate].igst += itemIgst;
        slabMap[rate].totalTax += itemGst;
        totalCgst += itemCgst;
        totalSgst += itemSgst;
        totalIgst += itemIgst;
        totalGst += itemGst;
        totalTaxable += taxable;
      }
    }

    // Deduct returns (Credit Notes) from GST slabs
    const creditNotes = await this.prisma.creditNote.findMany({
      where: { date: { gte: start, lte: end } },
      include: { items: true },
    });

    for (const cn of creditNotes) {
      for (const item of cn.items) {
        const rate = item.gstRate || 0;
        const gstMul = 1 + rate / 100;
        const taxable = item.amount / gstMul;
        const itemGst = item.amount - taxable;
        const itemCgst = itemGst / 2;
        const itemSgst = itemGst / 2;

        if (!slabMap[rate]) {
          slabMap[rate] = { gstRate: rate, taxableAmount: 0, cgst: 0, sgst: 0, igst: 0, totalTax: 0 };
        }
        slabMap[rate].taxableAmount -= taxable;
        slabMap[rate].cgst -= itemCgst;
        slabMap[rate].sgst -= itemSgst;
        slabMap[rate].totalTax -= itemGst;
        totalCgst -= itemCgst;
        totalSgst -= itemSgst;
        totalGst -= itemGst;
        totalTaxable -= taxable;
      }
    }

    return {
      slabs: Object.values(slabMap).sort((a, b) => a.gstRate - b.gstRate),
      totals: { taxableAmount: totalTaxable, cgst: totalCgst, sgst: totalSgst, igst: totalIgst, totalGst },
      invoiceCount: invoices.length,
      startDate: start,
      endDate: end,
    };
  }

  // ── 6. Customer Outstanding Balance ─────────────────────────────────────────

  async getCustomerOutstandingReport(_query: ReportQueryDto) {
    const customers = await this.prisma.customer.findMany({
      where: { outstandingBalance: { gt: 0 } },
      select: {
        id: true,
        name: true,
        phone: true,
        gstin: true,
        outstandingBalance: true,
        creditLimit: true,
        invoices: {
          where: { paymentStatus: { not: 'PAID' } },
          select: { invoiceNo: true, date: true, total: true, amountPaid: true, paymentStatus: true },
          orderBy: { date: 'asc' },
        },
      },
      orderBy: { outstandingBalance: 'desc' },
    });

    const rows = customers.map((c) => ({
      id: c.id,
      name: c.name,
      phone: c.phone,
      gstin: c.gstin || '—',
      outstandingBalance: c.outstandingBalance,
      creditLimit: c.creditLimit ?? 0,
      creditUtilizationPct: c.creditLimit ? (c.outstandingBalance / c.creditLimit) * 100 : null,
      unpaidInvoices: c.invoices.map((inv) => ({
        invoiceNo: inv.invoiceNo,
        date: inv.date,
        total: inv.total,
        amountPaid: inv.amountPaid,
        balance: inv.total - inv.amountPaid,
        status: inv.paymentStatus,
      })),
    }));

    const totalOutstanding = rows.reduce((s, r) => s + r.outstandingBalance, 0);

    return { rows, totalOutstanding, count: rows.length };
  }

  // ── 7. Supplier Payable Report ───────────────────────────────────────────────

  async getSupplierPayableReport(_query: ReportQueryDto) {
    const suppliers = await this.prisma.supplier.findMany({
      where: { outstandingPayable: { gt: 0 } },
      select: {
        id: true,
        name: true,
        phone: true,
        gstin: true,
        outstandingPayable: true,
        purchases: {
          where: { paymentStatus: { not: 'PAID' } },
          select: { purchaseNo: true, date: true, total: true, amountPaid: true, paymentStatus: true },
          orderBy: { date: 'asc' },
        },
      },
      orderBy: { outstandingPayable: 'desc' },
    });

    const rows = suppliers.map((s) => ({
      id: s.id,
      name: s.name,
      phone: s.phone,
      gstin: s.gstin || '—',
      outstandingPayable: s.outstandingPayable,
      unpaidPurchases: s.purchases.map((p) => ({
        purchaseNo: p.purchaseNo,
        date: p.date,
        total: p.total,
        amountPaid: p.amountPaid,
        balance: p.total - p.amountPaid,
        status: p.paymentStatus,
      })),
    }));

    const totalPayable = rows.reduce((s, r) => s + r.outstandingPayable, 0);

    return { rows, totalPayable, count: rows.length };
  }

  // ── 8. Stock Valuation Report ────────────────────────────────────────────────

  async getStockValuationReport(_query: ReportQueryDto) {
    const products = await this.prisma.product.findMany({
      where: { isActive: true },
      select: {
        id: true,
        name: true,
        brand: true,
        currentStock: true,
        purchasePrice: true,
        sellingPrice: true,
        sellingUnit: true,
        gstRate: true,
        category: { select: { name: true } },
      },
      orderBy: { name: 'asc' },
    });

    const rows = products.map((p) => {
      const stockValue = p.currentStock * p.purchasePrice;
      const retailValue = p.currentStock * p.sellingPrice;
      const gstNumeric = GST_RATE_MAP[p.gstRate] || 0;
      return {
        id: p.id,
        name: p.name,
        brand: p.brand || '—',
        category: p.category?.name || '—',
        currentStock: p.currentStock,
        sellingUnit: p.sellingUnit,
        purchasePrice: p.purchasePrice,
        sellingPrice: p.sellingPrice,
        gstRate: gstNumeric,
        stockValue,
        retailValue,
        potentialProfit: retailValue - stockValue,
      };
    });

    const totals = rows.reduce(
      (acc, r) => ({
        stockValue: acc.stockValue + r.stockValue,
        retailValue: acc.retailValue + r.retailValue,
        potentialProfit: acc.potentialProfit + r.potentialProfit,
      }),
      { stockValue: 0, retailValue: 0, potentialProfit: 0 },
    );

    return { rows, totals, count: rows.length };
  }

  // ── 9. Net Profit Summary ───────────────────────────────────────────────────

  async getNetProfitSummary(query: ReportQueryDto) {
    const { start, end } = this.getDateRange(query);
    const profitReport = await this.getProfitMarginReport(query);
    const expenseSummary = await this.expensesService.getSummary(
      start.toISOString(),
      end.toISOString(),
    );

    const grossProfit = profitReport.summary.totalProfit;
    const totalRevenue = profitReport.summary.totalRevenue;
    const totalExpenses = expenseSummary.totalExpense;
    const netProfit = grossProfit - totalExpenses;
    const netMarginPct = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;

    return {
      startDate: start,
      endDate: end,
      totalRevenue,
      grossProfit,
      totalExpenses,
      netProfit,
      netMarginPct: Math.round(netMarginPct * 100) / 100,
      expensesByCategory: expenseSummary.byCategory,
    };
  }

  // ── 10. Credit Note Summary ─────────────────────────────────────────────────

  async getCreditNoteSummary(query: ReportQueryDto) {
    const { start, end } = this.getDateRange(query);

    const creditNotes = await this.prisma.creditNote.findMany({
      where: { date: { gte: start, lte: end } },
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        invoice: { select: { id: true, invoiceNo: true } },
        items: true,
      },
      orderBy: { date: 'desc' },
    });

    const totalSubtotal = creditNotes.reduce((sum, cn) => sum + cn.subtotal, 0);
    const totalGst = creditNotes.reduce((sum, cn) => sum + cn.gstAmount, 0);
    const totalCredit = creditNotes.reduce((sum, cn) => sum + cn.total, 0);

    return {
      creditNotes,
      summary: {
        count: creditNotes.length,
        totalSubtotal,
        totalGst,
        totalCredit,
      },
      startDate: start,
      endDate: end,
    };
  }

  // ── CSV Export Helpers ────────────────────────────────────────────────────────

  buildCsv(headers: string[], rows: Record<string, any>[]): string {
    const escape = (v: any) => {
      const s = v == null ? '' : String(v);
      return s.includes(',') || s.includes('"') || s.includes('\n')
        ? `"${s.replace(/"/g, '""')}"`
        : s;
    };
    const lines = [
      headers.join(','),
      ...rows.map((r) => headers.map((h) => escape(r[h])).join(',')),
    ];
    return lines.join('\r\n');
  }

  sendCsv(res: Response, filename: string, csv: string): void {
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }

  // ── PDF Export Helpers ────────────────────────────────────────────────────────

  async sendPdf(res: Response, title: string, buildFn: (doc: any) => void): Promise<void> {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const PDFDocument = require('pdfkit');
    const doc = new PDFDocument({ margin: 40, size: 'A4' });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${title.replace(/\s+/g, '_')}.pdf"`);
    doc.pipe(res);

    // Header
    doc.fontSize(16).font('Helvetica-Bold').text('MAHALAXMI ELECTRIC AND ELECTRONICS', { align: 'center' });
    doc.fontSize(9).font('Helvetica').text('13,14,Gajjar Chamber, Opp.Taluka panchayat, Detroj Road, Kadi, 381715', { align: 'center' });
    doc.fontSize(9).text('GSTIN: 24AGTPP7973N1Z8 | Phone: +91 97266 39036', { align: 'center' });
    doc.moveDown(0.5);
    doc.fontSize(13).font('Helvetica-Bold').text(title, { align: 'center' });
    doc.moveDown(0.5);
    doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke();
    doc.moveDown(0.5);

    buildFn(doc);

    doc.end();
  }
}
