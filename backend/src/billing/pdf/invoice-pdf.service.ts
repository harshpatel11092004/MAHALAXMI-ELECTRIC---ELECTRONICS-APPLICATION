import { Injectable } from '@nestjs/common';
import { Response } from 'express';

const PDFDocument = require('pdfkit');

// ─── Types ────────────────────────────────────────────────────────────────────

export interface InvoicePdfData {
  invoiceNo: string;
  invoiceType?: 'TAX_INVOICE' | 'BILL_OF_SUPPLY';
  date: Date;
  shopName: string;
  shopAddress: string;       // multi-line, use \n
  shopGstin: string;
  shopPhone: string;
  shopState: string;
  shopStateCode: string;     // e.g. '27'
  shopPan: string;
  shopEmail?: string;
  shopBankName?: string;
  shopBankAccount?: string;
  shopBankIfsc?: string;
  shopBankBranch?: string;
  customerName: string;
  customerAddress?: string;
  customerPhone?: string;
  customerGstin?: string;
  customerState?: string;
  customerStateCode?: string;
  isInterState: boolean;
  paymentMode: string;
  items: {
    name: string;
    hsnCode?: string;
    qty: number;
    unit: string;
    rate: number;            // ex-GST rate per unit
    gstRate: number;         // e.g. 18
    discountPct: number;     // percentage e.g. 15.254
    taxableAmount: number;   // qty * rate - discount
    amount: number;          // taxable + gst
  }[];
  subtotal: number;          // sum of taxable amounts
  discountAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  gstAmount: number;
  total: number;             // before round-off
  roundOff: number;          // e.g. -0.02
  grandTotal: number;        // total + roundOff
  notes?: string;
}

// ─── Indian number-to-words ───────────────────────────────────────────────────

const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
  'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
  'Seventeen', 'Eighteen', 'Nineteen'];
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function belowThousand(n: number): string {
  if (n === 0) return '';
  if (n < 20) return ones[n] + ' ';
  if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '') + ' ';
  return ones[Math.floor(n / 100)] + ' Hundred ' + belowThousand(n % 100);
}

function convertIntegerWords(n: number): string {
  if (n === 0) return '';
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const rest = n % 1000;
  let words = '';
  if (crore) words += belowThousand(crore) + 'Crore ';
  if (lakh) words += belowThousand(lakh) + 'Lakh ';
  if (thousand) words += belowThousand(thousand) + 'Thousand ';
  if (rest) words += belowThousand(rest);
  return words.trim();
}

export function numberToWords(amount: number): string {
  const rupees = Math.floor(amount);
  const paise = Math.round((amount - rupees) * 100);
  if (rupees === 0 && paise === 0) return 'Zero Only';
  
  const rupeesWords = convertIntegerWords(rupees);
  const paiseWords = paise > 0 ? convertIntegerWords(paise) : '';

  if (rupeesWords && paiseWords) {
    return `Indian Rupees ${rupeesWords} and ${paiseWords} Paise Only`;
  } else if (rupeesWords) {
    return `Indian Rupees ${rupeesWords} Only`;
  } else {
    return `Indian Rupees ${paiseWords} Paise Only`;
  }
}

// ─── Drawing helpers ──────────────────────────────────────────────────────────

function cell(
  doc: any,
  x: number, y: number, w: number, h: number,
  text: string,
  opts: {
    bold?: boolean;
    fontSize?: number;
    align?: 'left' | 'right' | 'center';
    valign?: 'top' | 'middle';
    color?: string;
    bgColor?: string;
    paddingH?: number;
    paddingV?: number;
    border?: boolean;
    italic?: boolean;
  } = {},
) {
  const {
    bold = false, italic = false, fontSize = 8,
    align = 'left', valign = 'top',
    color = '#000000', bgColor,
    paddingH = 3, paddingV = 2,
    border = true,
  } = opts;

  if (bgColor) {
    doc.rect(x, y, w, h).fill(bgColor);
    doc.fillColor(color);
  }
  if (border) {
    doc.rect(x, y, w, h).stroke('#000000');
  }

  const font = bold ? 'Helvetica-Bold' : italic ? 'Helvetica-Oblique' : 'Helvetica';
  doc.font(font).fontSize(fontSize).fillColor(color);

  const textH = fontSize * 1.2;
  const ty = valign === 'middle' ? y + (h - textH) / 2 : y + paddingV;

  doc.text(text, x + paddingH, ty, {
    width: w - paddingH * 2,
    align,
    lineBreak: false,
    ellipsis: true,
  });
}

function hline(doc: any, x: number, y: number, w: number) {
  doc.moveTo(x, y).lineTo(x + w, y).strokeColor('#000000').lineWidth(0.5).stroke();
}

function vline(doc: any, x: number, y: number, h: number) {
  doc.moveTo(x, y).lineTo(x, y + h).strokeColor('#000000').lineWidth(0.5).stroke();
}

// ─── Service ──────────────────────────────────────────────────────────────────

