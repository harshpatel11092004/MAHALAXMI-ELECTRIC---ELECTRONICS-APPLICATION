import api from '../axios';

export interface ReportQuery {
  startDate?: string;
  endDate?: string;
  period?: 'daily' | 'weekly' | 'monthly';
}

// ── Sales Summary ────────────────────────────────────────────────────────────

export interface SalesSummaryRow {
  period: string;
  invoiceCount: number;
  subtotal: number;
  discountAmount: number;
  gstAmount: number;
  total: number;
  amountPaid: number;
  outstanding: number;
}

export interface SalesSummaryData {
  rows: SalesSummaryRow[];
  totals: Omit<SalesSummaryRow, 'period'>;
  period: string;
  startDate: string;
  endDate: string;
}

export async function getSalesSummary(q: ReportQuery & { period?: 'daily' | 'weekly' | 'monthly' }): Promise<SalesSummaryData> {
  const res = await api.get('/reports/sales-summary', { params: q });
  return res.data;
}

// ── Best Selling ─────────────────────────────────────────────────────────────

export interface BestSellingProduct {
  productId: string;
  productName: string;
  category: string;
  totalQty: number;
  totalRevenue: number;
}

export interface BestSellingData {
  byQty: BestSellingProduct[];
  byRevenue: BestSellingProduct[];
  startDate: string;
  endDate: string;
}

export async function getBestSelling(q: ReportQuery): Promise<BestSellingData> {
  const res = await api.get('/reports/best-selling', { params: q });
  return res.data;
}

// ── Low Stock ────────────────────────────────────────────────────────────────

export interface LowStockRow {
  id: string;
  name: string;
  category: string;
  brand: string;
  currentStock: number;
  reorderLevel: number;
  deficit: number;
  sellingUnit: string;
  purchasePrice: number;
  stockValue: number;
}

export interface LowStockData {
  rows: LowStockRow[];
  count: number;
}

export async function getLowStockReport(q: ReportQuery): Promise<LowStockData> {
  const res = await api.get('/reports/low-stock', { params: q });
  return res.data;
}

// ── Profit Margin ────────────────────────────────────────────────────────────

export interface ProfitProductRow {
  productId: string;
  productName: string;
  category: string;
  totalQty: number;
  totalRevenue: number;
  totalCost: number;
  grossProfit: number;
  marginPct: number;
}

export interface ProfitCategoryRow {
  category: string;
  totalRevenue: number;
  totalCost: number;
  grossProfit: number;
  marginPct: number;
}

export interface ProfitMarginData {
  productRows: ProfitProductRow[];
  categoryRows: ProfitCategoryRow[];
  summary: {
    totalRevenue: number;
    totalCost: number;
    totalProfit: number;
    overallMarginPct: number;
    totalExpenses?: number;
    netProfit?: number;
    netMarginPct?: number;
  };
  startDate: string;
  endDate: string;
}


export async function getProfitMarginReport(q: ReportQuery): Promise<ProfitMarginData> {
  const res = await api.get('/reports/profit-margin', { params: q });
  return res.data;
}

// ── GST Summary ──────────────────────────────────────────────────────────────

export interface GstSlab {
  gstRate: number;
  taxableAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  totalTax: number;
}

export interface GstSummaryData {
  slabs: GstSlab[];
  totals: {
    taxableAmount: number;
    cgst: number;
    sgst: number;
    igst: number;
    totalGst: number;
  };
  invoiceCount: number;
  startDate: string;
  endDate: string;
}

export async function getGstSummary(q: ReportQuery): Promise<GstSummaryData> {
  const res = await api.get('/reports/gst-summary', { params: q });
  return res.data;
}

// ── Customer Outstanding ─────────────────────────────────────────────────────

export interface CustomerOutstandingRow {
  id: string;
  name: string;
  phone: string;
  gstin: string;
  outstandingBalance: number;
  creditLimit: number;
  creditUtilizationPct: number | null;
}

export interface CustomerOutstandingData {
  rows: CustomerOutstandingRow[];
  totalOutstanding: number;
  count: number;
}

export async function getCustomerOutstanding(q: ReportQuery): Promise<CustomerOutstandingData> {
  const res = await api.get('/reports/customer-outstanding', { params: q });
  return res.data;
}

// ── Supplier Payable ─────────────────────────────────────────────────────────

export interface SupplierPayableRow {
  id: string;
  name: string;
  phone: string;
  gstin: string;
  outstandingPayable: number;
}

export interface SupplierPayableData {
  rows: SupplierPayableRow[];
  totalPayable: number;
  count: number;
}

export async function getSupplierPayable(q: ReportQuery): Promise<SupplierPayableData> {
  const res = await api.get('/reports/supplier-payable', { params: q });
  return res.data;
}

// ── Stock Valuation ──────────────────────────────────────────────────────────

export interface StockValuationRow {
  id: string;
  name: string;
  brand: string;
  category: string;
  currentStock: number;
  sellingUnit: string;
  purchasePrice: number;
  sellingPrice: number;
  gstRate: number;
  stockValue: number;
  retailValue: number;
  potentialProfit: number;
}

export interface StockValuationData {
  rows: StockValuationRow[];
  totals: {
    stockValue: number;
    retailValue: number;
    potentialProfit: number;
  };
  count: number;
}

export async function getStockValuation(q: ReportQuery): Promise<StockValuationData> {
  const res = await api.get('/reports/stock-valuation', { params: q });
  return res.data;
}

// ── Net Profit Summary ────────────────────────────────────────────────────────

export interface NetProfitSummaryData {
  startDate: string;
  endDate: string;
  totalRevenue: number;
  grossProfit: number;
  totalExpenses: number;
  netProfit: number;
  netMarginPct: number;
  expensesByCategory: Record<string, number>;
}

export async function getNetProfitSummary(q: ReportQuery): Promise<NetProfitSummaryData> {
  const res = await api.get('/reports/net-profit', { params: q });
  return res.data;
}

// ── Credit Notes Report ───────────────────────────────────────────────────────

export interface CreditNoteReportItem {
  id: string;
  creditNoteNo: string;
  date: string;
  subtotal: number;
  gstAmount: number;
  total: number;
  refundMode: string;
  note?: string;
  customer?: { id: string; name: string; phone: string } | null;
  invoice?: { id: string; invoiceNo: string } | null;
}

export interface CreditNoteReportData {
  creditNotes: CreditNoteReportItem[];
  summary: {
    count: number;
    totalSubtotal: number;
    totalGst: number;
    totalCredit: number;
  };
  startDate: string;
  endDate: string;
}

export async function getCreditNotesReport(q: ReportQuery): Promise<CreditNoteReportData> {
  const res = await api.get('/reports/credit-notes', { params: q });
  return res.data;
}

// ── Export Helpers ────────────────────────────────────────────────────────────

export function buildExportUrl(
  endpoint: string,
  q: ReportQuery & { period?: string },
  format: 'csv' | 'pdf',
): string {
  const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
  const params = new URLSearchParams({ ...q, format } as any).toString();
  return `${base}/reports/${endpoint}?${params}`;
}
