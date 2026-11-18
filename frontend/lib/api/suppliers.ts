import api from '@/lib/axios';

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  gstin?: string;
  address?: string;
  outstandingPayable: number;
  createdAt: string;
  updatedAt: string;
}

export interface SupplierPayment {
  id: string;
  supplierId: string;
  purchaseId?: string;
  purchase?: { purchaseNo: string };
  amount: number;
  note?: string;
  recordedBy: string;
  createdAt: string;
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export async function getSuppliers(params?: {
  search?: string;
  page?: number;
  limit?: number;
}): Promise<{ suppliers: Supplier[]; pagination: Pagination }> {
  const res = await api.get('/suppliers', { params });
  return res.data;
}

export async function searchSuppliers(
  q: string,
): Promise<{ suppliers: Supplier[] }> {
  const res = await api.get('/suppliers/search', { params: { q } });
  return res.data;
}

export async function getSupplier(
  id: string,
): Promise<{ supplier: Supplier }> {
  const res = await api.get(`/suppliers/${id}`);
  return res.data;
}

export async function createSupplier(data: {
  name: string;
  phone: string;
  gstin?: string;
  address?: string;
}): Promise<{ supplier: Supplier }> {
  const res = await api.post('/suppliers', data);
  return res.data;
}

export async function updateSupplier(
  id: string,
  data: Partial<{
    name: string;
    phone: string;
    gstin: string;
    address: string;
  }>,
): Promise<{ supplier: Supplier }> {
  const res = await api.patch(`/suppliers/${id}`, data);
  return res.data;
}

export async function deleteSupplier(
  id: string,
): Promise<{ message: string }> {
  const res = await api.delete(`/suppliers/${id}`);
  return res.data;
}

export async function recordSupplierPayment(
  supplierId: string,
  data: { amount: number; purchaseId?: string; note?: string },
): Promise<{ supplier: Supplier; payment: SupplierPayment; message: string }> {
  const res = await api.post(`/suppliers/${supplierId}/payments`, data);
  return res.data;
}

export async function getSupplierPayments(
  supplierId: string,
  params?: { page?: number; limit?: number },
): Promise<{ payments: SupplierPayment[]; pagination: Pagination }> {
  const res = await api.get(`/suppliers/${supplierId}/payments`, { params });
  return res.data;
}
