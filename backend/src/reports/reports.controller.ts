import { Controller, Get, Query, Res, UseGuards } from '@nestjs/common';
import { Response } from 'express';
import { ReportsService } from './reports.service';
import { ReportQueryDto } from './dto/report-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  // ── 1. Sales Summary ─────────────────────────────────────────────────────────
  @Get('sales-summary')
  @Roles('ADMIN', 'ACCOUNTANT')
  async salesSummary(@Query() query: ReportQueryDto, @Res() res: Response) {
    const data = await this.reportsService.getSalesSummary(query);
    if (query.format === 'csv') {
      const headers = ['period', 'invoiceCount', 'subtotal', 'discountAmount', 'gstAmount', 'total', 'amountPaid', 'outstanding'];
      const csv = this.reportsService.buildCsv(headers, data.rows.map(r => ({
        period: r.period,
        invoiceCount: r.invoiceCount,
        subtotal: r.subtotal.toFixed(2),
        discountAmount: r.discountAmount.toFixed(2),
        gstAmount: r.gstAmount.toFixed(2),
        total: r.total.toFixed(2),
        amountPaid: r.amountPaid.toFixed(2),
        outstanding: r.outstanding.toFixed(2),
      })));
      return this.reportsService.sendCsv(res, 'sales_summary.csv', csv);
    }
    if (query.format === 'pdf') {
      return this.reportsService.sendPdf(res, 'Sales Summary Report', (doc) => {
        doc.fontSize(9).font('Helvetica').text(`Period: ${data.startDate.toLocaleDateString()} — ${data.endDate.toLocaleDateString()}  |  Grouped by: ${data.period}`);
        doc.moveDown(0.5);
        const col = [110, 75, 75, 75, 75, 75, 75, 75];
        const headers = ['Period', 'Bills', 'Subtotal', 'Discount', 'GST', 'Total', 'Paid', 'Outstanding'];
        let x = 40; const y = doc.y;
        doc.fontSize(8).font('Helvetica-Bold');
        headers.forEach((h, i) => { doc.text(h, x, y, { width: col[i], align: 'right' }); x += col[i]; });
        doc.moveDown(0.3); doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke(); doc.moveDown(0.3);
        doc.font('Helvetica').fontSize(7.5);
        for (const row of data.rows) {
          let rx = 40; const ry = doc.y;
          const vals = [row.period, row.invoiceCount, row.subtotal.toFixed(2), row.discountAmount.toFixed(2), row.gstAmount.toFixed(2), row.total.toFixed(2), row.amountPaid.toFixed(2), row.outstanding.toFixed(2)];
          vals.forEach((v, i) => { doc.text(String(v), rx, ry, { width: col[i], align: 'right' }); rx += col[i]; });
          doc.moveDown(0.3);
          if (doc.y > 750) { doc.addPage(); }
        }
        doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke(); doc.moveDown(0.3);
        doc.font('Helvetica-Bold').fontSize(8);
        const t = data.totals;
        let tx = 40; const ty = doc.y;
        [  'TOTAL', t.invoiceCount, t.subtotal.toFixed(2), t.discountAmount.toFixed(2), t.gstAmount.toFixed(2), t.total.toFixed(2), t.amountPaid.toFixed(2), t.outstanding.toFixed(2)].forEach((v, i) => {
          doc.text(String(v), tx, ty, { width: col[i], align: 'right' }); tx += col[i];
        });
      });
    }
    return res.json(data);
  }

  // ── 2. Best-Selling Products ─────────────────────────────────────────────────
  @Get('best-selling')
  @Roles('ADMIN', 'ACCOUNTANT')
  async bestSelling(@Query() query: ReportQueryDto, @Res() res: Response) {
    const data = await this.reportsService.getBestSellingProducts(query);
    if (query.format === 'csv') {
      const headers = ['rank', 'productName', 'category', 'totalQty', 'totalRevenue'];
      const csv = this.reportsService.buildCsv(headers, data.byRevenue.map((r, i) => ({
        rank: i + 1, productName: r.productName, category: r.category,
        totalQty: r.totalQty.toFixed(2), totalRevenue: r.totalRevenue.toFixed(2),
      })));
      return this.reportsService.sendCsv(res, 'best_selling_products.csv', csv);
    }
    if (query.format === 'pdf') {
      return this.reportsService.sendPdf(res, 'Best-Selling Products Report', (doc) => {
        doc.fontSize(9).text(`Date: ${data.startDate.toLocaleDateString()} — ${data.endDate.toLocaleDateString()}`);
        doc.moveDown(0.5);
        doc.fontSize(10).font('Helvetica-Bold').text('By Revenue');
        doc.moveDown(0.3);
        const col = [30, 200, 120, 80, 100];
        const headers = ['#', 'Product', 'Category', 'Qty Sold', 'Revenue (₹)'];
        let x = 40; const y = doc.y;
        doc.fontSize(8).font('Helvetica-Bold');
        headers.forEach((h, i) => { doc.text(h, x, y, { width: col[i], align: i === 0 ? 'left' : 'right' }); x += col[i]; });
        doc.moveDown(0.3); doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke(); doc.moveDown(0.3);
        doc.font('Helvetica').fontSize(7.5);
        data.byRevenue.slice(0, 30).forEach((row, i) => {
          let rx = 40; const ry = doc.y;
          [i + 1, row.productName, row.category, row.totalQty.toFixed(0), row.totalRevenue.toFixed(2)].forEach((v, j) => {
            doc.text(String(v), rx, ry, { width: col[j], align: j === 0 ? 'left' : 'right' }); rx += col[j];
          });
          doc.moveDown(0.3);
          if (doc.y > 750) { doc.addPage(); }
        });
      });
    }
    return res.json(data);
  }

  // ── 3. Low Stock Alerts ──────────────────────────────────────────────────────
  @Get('low-stock')
  @Roles('ADMIN', 'ACCOUNTANT', 'STAFF')
  async lowStock(@Query() query: ReportQueryDto, @Res() res: Response) {
    const data = await this.reportsService.getLowStockAlerts(query);
    if (query.format === 'csv') {
      const headers = ['name', 'category', 'brand', 'currentStock', 'reorderLevel', 'deficit', 'sellingUnit', 'purchasePrice', 'stockValue'];
      const csv = this.reportsService.buildCsv(headers, data.rows.map(r => ({
        ...r, currentStock: r.currentStock.toFixed(2), reorderLevel: r.reorderLevel.toFixed(2),
        deficit: r.deficit.toFixed(2), purchasePrice: r.purchasePrice.toFixed(2), stockValue: r.stockValue.toFixed(2),
      })));
      return this.reportsService.sendCsv(res, 'low_stock_alerts.csv', csv);
    }
    if (query.format === 'pdf') {
      return this.reportsService.sendPdf(res, 'Low Stock / Reorder Alert Report', (doc) => {
        doc.fontSize(9).text(`Total products needing restock: ${data.count}`);
        doc.moveDown(0.5);
        const col = [180, 100, 70, 80, 80];
        const headers = ['Product', 'Category', 'Stock', 'Reorder Lvl', 'Deficit'];
        let x = 40; const y = doc.y;
        doc.fontSize(8).font('Helvetica-Bold');
        headers.forEach((h, i) => { doc.text(h, x, y, { width: col[i], align: 'left' }); x += col[i]; });
        doc.moveDown(0.3); doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke(); doc.moveDown(0.3);
        doc.font('Helvetica').fontSize(7.5);
        for (const row of data.rows) {
          let rx = 40; const ry = doc.y;
          [row.name, row.category, `${row.currentStock} ${row.sellingUnit}`, `${row.reorderLevel} ${row.sellingUnit}`, `${row.deficit} ${row.sellingUnit}`].forEach((v, i) => {
            doc.text(String(v), rx, ry, { width: col[i], align: 'left' }); rx += col[i];
          });
          doc.moveDown(0.3);
          if (doc.y > 750) { doc.addPage(); }
        }
      });
    }
    return res.json(data);
  }

  // ── 4. Profit Margin Report ──────────────────────────────────────────────────
  @Get('profit-margin')
  @Roles('ADMIN', 'ACCOUNTANT')
  async profitMargin(@Query() query: ReportQueryDto, @Res() res: Response) {
    const data = await this.reportsService.getProfitMarginReport(query);
    if (query.format === 'csv') {
      const headers = ['productName', 'category', 'totalQty', 'totalRevenue', 'totalCost', 'grossProfit', 'marginPct'];
      const csv = this.reportsService.buildCsv(headers, data.productRows.map(r => ({
        productName: r.productName, category: r.category,
        totalQty: r.totalQty.toFixed(2), totalRevenue: r.totalRevenue.toFixed(2),
        totalCost: r.totalCost.toFixed(2), grossProfit: r.grossProfit.toFixed(2),
        marginPct: r.marginPct.toFixed(1) + '%',
      })));
      return this.reportsService.sendCsv(res, 'profit_margin.csv', csv);
    }
    if (query.format === 'pdf') {
      return this.reportsService.sendPdf(res, 'Profit Margin Report', (doc) => {
        const s = data.summary;
        doc.fontSize(9).text(`Date: ${data.startDate.toLocaleDateString()} — ${data.endDate.toLocaleDateString()}`);
        doc.fontSize(9).font('Helvetica-Bold').text(`Total Revenue: ₹${s.totalRevenue.toFixed(2)}   Cost: ₹${s.totalCost.toFixed(2)}   Gross Profit: ₹${s.totalProfit.toFixed(2)}   Margin: ${s.overallMarginPct.toFixed(1)}%`);
        doc.moveDown(0.5);
        const col = [180, 100, 65, 70, 65, 60];
        const headers = ['Product', 'Category', 'Revenue', 'Cost', 'Profit', 'Margin%'];
        let x = 40; const y = doc.y;
        doc.fontSize(8).font('Helvetica-Bold');
        headers.forEach((h, i) => { doc.text(h, x, y, { width: col[i], align: 'right' }); x += col[i]; });
        doc.moveDown(0.3); doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke(); doc.moveDown(0.3);
        doc.font('Helvetica').fontSize(7.5);
        for (const row of data.productRows.slice(0, 50)) {
          let rx = 40; const ry = doc.y;
          [row.productName, row.category, row.totalRevenue.toFixed(2), row.totalCost.toFixed(2), row.grossProfit.toFixed(2), row.marginPct.toFixed(1) + '%'].forEach((v, i) => {
            doc.text(String(v), rx, ry, { width: col[i], align: 'right' }); rx += col[i];
          });
          doc.moveDown(0.3);
          if (doc.y > 750) { doc.addPage(); }
        }
      });
    }
    return res.json(data);
  }

  // ── 5. GST Summary ───────────────────────────────────────────────────────────
  @Get('gst-summary')
  @Roles('ADMIN', 'ACCOUNTANT')
  async gstSummary(@Query() query: ReportQueryDto, @Res() res: Response) {
    const data = await this.reportsService.getGstSummary(query);
    if (query.format === 'csv') {
      const headers = ['gstRate', 'taxableAmount', 'cgst', 'sgst', 'igst', 'totalTax'];
      const csv = this.reportsService.buildCsv(headers, data.slabs.map(r => ({
        gstRate: r.gstRate + '%', taxableAmount: r.taxableAmount.toFixed(2),
        cgst: r.cgst.toFixed(2), sgst: r.sgst.toFixed(2), igst: r.igst.toFixed(2), totalTax: r.totalTax.toFixed(2),
      })));
      return this.reportsService.sendCsv(res, 'gst_summary.csv', csv);
    }
    if (query.format === 'pdf') {
      return this.reportsService.sendPdf(res, 'GST Tax Summary Report', (doc) => {
        doc.fontSize(9).text(`Date: ${data.startDate.toLocaleDateString()} — ${data.endDate.toLocaleDateString()}  |  Total Invoices: ${data.invoiceCount}`);
        doc.moveDown(0.5);
        const col = [80, 100, 90, 90, 90, 95];
        const headers = ['GST Rate', 'Taxable Amt', 'CGST', 'SGST', 'IGST', 'Total Tax'];
        let x = 40; const y = doc.y;
        doc.fontSize(8).font('Helvetica-Bold');
        headers.forEach((h, i) => { doc.text(h, x, y, { width: col[i], align: 'right' }); x += col[i]; });
        doc.moveDown(0.3); doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke(); doc.moveDown(0.3);
        doc.font('Helvetica').fontSize(8);
        for (const slab of data.slabs) {
          let rx = 40; const ry = doc.y;
          [slab.gstRate + '%', slab.taxableAmount.toFixed(2), slab.cgst.toFixed(2), slab.sgst.toFixed(2), slab.igst.toFixed(2), slab.totalTax.toFixed(2)].forEach((v, i) => {
            doc.text(String(v), rx, ry, { width: col[i], align: 'right' }); rx += col[i];
          });
          doc.moveDown(0.4);
        }
        doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke(); doc.moveDown(0.3);
        doc.font('Helvetica-Bold');
        const t = data.totals; let tx = 40; const ty = doc.y;
        ['TOTAL', t.taxableAmount.toFixed(2), t.cgst.toFixed(2), t.sgst.toFixed(2), t.igst.toFixed(2), t.totalGst.toFixed(2)].forEach((v, i) => {
          doc.text(String(v), tx, ty, { width: col[i], align: 'right' }); tx += col[i];
        });
      });
    }
    return res.json(data);
  }

  // ── 6. Customer Outstanding ──────────────────────────────────────────────────
  @Get('customer-outstanding')
  @Roles('ADMIN', 'ACCOUNTANT')
  async customerOutstanding(@Query() query: ReportQueryDto, @Res() res: Response) {
    const data = await this.reportsService.getCustomerOutstandingReport(query);
    if (query.format === 'csv') {
      const headers = ['name', 'phone', 'gstin', 'outstandingBalance', 'creditLimit', 'creditUtilizationPct'];
      const csv = this.reportsService.buildCsv(headers, data.rows.map(r => ({
        name: r.name, phone: r.phone, gstin: r.gstin,
        outstandingBalance: r.outstandingBalance.toFixed(2),
        creditLimit: r.creditLimit.toFixed(2),
        creditUtilizationPct: r.creditUtilizationPct != null ? r.creditUtilizationPct.toFixed(1) + '%' : '—',
      })));
      return this.reportsService.sendCsv(res, 'customer_outstanding.csv', csv);
    }
    if (query.format === 'pdf') {
      return this.reportsService.sendPdf(res, 'Customer Outstanding Balance Report', (doc) => {
        doc.fontSize(9).text(`Total Outstanding: ₹${data.totalOutstanding.toFixed(2)}  |  Customers: ${data.count}`);
        doc.moveDown(0.5);
        const col = [160, 100, 110, 90, 80];
        const headers = ['Customer', 'Phone', 'GSTIN', 'Outstanding', 'Credit Limit'];
        let x = 40; const y = doc.y;
        doc.fontSize(8).font('Helvetica-Bold');
        headers.forEach((h, i) => { doc.text(h, x, y, { width: col[i], align: 'left' }); x += col[i]; });
        doc.moveDown(0.3); doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke(); doc.moveDown(0.3);
        doc.font('Helvetica').fontSize(8);
        for (const row of data.rows) {
          let rx = 40; const ry = doc.y;
          [row.name, row.phone, row.gstin, `₹${row.outstandingBalance.toFixed(2)}`, row.creditLimit > 0 ? `₹${row.creditLimit.toFixed(2)}` : '—'].forEach((v, i) => {
            doc.text(String(v), rx, ry, { width: col[i], align: 'left' }); rx += col[i];
          });
          doc.moveDown(0.4);
          if (doc.y > 750) { doc.addPage(); }
        }
      });
    }
    return res.json(data);
  }

  // ── 7. Supplier Payable ──────────────────────────────────────────────────────
  @Get('supplier-payable')
  @Roles('ADMIN', 'ACCOUNTANT')
  async supplierPayable(@Query() query: ReportQueryDto, @Res() res: Response) {
    const data = await this.reportsService.getSupplierPayableReport(query);
    if (query.format === 'csv') {
      const headers = ['name', 'phone', 'gstin', 'outstandingPayable'];
      const csv = this.reportsService.buildCsv(headers, data.rows.map(r => ({
        name: r.name, phone: r.phone, gstin: r.gstin, outstandingPayable: r.outstandingPayable.toFixed(2),
      })));
      return this.reportsService.sendCsv(res, 'supplier_payable.csv', csv);
    }
    if (query.format === 'pdf') {
      return this.reportsService.sendPdf(res, 'Supplier Payable Report', (doc) => {
        doc.fontSize(9).text(`Total Payable: ₹${data.totalPayable.toFixed(2)}  |  Suppliers: ${data.count}`);
        doc.moveDown(0.5);
        const col = [180, 110, 140, 110];
        const headers = ['Supplier', 'Phone', 'GSTIN', 'Outstanding Payable'];
        let x = 40; const y = doc.y;
        doc.fontSize(8).font('Helvetica-Bold');
        headers.forEach((h, i) => { doc.text(h, x, y, { width: col[i], align: 'left' }); x += col[i]; });
        doc.moveDown(0.3); doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke(); doc.moveDown(0.3);
        doc.font('Helvetica').fontSize(8);
        for (const row of data.rows) {
          let rx = 40; const ry = doc.y;
          [row.name, row.phone, row.gstin, `₹${row.outstandingPayable.toFixed(2)}`].forEach((v, i) => {
            doc.text(String(v), rx, ry, { width: col[i], align: 'left' }); rx += col[i];
          });
          doc.moveDown(0.4);
          if (doc.y > 750) { doc.addPage(); }
        }
      });
    }
    return res.json(data);
  }

  // ── 8. Stock Valuation ───────────────────────────────────────────────────────
  @Get('stock-valuation')
  @Roles('ADMIN', 'ACCOUNTANT')
  async stockValuation(@Query() query: ReportQueryDto, @Res() res: Response) {
    const data = await this.reportsService.getStockValuationReport(query);
    if (query.format === 'csv') {
      const headers = ['name', 'brand', 'category', 'currentStock', 'sellingUnit', 'purchasePrice', 'sellingPrice', 'gstRate', 'stockValue', 'retailValue', 'potentialProfit'];
      const csv = this.reportsService.buildCsv(headers, data.rows.map(r => ({
        ...r, currentStock: r.currentStock.toFixed(2), purchasePrice: r.purchasePrice.toFixed(2),
        sellingPrice: r.sellingPrice.toFixed(2), gstRate: r.gstRate + '%',
        stockValue: r.stockValue.toFixed(2), retailValue: r.retailValue.toFixed(2), potentialProfit: r.potentialProfit.toFixed(2),
      })));
      return this.reportsService.sendCsv(res, 'stock_valuation.csv', csv);
    }
    if (query.format === 'pdf') {
      return this.reportsService.sendPdf(res, 'Stock Valuation Report', (doc) => {
        const t = data.totals;
        doc.fontSize(9).font('Helvetica-Bold').text(`Total Stock Value (Purchase): ₹${t.stockValue.toFixed(2)}  |  Retail Value: ₹${t.retailValue.toFixed(2)}  |  Potential Profit: ₹${t.potentialProfit.toFixed(2)}`);
        doc.moveDown(0.5);
        const col = [160, 70, 50, 65, 65, 90];
        const headers = ['Product', 'Category', 'Stock', 'Buy Price', 'MRP', 'Stock Value'];
        let x = 40; const y = doc.y;
        doc.fontSize(8).font('Helvetica-Bold');
        headers.forEach((h, i) => { doc.text(h, x, y, { width: col[i], align: 'right' }); x += col[i]; });
        doc.moveDown(0.3); doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke(); doc.moveDown(0.3);
        doc.font('Helvetica').fontSize(7.5);
        for (const row of data.rows) {
          let rx = 40; const ry = doc.y;
          [row.name, row.category, `${row.currentStock} ${row.sellingUnit}`, row.purchasePrice.toFixed(2), row.sellingPrice.toFixed(2), row.stockValue.toFixed(2)].forEach((v, i) => {
            doc.text(String(v), rx, ry, { width: col[i], align: 'right' }); rx += col[i];
          });
          doc.moveDown(0.3);
          if (doc.y > 750) { doc.addPage(); }
        }
        doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke(); doc.moveDown(0.3);
        doc.font('Helvetica-Bold').fontSize(8);
        let tx = 40; const ty = doc.y;
        ['TOTAL', '', '', '', '', t.stockValue.toFixed(2)].forEach((v, i) => {
          doc.text(String(v), tx, ty, { width: col[i], align: 'right' }); tx += col[i];
        });
      });
    }
    return res.json(data);
  }

  // ── 9. Net Profit Summary ───────────────────────────────────────────────────
  @Get('net-profit')
  @Roles('ADMIN', 'ACCOUNTANT')
  async netProfitSummary(@Query() query: ReportQueryDto, @Res() res: Response) {
    const data = await this.reportsService.getNetProfitSummary(query);
    if (query.format === 'csv') {
      const headers = ['metric', 'amount'];
      const rows = [
        { metric: 'Total Revenue', amount: data.totalRevenue.toFixed(2) },
        { metric: 'Gross Profit', amount: data.grossProfit.toFixed(2) },
        { metric: 'Total Expenses', amount: data.totalExpenses.toFixed(2) },
        { metric: 'Net Profit', amount: data.netProfit.toFixed(2) },
        { metric: 'Net Margin (%)', amount: data.netMarginPct.toFixed(2) + '%' },
      ];
      const csv = this.reportsService.buildCsv(headers, rows);
      return this.reportsService.sendCsv(res, 'net_profit_summary.csv', csv);
    }
    return res.json(data);
  }

  // ── 10. Credit Notes Summary ─────────────────────────────────────────────────
  @Get('credit-notes')
  @Roles('ADMIN', 'ACCOUNTANT')
  async creditNotesSummary(@Query() query: ReportQueryDto, @Res() res: Response) {
    const data = await this.reportsService.getCreditNoteSummary(query);
    if (query.format === 'csv') {
      const headers = ['creditNoteNo', 'date', 'invoiceNo', 'customer', 'subtotal', 'gstAmount', 'total', 'refundMode'];
      const rows = data.creditNotes.map((cn) => ({
        creditNoteNo: cn.creditNoteNo,
        date: new Date(cn.date).toISOString().split('T')[0],
        invoiceNo: cn.invoice?.invoiceNo || '—',
        customer: cn.customer?.name || 'Walk-in',
        subtotal: cn.subtotal.toFixed(2),
        gstAmount: cn.gstAmount.toFixed(2),
        total: cn.total.toFixed(2),
        refundMode: cn.refundMode,
      }));
      const csv = this.reportsService.buildCsv(headers, rows);
      return this.reportsService.sendCsv(res, 'credit_notes_report.csv', csv);
    }
    return res.json(data);
  }
}
