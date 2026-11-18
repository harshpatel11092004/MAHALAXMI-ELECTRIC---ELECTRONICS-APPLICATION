import api from '@/lib/axios';
import type { Product } from './products';
import type { Supplier } from './suppliers';

export interface PurchaseItem {
  id: string;
  purchaseId: string;
  productId: string;
  product: Pick<
    Product,
    'id' | 'name' | 'purchaseUnit' | 'sellingUnit' | 'sellingPrice' | 'barcodes'
  >;
  qty: number;
  rate: number;
  amount: number;
  createdAt: string;
}

export interface Purchase {
  id: string;
  supplierId: string;
  supplier: Pick<Supplier, 'id' | 'name'>;
  purchaseNo: string;
  date: string;
  invoiceRef?: string;
  total: number;
  amountPaid: number;
  paymentStatus: 'UNPAID' | 'PARTIAL' | 'PAID';
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  items?: PurchaseItem[];
  payments?: Array<{ id: string; amount: number; note?: string; createdAt: string }>;
  _count?: { items: number };
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface CreatePurchasePayload {
  supplierId: string;
  invoiceRef?: string;
  date?: string;
  notes?: string;
  items: { productId: string; qty: number; rate: number }[];
}

export async function getPurchases(params?: {
  supplierId?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}): Promise<{ purchases: Purchase[]; pagination: Pagination }> {
  const res = await api.get('/purchases', { params });
  return res.data;
}

export async function getPurchase(id: string): Promise<{ purchase: Purchase }> {
  const res = await api.get(`/purchases/${id}`);
  return res.data;
}

export async function createPurchase(
  data: CreatePurchasePayload,
): Promise<{ purchase: Purchase }> {
  const res = await api.post('/purchases', data);
  return res.data;
}
