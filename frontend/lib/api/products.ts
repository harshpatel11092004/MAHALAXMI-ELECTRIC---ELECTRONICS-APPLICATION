import api from '@/lib/axios';

export type GstRate = 'GST_0' | 'GST_5' | 'GST_12' | 'GST_18' | 'GST_28';

export type MovementType =
  | 'OPENING_STOCK'
  | 'PURCHASE_IN'
  | 'SALE_OUT'
  | 'SALE_RETURN'
  | 'PURCHASE_RETURN'
  | 'ADJUSTMENT';

export interface ProductBarcode {
  id: string;
  productId: string;
  barcode: string;
  isPrimary: boolean;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  type: MovementType;
  qty: number;
  runningBalance?: number;
  referenceId?: string;
  movementDate: string;
  note?: string;
  createdBy: string;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  categoryId?: string;
  category?: { id: string; name: string };
  brand?: string;
  hsnCode?: string;
  purchaseUnit: string;
  sellingUnit: string;
  conversionFactor: number;
  purchasePrice: number;
  sellingPrice: number;
  gstRate: GstRate;
  currentStock: number;
  reorderLevel: number;
  warrantyMonths: number;
  parentProductId?: string;
  parentProduct?: { id: string; name: string };
  variants?: { id: string; name: string; currentStock: number }[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;

  barcodes?: ProductBarcode[];
  movements?: StockMovement[];
  _count?: { movements: number };
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function getProducts(params?: {
  search?: string;
  categoryId?: string;
  page?: number;
  limit?: number;
  activeOnly?: boolean;
  lowStockOnly?: boolean;
}): Promise<{ products: Product[]; pagination: Pagination }> {
  const res = await api.get('/products', { params });
  return res.data;
}

export async function getLowStockProducts(): Promise<{ products: Product[]; count: number }> {
  const res = await api.get('/products/low-stock');
  return res.data;
}

export async function searchProducts(q: string): Promise<{ products: Product[] }> {
  const res = await api.get('/products/search', { params: { q } });
  return res.data;
}

export async function getProductByBarcode(barcode: string): Promise<{ product: Product | null }> {
  const res = await api.get(`/products/barcode/${barcode}`);
  return res.data;
}

export async function getProduct(id: string): Promise<{ product: Product }> {
  const res = await api.get(`/products/${id}`);
  return res.data;
}

export async function createProduct(
  data: Partial<Product> & { barcode?: string; openingStock?: number; openingStockDate?: string },
): Promise<{ product: Product; warning?: string }> {
  const res = await api.post('/products', data);
  return res.data;
}

export async function updateProduct(
  id: string,
  data: Partial<Product>,
): Promise<{ product: Product; warning?: string }> {
  const res = await api.patch(`/products/${id}`, data);
  return res.data;
}

export async function deactivateProduct(id: string): Promise<{ product: Product; warning?: string }> {
  const res = await api.post(`/products/${id}/deactivate`);
  return res.data;
}

export async function reactivateProduct(id: string): Promise<{ product: Product; message: string }> {
  const res = await api.post(`/products/${id}/reactivate`);
  return res.data;
}

export async function getBarcodes(productId: string): Promise<{ barcodes: ProductBarcode[] }> {
  const res = await api.get(`/products/${productId}/barcodes`);
  return res.data;
}

export async function addBarcode(
  productId: string,
  data: { barcode: string; isPrimary?: boolean },
): Promise<{ barcode: ProductBarcode }> {
  const res = await api.post(`/products/${productId}/barcodes`, data);
  return res.data;
}

export async function removeBarcode(
  productId: string,
  barcodeId: string,
): Promise<{ message: string }> {
  const res = await api.delete(`/products/${productId}/barcodes/${barcodeId}`);
  return res.data;
}

export async function adjustStock(
  productId: string,
  data: { qty: number; reason: string; movementDate?: string },
): Promise<{ product: Product; movement: StockMovement; isLowStock: boolean; message: string }> {
  const res = await api.post(`/products/${productId}/adjust`, data);
  return res.data;
}

export async function getStockMovements(
  productId: string,
  params?: { page?: number; limit?: number },
): Promise<{ movements: StockMovement[]; pagination: Pagination }> {
  const res = await api.get(`/products/${productId}/movements`, { params });
  return res.data;
}

export async function bulkImportProducts(
  csvData: string,
  confirm?: boolean,
): Promise<{
  message?: string;
  importedCount?: number;
  validRows: any[];
  invalidRows: { row: number; data: any; reason: string }[];
}> {
  const res = await api.post('/products/bulk-import', { csvData, confirm });
  return res.data;
}

export async function getCsvTemplate(): Promise<string> {
  const res = await api.get('/products/csv-template', { responseType: 'text' });
  return res.data;
}

export async function reconcileStock(
  productId: string,
): Promise<{
  productId: string;
  productName: string;
  previousStock: number;
  reconciledStock: number;
  drift: number;
  message: string;
}> {
  const res = await api.post(`/products/reconcile/${productId}`);
  return res.data;
}