@Injectable()
export class InvoicePdfService {
  /**
   * Generate a traditional Indian B2B Tax Invoice (matches reference format)
   * and pipe it directly to the HTTP Response stream.
   */
  async generateAndStream(data: InvoicePdfData, res: Response): Promise<void> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: 0,
        info: {
          Title: `Tax Invoice ${data.invoiceNo}`,
          Author: data.shopName,
        },
      });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `inline; filename="invoice-${data.invoiceNo}.pdf"`,
      );

      doc.pipe(res);
      doc.on('end', resolve);
      doc.on('error', reject);

      this.drawInvoice(doc, data);

      doc.end();
    });
  }

  /** Returns a Buffer (for WhatsApp / email attachment). */
  async generateBuffer(data: InvoicePdfData): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 0 });
      const chunks: Buffer[] = [];
      doc.on('data', (c: Buffer) => chunks.push(c));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
      this.drawInvoice(doc, data);
      doc.end();
    });
  }

  /**
   * Generate a compact thermal-style receipt (for 80mm thermal printers) and stream to HTTP response.
   */
  async generateThermalAndStream(data: InvoicePdfData, res: Response): Promise<void> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: [226, 900], margin: 10 });

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader(
        'Content-Disposition',
        `inline; filename="receipt-${data.invoiceNo}.pdf"`,
      );

      doc.pipe(res);
      doc.on('end', resolve);
      doc.on('error', reject);

      const w = 206;
      let y = 10;

      const center = (text: string, fontSize: number, bold = false) => {
        doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(fontSize).fillColor('#000000');
        const h = doc.heightOfString(text, { width: w, align: 'center' });
        doc.text(text, 10, y, { width: w, align: 'center' });
        y += h + 2;
      };

      // Header shop details
      center(data.shopName, 10, true);
      center(data.shopAddress.replace(/\n/g, ', '), 7);
      center(`GSTIN: ${data.shopGstin}`, 7);
      center(`Ph: ${data.shopPhone}`, 7);
      y += 2;
      doc.moveTo(10, y).lineTo(216, y).strokeColor('#000').lineWidth(0.5).stroke(); y += 4;

      // Invoice Title (Bill of Supply vs Tax Invoice)
      const isBOS = data.invoiceType === 'BILL_OF_SUPPLY';
      const receiptTitle = isBOS
        ? 'BILL OF SUPPLY (EXEMPT)'
        : data.customerGstin
        ? 'TAX INVOICE (B2B)'
        : 'RETAIL RECEIPT (B2C)';

      center(receiptTitle, 8, true);
      doc.moveTo(10, y).lineTo(216, y).strokeColor('#000').lineWidth(0.5).stroke(); y += 4;

      // Meta info
      doc.font('Helvetica').fontSize(7).fillColor('#000');
      doc.text(`Invoice: ${data.invoiceNo}`, 10, y); y += 9;
      doc.text(`Date: ${new Date(data.date).toLocaleString('en-IN')}`, 10, y); y += 9;
      doc.text(`Customer: ${data.customerName}`, 10, y); y += 9;
      doc.text(`Payment: ${data.paymentMode}`, 10, y); y += 9;

      doc.moveTo(10, y).lineTo(216, y).strokeColor('#000').lineWidth(0.5).stroke(); y += 4;
      doc.font('Helvetica-Bold').fontSize(7).text('Item', 10, y).text('Qty', 120, y).text('Amt', 165, y, { width: 45, align: 'right' });
      y += 9;
      doc.moveTo(10, y).lineTo(216, y).strokeColor('#000').lineWidth(0.5).stroke(); y += 3;

      // Line items with dynamic height calculation to avoid text overlap
      for (const item of data.items) {
        doc.font('Helvetica').fontSize(7).fillColor('#000');
        const nameH = doc.heightOfString(item.name, { width: 108 });
        doc.text(item.name, 10, y, { width: 108 });
        doc.text(`${item.qty} ${item.unit}`, 120, y);
        doc.text(`Rs. ${item.amount.toFixed(2)}`, 165, y, { width: 45, align: 'right' });
        y += Math.max(11, nameH + 2);
      }

      doc.moveTo(10, y).lineTo(216, y).strokeColor('#000').lineWidth(0.5).stroke(); y += 4;

      const totalLine = (lbl: string, val: string, bold = false) => {
        doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(bold ? 8 : 7).fillColor('#000');
        doc.text(lbl, 10, y, { width: 120 });
        doc.text(val, 120, y, { width: 90, align: 'right' });
        y += 10;
      };

      totalLine('Subtotal', `Rs. ${data.subtotal.toFixed(2)}`);
      if (data.discountAmount > 0) totalLine('Discount', `-Rs. ${data.discountAmount.toFixed(2)}`);
      if (!isBOS) {
        if (data.isInterState) totalLine('IGST', `Rs. ${data.igst.toFixed(2)}`);
        else { totalLine('CGST', `Rs. ${data.cgst.toFixed(2)}`); totalLine('SGST', `Rs. ${data.sgst.toFixed(2)}`); }
      }
      if (data.roundOff !== 0) totalLine('Round Off', `Rs. ${data.roundOff.toFixed(2)}`);
      doc.moveTo(10, y).lineTo(216, y).strokeColor('#000').lineWidth(0.5).stroke(); y += 4;
      totalLine('TOTAL', `Rs. ${data.grandTotal.toFixed(2)}`, true);
      doc.moveTo(10, y).lineTo(216, y).strokeColor('#000').lineWidth(1).stroke(); y += 6;

      center('Thank you! Visit again.', 7, true);

      doc.end();
    });
  }

  // ─── Main drawing routine ──────────────────────────────────────────────────

  private drawInvoice(doc: any, data: InvoicePdfData) {
    const ML = 20;   // margin left
    const MT = 20;   // margin top
    const PW = 555;  // page content width (A4=595 - 2*20)
    const BLACK = '#000000';
    const GRAY = '#444444';
    const LIGHT = '#f5f5f5';

    let y = MT;

    // ══════════════════════════════════════════════════════════════════════════
    // SECTION 1 — Title row
    // ══════════════════════════════════════════════════════════════════════════
    const isBOS = data.invoiceType === 'BILL_OF_SUPPLY';
    const titleH = 20;
    doc.rect(ML, y, PW, titleH).stroke(BLACK);

    doc.font('Helvetica-Bold').fontSize(13).fillColor(BLACK)
      .text(isBOS ? 'BILL OF SUPPLY' : 'Tax Invoice', ML, y + 3, { width: PW, align: 'center' });

    doc.font('Helvetica').fontSize(7).fillColor(GRAY)
      .text(isBOS ? 'Original Copy' : '(ORIGINAL FOR RECIPIENT)', ML + PW - 140, y + 7, { width: 135, align: 'right' });

    y += titleH;

    // ══════════════════════════════════════════════════════════════════════════
    // SECTION 2 — Seller (left) + Invoice Meta (right)
    // ══════════════════════════════════════════════════════════════════════════
    const sellerW = Math.floor(PW * 0.5);
    const metaW = PW - sellerW;
    const metaX = ML + sellerW;

    // — Seller block —
    const sellerH = 120;
    doc.rect(ML, y, sellerW, sellerH).stroke(BLACK);

    let sy = y + 4;
    doc.font('Helvetica-Bold').fontSize(9.5).fillColor(BLACK)
      .text(data.shopName, ML + 4, sy, { width: sellerW - 8 });
    sy += 14;

    const addrLines = data.shopAddress.split('\n');
    doc.font('Helvetica').fontSize(7.5).fillColor(BLACK);
    for (const line of addrLines) {
      doc.text(line, ML + 4, sy, { width: sellerW - 8 });
      sy += 10;
    }
    sy += 2;
    doc.font('Helvetica').fontSize(7.5)
      .text(`GSTIN/UIN : ${data.shopGstin}`, ML + 4, sy, { width: sellerW - 8 });
    sy += 10;
    doc.text(`State Name : ${data.shopState},  Code : ${data.shopStateCode}`, ML + 4, sy, { width: sellerW - 8 });
    sy += 10;
    if (data.shopEmail) {
      doc.text(`E-Mail : ${data.shopEmail}`, ML + 4, sy, { width: sellerW - 8 });
    }

    // — Meta grid (right column) —
    // Row definitions: [label, value, labelW as fraction of metaW]
    const metaRows: [string, string][] = [
      ['Invoice No.', data.invoiceNo],
      ['Dated', new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(data.date)],
      ['Delivery Note', ''],
      ['Mode/Terms of Payment', data.paymentMode],
      ["Supplier's Ref.", ''],
      ['Other Reference(s)', ''],
      ["Buyer's Order No.", ''],
      ['Dated', ''],
      ['Despatch Document No.', ''],
      ['Delivery Note Date', ''],
      ['Despatched through', ''],
      ['Destination', data.customerState ? `@ ${data.customerState.toUpperCase()},` : ''],
      ['Terms of Delivery', ''],
    ];

    // Draw as paired rows (label | value) stacked
    const metaRowH = sellerH / metaRows.length;
    const labelFrac = 0.5;
    const mLabelW = Math.floor(metaW * labelFrac);
    const mValueW = metaW - mLabelW;

    for (let i = 0; i < metaRows.length; i++) {
      const [lbl, val] = metaRows[i];
      const ry = y + i * metaRowH;
      // label cell
      doc.rect(metaX, ry, mLabelW, metaRowH).stroke(BLACK);
      doc.font('Helvetica').fontSize(6.5).fillColor(GRAY)
        .text(lbl, metaX + 2, ry + 2, { width: mLabelW - 4, lineBreak: false });
      // value cell
      doc.rect(metaX + mLabelW, ry, mValueW, metaRowH).stroke(BLACK);
      if (val) {
        const isInvoiceNo = i === 0;
        doc.font(isInvoiceNo ? 'Helvetica-Bold' : 'Helvetica').fontSize(isInvoiceNo ? 8 : 7).fillColor(BLACK)
          .text(val, metaX + mLabelW + 2, ry + 2, { width: mValueW - 4, lineBreak: false });
      }
    }

    y += sellerH;

    // ══════════════════════════════════════════════════════════════════════════
    // SECTION 3 — Buyer block
    // ══════════════════════════════════════════════════════════════════════════
    const buyerH = 80;
    doc.rect(ML, y, PW, buyerH).stroke(BLACK);

    doc.font('Helvetica').fontSize(7).fillColor(GRAY)
      .text('Buyer', ML + 3, y + 3, { lineBreak: false });

    let by = y + 13;
    doc.font('Helvetica-Bold').fontSize(9).fillColor(BLACK)
      .text(data.customerName, ML + 4, by, { width: PW / 2 - 8 });
    by += 13;
    doc.font('Helvetica').fontSize(7.5).fillColor(BLACK);
    if (data.customerAddress) {
      const buyerAddrLines = data.customerAddress.split('\n');
      for (const l of buyerAddrLines) {
        doc.text(l, ML + 4, by, { width: PW / 2 - 8 }); by += 10;
      }
    }
    if (data.customerPhone) {
      doc.text(`Mo.No.${data.customerPhone}`, ML + 4, by, { width: PW / 2 - 8 }); by += 10;
    }
    if (data.customerGstin) {
      doc.text(`GSTIN/UIN : ${data.customerGstin}`, ML + 4, by, { width: PW / 2 - 8 }); by += 10;
    }
    if (data.customerState) {
      doc.text(`State Name : ${data.customerState},  Code : ${data.customerStateCode || ''}`, ML + 4, by, { width: PW / 2 - 8 });
    }

    y += buyerH;

    // ══════════════════════════════════════════════════════════════════════════
    // SECTION 4 — Items Table
    // ══════════════════════════════════════════════════════════════════════════

    // Column layout (widths sum to PW)
    const C = {
      slno:   { x: ML,           w: 22  },
      desc:   { x: ML + 22,      w: 145 },
      hsn:    { x: ML + 167,     w: 52  },
      gstR:   { x: ML + 219,     w: 32  },
      qty:    { x: ML + 251,     w: 52  },
      rate:   { x: ML + 303,     w: 52  },
      per:    { x: ML + 355,     w: 30  },
      disc:   { x: ML + 385,     w: 40  },
      amount: { x: ML + 425,     w: PW - 425 + ML - ML }, // remainder
    };
    // fix amount width
    C.amount.w = ML + PW - C.amount.x;

    const tblHdrH = 26;
    const HEADER_BG = '#e8e8e8';

    // Header row
    doc.rect(ML, y, PW, tblHdrH).fill(HEADER_BG).stroke(BLACK);

    const tblHeaders: [keyof typeof C, string, 'left' | 'right' | 'center'][] = [
      ['slno',   'Sl\nNo.',      'center'],
      ['desc',   'Description of\nGoods', 'center'],
      ['hsn',    'HSN/SAC',      'center'],
      ['gstR',   'GST\nRate',    'center'],
      ['qty',    'Quantity',     'center'],
      ['rate',   'Rate',         'center'],
      ['per',    'per',          'center'],
      ['disc',   'Disc.%',       'center'],
      ['amount', 'Amount',       'center'],
    ];

    doc.font('Helvetica-Bold').fontSize(7).fillColor(BLACK);
    for (const [key, label, align] of tblHeaders) {
      const col = C[key];
      doc.rect(col.x, y, col.w, tblHdrH).stroke(BLACK);
      // Two-line header using split
      const lines = label.split('\n');
      const lineH = 8;
      const startY = y + (tblHdrH - lines.length * lineH) / 2;
      lines.forEach((l, li) => {
        doc.text(l, col.x + 2, startY + li * lineH, { width: col.w - 4, align, lineBreak: false });
      });
    }
    y += tblHdrH;

    // Item rows
    const rowH = 18;
    let totalQty = 0;

    for (let i = 0; i < data.items.length; i++) {
      const item = data.items[i];
      totalQty += item.qty;

      doc.rect(ML, y, PW, rowH).stroke(BLACK);

      const rowVals: [keyof typeof C, string, 'left' | 'right' | 'center', boolean][] = [
        ['slno',   String(i + 1),                     'center', false],
        ['desc',   item.name,                          'left',   false],
        ['hsn',    item.hsnCode || '',                 'center', false],
        ['gstR',   item.gstRate > 0 ? `${item.gstRate} %` : '',  'center', false],
        ['qty',    `${item.qty.toFixed(item.qty % 1 === 0 ? 0 : 2)} ${item.unit}`, 'right', false],
        ['rate',   item.rate.toFixed(2),               'right',  false],
        ['per',    item.unit,                          'center', false],
        ['disc',   item.discountPct > 0 ? `${item.discountPct.toFixed(3)} %` : '', 'right', false],
        ['amount', item.taxableAmount.toFixed(2),      'right',  true],
      ];

      for (const [key, val, align, bold] of rowVals) {
        const col = C[key];
        doc.rect(col.x, y, col.w, rowH).stroke(BLACK);
        doc.font(bold ? 'Helvetica-Bold' : 'Helvetica').fontSize(7.5).fillColor(BLACK)
          .text(val, col.x + 3, y + (rowH - 8) / 2, { width: col.w - 6, align, lineBreak: false });
      }
      y += rowH;
    }

    // ── Blank filler rows (at least 3 empty rows or to min height) ───────────
    const minBlankRows = Math.max(2, 8 - data.items.length);
    for (let b = 0; b < minBlankRows; b++) {
      doc.rect(ML, y, PW, rowH).stroke(BLACK);
      // Draw column dividers only
      for (const key of Object.keys(C)) {
        const col = (C as any)[key];
        doc.rect(col.x, y, col.w, rowH).stroke(BLACK);
      }
      y += rowH;
    }

    // ── Subtotal + CGST/SGST + Round Off rows ───────────────────────────────
    // Compute dynamic printed totals from items to guarantee 100% mathematical consistency
    const calcSubtotal = data.items.reduce((s, i) => s + i.taxableAmount, 0);
    const calcCgst = data.isInterState ? 0 : data.items.reduce((s, i) => s + (i.taxableAmount * (i.gstRate / 200)), 0);
    const calcSgst = calcCgst;
    const calcIgst = data.isInterState ? data.items.reduce((s, i) => s + (i.taxableAmount * (i.gstRate / 100)), 0) : 0;
    const calcTaxTotal = data.isInterState ? calcIgst : (calcCgst + calcSgst);
    const calcRawGrandTotal = calcSubtotal + calcTaxTotal;
    const calcGrandTotal = Math.round(calcRawGrandTotal);
    const calcRoundOff = calcGrandTotal - calcRawGrandTotal;

    const summaryRows: [string, string][] = [
      ['', calcSubtotal.toFixed(2)],                   // subtotal (blank label = just amount)
    ];
    if (data.isInterState) {
      summaryRows.push(['IGST', calcIgst.toFixed(2)]);
    } else {
      summaryRows.push(['CGST', calcCgst.toFixed(2)]);
      summaryRows.push(['SGST', calcSgst.toFixed(2)]);
    }
    if (Math.abs(calcRoundOff) >= 0.005) {
      const sign = calcRoundOff < 0 ? '(-)' : '';
      summaryRows.push(['ROUND OFF', `${sign}${Math.abs(calcRoundOff).toFixed(2)}`]);
    }

    const sumH = 14;
    for (const [label, val] of summaryRows) {
      doc.rect(ML, y, PW, sumH).stroke(BLACK);
      // Dividers for columns
      for (const key of Object.keys(C)) {
        const col = (C as any)[key];
        doc.rect(col.x, y, col.w, sumH).stroke(BLACK);
      }
      if (label) {
        // Label spans from desc to disc column, right-aligned
        doc.font('Helvetica-Bold').fontSize(7.5).fillColor(BLACK)
          .text(label, C.desc.x + 2, y + 3, {
            width: C.disc.x + C.disc.w - C.desc.x - 4,
            align: 'right',
            lineBreak: false,
          });
      }
      doc.font('Helvetica-Bold').fontSize(7.5).fillColor(BLACK)
        .text(val, C.amount.x + 2, y + 3, { width: C.amount.w - 4, align: 'right', lineBreak: false });
      y += sumH;
    }

    // ── Total row (grey background, full width) ──────────────────────────────
    const totalRowH = 18;
    doc.rect(ML, y, PW, totalRowH).fill(HEADER_BG).stroke(BLACK);

    // Inner column dividers for Total row (Qty, Rate/Disc block, Amount)
    doc.rect(C.qty.x, y, C.qty.w, totalRowH).stroke(BLACK);
    doc.rect(C.rate.x, y, C.per.x + C.per.w + C.disc.w - C.rate.x, totalRowH).stroke(BLACK);
    doc.rect(C.amount.x, y, C.amount.w, totalRowH).stroke(BLACK);

    // Total Qty right-aligned in Qty column
    doc.font('Helvetica-Bold').fontSize(8).fillColor(BLACK)
      .text(`${totalQty} QTY`, C.qty.x + 2, y + 4, { width: C.qty.w - 4, align: 'right', lineBreak: false });

    // "Total" label right-aligned before amount column
    doc.font('Helvetica-Bold').fontSize(8).fillColor(BLACK)
      .text('Total', C.rate.x + 2, y + 4, { width: C.per.x + C.per.w + C.disc.w - C.rate.x - 4, align: 'right', lineBreak: false });

    // Grand total formatted right-aligned on right side of Amount cell
    const formattedTotalStr = calcGrandTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor(BLACK)
      .text(formattedTotalStr, C.amount.x + 2, y + 4, { width: C.amount.w - 6, align: 'right', lineBreak: false });

    // Draw crisp vector Rupee symbol ₹ right before the starting digit of formattedTotalStr
    const totalTextWidth = doc.widthOfString(formattedTotalStr);
    const rupeeX = C.amount.x + C.amount.w - totalTextWidth - 14;
    if (rupeeX > C.amount.x + 2) {
      const rx = rupeeX;
      const ry = y + 4.0;
      doc.save();
      doc.fillColor(BLACK).strokeColor(BLACK).lineWidth(0.8);
      // Top bar
      doc.moveTo(rx, ry + 1.0).lineTo(rx + 5.5, ry + 1.0).stroke();
      // Middle bar
      doc.moveTo(rx, ry + 3.2).lineTo(rx + 4.5, ry + 3.2).stroke();
      // Vertical stem & upper loop
      doc.moveTo(rx + 1.1, ry + 1.0).lineTo(rx + 1.1, ry + 5.2).stroke();
      doc.moveTo(rx + 1.1, ry + 1.0).bezierCurveTo(rx + 4.8, ry + 1.0, rx + 4.8, ry + 5.2, rx + 1.1, ry + 5.2).stroke();
      // Slanted leg
      doc.moveTo(rx + 1.5, ry + 5.2).lineTo(rx + 5.2, ry + 9.8).stroke();
      doc.restore();
    }

    y += totalRowH;

    // ── Word Amount Box (White background, directly matching attached photo) ─
    const amtWordsH = 24;
    doc.rect(ML, y, PW, amtWordsH).stroke(BLACK);

    // Line 1: "Amount Chargeable (in words)" (small font gray)
    doc.font('Helvetica').fontSize(6.5).fillColor(GRAY)
      .text('Amount Chargeable (in words)', ML + 6, y + 3, { lineBreak: false });

    // Line 2: Bold amount in words (Helvetica-Bold black)
    const amtWords = numberToWords(calcGrandTotal);
    doc.font('Helvetica-Bold').fontSize(8.5).fillColor(BLACK)
      .text(amtWords, ML + 6, y + 12, { width: PW - 85, lineBreak: false });

    // Right side: E. & O.E right-aligned
    doc.font('Helvetica-Oblique').fontSize(7.5).fillColor(GRAY)
      .text('E. & O.E.', ML + PW - 70, y + 12, { width: 64, align: 'right', lineBreak: false });

    y += amtWordsH;

    // ══════════════════════════════════════════════════════════════════════════
    // SECTION 5 — Tax Summary Table (GST Breakup vs Bill of Supply Exempt)
    // ══════════════════════════════════════════════════════════════════════════
    if (isBOS) {
      // Bill of Supply Exempt Summary Row (matching JAY TRADING reference document)
      const bosCols = ['Tax Rate', 'Taxable Amt.', 'CGST Amt.', 'SGST Amt.', 'Total Tax'];
      const bosColW = Math.floor(PW / bosCols.length);
      const colWidths = bosCols.map((_, i) => i === bosCols.length - 1 ? PW - bosColW * (bosCols.length - 1) : bosColW);

      // Header row
      const hdrH = 14;
      doc.rect(ML, y, PW, hdrH).fill(HEADER_BG).stroke(BLACK);
      doc.font('Helvetica-Bold').fontSize(7.5).fillColor(BLACK);
      let bx = ML;
      for (let i = 0; i < bosCols.length; i++) {
        doc.rect(bx, y, colWidths[i], hdrH).stroke(BLACK);
        doc.text(bosCols[i], bx + 2, y + 3, { width: colWidths[i] - 4, align: i === 0 ? 'left' : 'right', lineBreak: false });
        bx += colWidths[i];
      }
      y += hdrH;

      // Values row
      const valH = 14;
      doc.rect(ML, y, PW, valH).stroke(BLACK);
      const vals = ['Exempt', calcGrandTotal.toFixed(2), '--', '--', '0.00'];
      let vx = ML;
      doc.font('Helvetica').fontSize(7.5).fillColor(BLACK);
      for (let i = 0; i < vals.length; i++) {
        doc.rect(vx, y, colWidths[i], valH).stroke(BLACK);
        doc.text(vals[i], vx + 2, y + 3, { width: colWidths[i] - 4, align: i === 0 ? 'left' : 'right', lineBreak: false });
        vx += colWidths[i];
      }
      y += valH;

      // Tax amount in words row
      const taxWordsH = 14;
      doc.rect(ML, y, PW, taxWordsH).stroke(BLACK);
      doc.font('Helvetica').fontSize(7.5).fillColor(BLACK)
        .text('Tax Amount (in words) : Nil (Exempt Bill of Supply)', ML + 4, y + 3, { width: PW - 8, lineBreak: false });
      y += taxWordsH;
    } else {
      // Standard GST Breakup Table
      const gstRowH = 14;
      const gstCols = data.isInterState
        ? ['HSN/SAC', 'Taxable\nValue', 'Rate', 'Amount', 'Total\nTax Amt']
        : ['HSN/SAC', 'Taxable\nValue', 'Rate', 'Amount', 'Rate', 'Amount', 'Total\nTax Amt'];

      const gstTotalW = PW;
      const gstBaseW = Math.floor(gstTotalW / gstCols.length);
      const colWidths = gstCols.map((_, i) => i === gstCols.length - 1 ? gstTotalW - gstBaseW * (gstCols.length - 1) : gstBaseW);

      // Group header row (Row 1: height 13pt)
      const groupHdrH = 13;
      doc.rect(ML, y, PW, groupHdrH).fill(HEADER_BG).stroke(BLACK);
      doc.font('Helvetica-Bold').fontSize(7).fillColor(BLACK);

      if (data.isInterState) {
        const w0 = colWidths[0], w1 = colWidths[1], w23 = colWidths[2] + colWidths[3], w4 = colWidths[4];
        let gx = ML;
        doc.rect(gx, y, w0, groupHdrH).stroke(BLACK); gx += w0;
        doc.rect(gx, y, w1, groupHdrH).stroke(BLACK); gx += w1;
        doc.rect(gx, y, w23, groupHdrH).stroke(BLACK);
        doc.text('Integrated Tax', gx + 2, y + 3, { width: w23 - 4, align: 'center', lineBreak: false });
        gx += w23;
        doc.rect(gx, y, w4, groupHdrH).stroke(BLACK);
      } else {
        const w0 = colWidths[0], w1 = colWidths[1];
        const w23 = colWidths[2] + colWidths[3];
        const w45 = colWidths[4] + colWidths[5];
        const w6 = colWidths[6];
        let gx = ML;
        doc.rect(gx, y, w0, groupHdrH).stroke(BLACK); gx += w0;
        doc.rect(gx, y, w1, groupHdrH).stroke(BLACK); gx += w1;
        doc.rect(gx, y, w23, groupHdrH).stroke(BLACK);
        doc.text('Central Tax', gx + 2, y + 3, { width: w23 - 4, align: 'center', lineBreak: false }); gx += w23;
        doc.rect(gx, y, w45, groupHdrH).stroke(BLACK);
        doc.text('State Tax', gx + 2, y + 3, { width: w45 - 4, align: 'center', lineBreak: false }); gx += w45;
        doc.rect(gx, y, w6, groupHdrH).stroke(BLACK);
      }
      y += groupHdrH;

      // Sub-header row (Row 2: height 18pt so Taxable\nValue fits with padding)
      const colHdrH = 18;
      doc.rect(ML, y, PW, colHdrH).fill(HEADER_BG).stroke(BLACK);
      doc.font('Helvetica-Bold').fontSize(6.5).fillColor(BLACK);
      let ghx = ML;
      for (let ci = 0; ci < gstCols.length; ci++) {
        doc.rect(ghx, y, colWidths[ci], colHdrH).stroke(BLACK);
        const lines = gstCols[ci].split('\n');
        const lh = 7;
        const startY2 = y + (colHdrH - lines.length * lh) / 2;
        lines.forEach((l, li) => {
          doc.text(l, ghx + 2, startY2 + li * lh, { width: colWidths[ci] - 4, align: 'center', lineBreak: false });
        });
        ghx += colWidths[ci];
      }
      y += colHdrH;

      // Group items by HSN + GST rate
      interface GstGroup { hsn: string; rate: number; taxable: number; cgst: number; sgst: number; igst: number; }
      const gstMap: Record<string, GstGroup> = {};
      for (const item of data.items) {
        const key = `${item.hsnCode || 'NA'}_${item.gstRate}`;
        if (!gstMap[key]) {
          gstMap[key] = { hsn: item.hsnCode || 'NA', rate: item.gstRate, taxable: 0, cgst: 0, sgst: 0, igst: 0 };
        }
        gstMap[key].taxable += item.taxableAmount;
        if (data.isInterState) {
          gstMap[key].igst += item.taxableAmount * item.gstRate / 100;
        } else {
          gstMap[key].cgst += item.taxableAmount * item.gstRate / 100 / 2;
          gstMap[key].sgst += item.taxableAmount * item.gstRate / 100 / 2;
        }
      }

      let totTaxable = 0, totCgst = 0, totSgst = 0, totIgst = 0;

      for (const g of Object.values(gstMap)) {
        totTaxable += g.taxable;
        totCgst += g.cgst; totSgst += g.sgst; totIgst += g.igst;

        doc.rect(ML, y, PW, gstRowH).stroke(BLACK);
        const vals = data.isInterState
          ? [g.hsn, g.taxable.toFixed(2), `${g.rate}%`, g.igst.toFixed(2), g.igst.toFixed(2)]
          : [g.hsn, g.taxable.toFixed(2), `${(g.rate / 2).toFixed(1)}%`, g.cgst.toFixed(2), `${(g.rate / 2).toFixed(1)}%`, g.sgst.toFixed(2), (g.cgst + g.sgst).toFixed(2)];

        let gvx = ML;
        for (let vi = 0; vi < vals.length; vi++) {
          doc.rect(gvx, y, colWidths[vi], gstRowH).stroke(BLACK);
          const isHsn = vi === 0;
          doc.font('Helvetica').fontSize(7.5).fillColor(BLACK)
            .text(vals[vi], gvx + 3, y + 3, { width: colWidths[vi] - 6, align: isHsn ? 'left' : 'right', lineBreak: false });
          gvx += colWidths[vi];
        }
        y += gstRowH;
      }

      // GST Total row
      doc.rect(ML, y, PW, gstRowH).fill(HEADER_BG).stroke(BLACK);
      const totVals = data.isInterState
        ? ['Total', totTaxable.toFixed(2), '', totIgst.toFixed(2), totIgst.toFixed(2)]
        : ['Total', totTaxable.toFixed(2), '', totCgst.toFixed(2), '', totSgst.toFixed(2), (totCgst + totSgst).toFixed(2)];
      let tvx = ML;
      for (let ti = 0; ti < totVals.length; ti++) {
        doc.rect(tvx, y, colWidths[ti], gstRowH).stroke(BLACK);
        doc.font(ti === 0 ? 'Helvetica-Bold' : 'Helvetica-Bold').fontSize(7.5).fillColor(BLACK)
          .text(totVals[ti], tvx + 3, y + 3, { width: colWidths[ti] - 6, align: ti === 0 ? 'left' : 'right', lineBreak: false });
        tvx += colWidths[ti];
      }
      y += gstRowH;

      // Tax amount in words
      const taxWordsH = 14;
      doc.rect(ML, y, PW, taxWordsH).stroke(BLACK);
      const taxAmt = data.isInterState ? totIgst : totCgst + totSgst;
      const taxWords = `Tax Amount (in words) : ${numberToWords(taxAmt)}`;
      doc.font('Helvetica').fontSize(7.5).fillColor(BLACK)
        .text(taxWords, ML + 4, y + 3, { width: PW - 8, lineBreak: false });
      y += taxWordsH;
    }

    // ══════════════════════════════════════════════════════════════════════════
    // SECTION 6 — Footer: PAN / Declaration (left) + Bank Details (right)
    // ══════════════════════════════════════════════════════════════════════════
    const footerH = 88;
    const leftW = Math.floor(PW * 0.55);
    const rightW = PW - leftW;
    const rightX = ML + leftW;

    doc.rect(ML, y, leftW, footerH).stroke(BLACK);
    doc.rect(rightX, y, rightW, footerH).stroke(BLACK);

    // Left — PAN + Declaration Terms
    let lfy = y + 4;
    doc.font('Helvetica').fontSize(7.5).fillColor(BLACK)
      .text(`Company's PAN  :  ${data.shopPan}`, ML + 4, lfy, { width: leftW - 8, lineBreak: false });
    lfy += 11;
    doc.font('Helvetica-Bold').fontSize(7).fillColor(BLACK)
      .text('Declaration :', ML + 4, lfy, { width: leftW - 8, lineBreak: false });
    lfy += 9;

    const decls = [
      '1. Goods once sold will not be taken back.',
      '2. Interest @18% p.a. will be charged if payment is not made within due date.',
      '3. Our risk and responsibillity ceases as soon as the goods leave our premises.',
      '4. Monday Closed',
    ];

    doc.font('Helvetica-Oblique').fontSize(6).fillColor(GRAY);
    for (const d of decls) {
      doc.text(d, ML + 4, lfy, { width: leftW - 8, lineBreak: false });
      lfy += 8;
    }

    // Right — Bank details + Signatory
    let rfy = y + 4;
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor(BLACK)
      .text('Company\'s Bank Details', rightX + 4, rfy, { width: rightW - 8, lineBreak: false });
    rfy += 11;

    const bankLines: [string, string][] = [
      ['Bank Name', data.shopBankName || 'THE MEHSANA URBAN CO-OP. BANK LTD.'],
      ['A/c No.', data.shopBankAccount || '00101101001096'],
      ['Branch & IFS Code', data.shopBankBranch ? `${data.shopBankBranch} & ${data.shopBankIfsc || ''}` : 'Bhaupura, Kadi & MSNU0000010'],
    ];
    doc.font('Helvetica').fontSize(6.5).fillColor(BLACK);
    for (const [lbl, val] of bankLines) {
      doc.text(`${lbl} : ${val}`, rightX + 4, rfy, { width: rightW - 8, lineBreak: false });
      rfy += 9;
    }
    rfy += 4;
    doc.font('Helvetica-Bold').fontSize(7).fillColor(BLACK)
      .text(`for ${data.shopName}`, rightX + 4, rfy, { width: rightW - 8, align: 'right', lineBreak: false });
    rfy += 24;
    doc.font('Helvetica').fontSize(6.5).fillColor(GRAY)
      .text('Authorised Signatory', rightX + 4, rfy, { width: rightW - 8, align: 'right', lineBreak: false });

    y += footerH;

    // ── Page footer ──────────────────────────────────────────────────────────
    const pgFootH = 16;
    doc.rect(ML, y, PW, pgFootH).stroke(BLACK);
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor(BLACK)
      .text('SUBJECT TO KADI JURISDICTION', ML, y + 4, { width: PW, align: 'center', lineBreak: false });
  }
}
