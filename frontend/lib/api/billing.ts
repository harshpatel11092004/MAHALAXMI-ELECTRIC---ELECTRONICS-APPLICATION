import api from '@/lib/axios';

// ─── Types ───────────────────────────────────────────────────────────────────

export type PaymentMode = 'CASH' | 'UPI' | 'CARD' | 'CREDIT';
export type PaymentStatus = 'PAID' | 'UNPAID' | 'PARTIAL';
export type WhatsappStatus = 'NOT_SENT' | 'PENDING' | 'SENT' | 'FAILED';

export interface CartItem {
  productId: string;
  productName: string;
  hsnCode?: string;
  sellingUnit: string;
  qty: number;
  rate: number;
  gstRate: number;
  discount: number;
  lineTotal: number; // after discount
  serialNumber?: string;
}

export interface InvoiceItem {
  id: string;
  invoiceId: string;
  productId: string;
  productName: string;
  hsnCode?: string;
  qty: number;
  rate: number;
  gstRate: number;
  discount: number;
  amount: number;
  serialNumber?: string;
  warrantyStartDate?: string;
  warrantyEndDate?: string;
  createdAt: string;
}

export type InvoiceType = 'TAX_INVOICE' | 'BILL_OF_SUPPLY';

export interface Invoice {
  id: string;
  invoiceNo: string;
  invoiceType?: InvoiceType;
  customerId?: string;
  customer?: { id: string; name: string; phone: string };
  customerName: string;
  customerPhone?: string;
  customerGstin?: string;
  date: string;
  subtotal: number;
  discountAmount: number;
  gstAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
  amountPaid?: number;
  paymentMode: PaymentMode;
  paymentStatus: PaymentStatus;
  whatsappStatus: WhatsappStatus;
  notes?: string;
  items?: InvoiceItem[];
  _count?: { items: number };
  createdAt: string;
  updatedAt: string;
}

export interface ConfirmSalePayload {
  invoiceType?: InvoiceType;
  items: {
    productId: string;
    qty: number;
    rate: number;
    discount?: number;
    gstRate?: number;
    serialNumber?: string;
  }[];
  customerId?: string;
  customerName?: string;
  customerPhone?: string;
  paymentMode: PaymentMode;
  billDiscount?: number;
  notes?: string;
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ─── API Functions ───────────────────────────────────────────────────────────

export async function confirmSale(
  payload: ConfirmSalePayload,
): Promise<{ invoice: Invoice; invoiceNo: string }> {
  const res = await api.post('/billing/confirm', payload);
  return res.data;
}

export async function getInvoices(params?: {
  search?: string;
  customerId?: string;
  paymentMode?: string;
  invoiceType?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  limit?: number;
}): Promise<{ invoices: Invoice[]; pagination: Pagination }> {
  const res = await api.get('/billing', { params });
  return res.data;
}

export async function getInvoice(id: string): Promise<{ invoice: Invoice }> {
  const res = await api.get(`/billing/${id}`);
  return res.data;
}

export function getInvoicePdfUrl(id: string): string {
  const base =
    typeof window !== 'undefined'
      ? process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
      : 'http://localhost:3001';
  return `${base}/billing/${id}/pdf`;
}

export function getThermalReceiptPdfUrl(id: string): string {
  const base =
    typeof window !== 'undefined'
      ? process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'
      : 'http://localhost:3001';
  return `${base}/billing/${id}/thermal`;
}

export async function sendWhatsAppInvoice(
  id: string,
  force?: boolean,
): Promise<{ success: boolean; message: string; whatsappStatus?: WhatsappStatus }> {
  const res = await api.post(`/billing/${id}/whatsapp`, { force });
  return res.data;
}

export async function cancelInvoice(id: string, reason?: string): Promise<{ invoice: Invoice }> {
  const res = await api.post(`/billing/${id}/cancel`, { reason });
  return res.data;
}

export async function deleteInvoice(id: string, reason?: string): Promise<{ success: boolean; message: string }> {
  const res = await api.delete(`/billing/${id}`, { data: { reason } });
  return res.data;
}

export function getWhatsAppShareUrl(invoice: {
  id: string;
  invoiceNo: string;
  customerName?: string | null;
  customerPhone?: string | null;
  total: number;
  paymentMode?: string;
  date: string | Date;
}): string | null {
  if (!invoice.customerPhone) return null;
  const cleanPhone = invoice.customerPhone.replace(/\D/g, '');
  const phoneWithCountry = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
  const pdfUrl = getInvoicePdfUrl(invoice.id);
  const shopName = 'MAHALAXMI ELECTRIC AND ELECTRONICS';
  const shopContact = '+91 97266 39036 / +91 99781 67400';
  const formattedTotal = invoice.total.toLocaleString('en-IN', { minimumFractionDigits: 2 });
  const invoiceDateStr = new Date(invoice.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  const modeStr = invoice.paymentMode ? ` (${invoice.paymentMode})` : '';

  const messageText =
`*${shopName}*
13,14, Gajjar Chamber, Opp. Taluka Panchayat, Detroj Road, Kadi
Contact: ${shopContact}

Dear ${invoice.customerName || 'Customer'},

Thank you for your business! Here are your invoice details:

*Invoice No:* ${invoice.invoiceNo}
*Date:* ${invoiceDateStr}
*Total Amount:* ₹${formattedTotal}${modeStr}

*View / Download Tax Invoice PDF:*
${pdfUrl}

For any queries, please contact us at ${shopContact}.
Thank you!`;

  return `https://wa.me/${phoneWithCountry}?text=${encodeURIComponent(messageText)}`;
}
