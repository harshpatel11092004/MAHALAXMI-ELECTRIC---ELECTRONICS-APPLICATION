import api from '@/lib/axios';

export interface PaymentSplit {
  mode: string;
  amount: number;
}

export interface RecordInvoicePaymentData {
  amount: number;
  splits: PaymentSplit[];
  note?: string;
  date?: string;
}

export interface RecordSupplierPaymentData {
  amount: number;
  splits: PaymentSplit[];
  purchaseId?: string;
  note?: string;
  date?: string;
}

export interface StatementEntry {
  id: string;
  date: string;
  type: 'INVOICE' | 'PURCHASE' | 'PAYMENT';
  reference: string;
  description: string;
  debit: number;
  credit: number;
  runningBalance: number;
  mode?: string;
}

export interface StatementSummary {
  totalInvoiced?: number;
  totalPurchased?: number;
  totalPaid: number;
  currentBalance?: number;
  currentPayable?: number;
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CustomerStatementResponse {
  customer: any;
  statement: StatementEntry[];
  summary: StatementSummary;
  pagination: Pagination;
}

export interface SupplierStatementResponse {
  supplier: any;
  statement: StatementEntry[];
  summary: StatementSummary;
  pagination: Pagination;
}

export interface RecentActivityItem {
  id: string;
  type: 'CUSTOMER_RECEIPT' | 'SUPPLIER_PAYMENT';
  partyName: string;
  partyId: string;
  amount: number;
  mode?: string;
  note?: string;
  date: string;
  reference?: string;
}

export interface PaymentsSummaryResponse {
  todayCollections: number;
  totalReceivables: number;
  totalPayables: number;
  recentActivity: RecentActivityItem[];
}

// ── API Functions ─────────────────────────────────────────────────────────────

export async function recordInvoicePayment(
  invoiceId: string,
  data: RecordInvoicePaymentData,
) {
  const res = await api.post(`/payments/invoice/${invoiceId}`, data);
  return res.data;
}

export async function recordCustomerPaymentMulti(
  customerId: string,
  data: RecordInvoicePaymentData & { invoiceId?: string },
) {
  const res = await api.post(`/payments/customer/${customerId}`, data);
  return res.data;
}

export async function getInvoicePayments(invoiceId: string) {
  const res = await api.get(`/payments/invoice/${invoiceId}`);
  return res.data;
}

export async function recordSupplierPaymentMulti(
  supplierId: string,
  data: RecordSupplierPaymentData,
) {
  const res = await api.post(`/payments/supplier/${supplierId}`, data);
  return res.data;
}

export async function getCustomerStatement(
  customerId: string,
  params?: { page?: number; limit?: number },
): Promise<CustomerStatementResponse> {
  const res = await api.get(`/payments/customer/${customerId}/statement`, {
    params,
  });
  return res.data;
}

export async function getSupplierStatement(
  supplierId: string,
  params?: { page?: number; limit?: number },
): Promise<SupplierStatementResponse> {
  const res = await api.get(`/payments/supplier/${supplierId}/statement`, {
    params,
  });
  return res.data;
}

export async function getPaymentsSummary(): Promise<PaymentsSummaryResponse> {
  const res = await api.get('/payments/summary');
  return res.data;
}
