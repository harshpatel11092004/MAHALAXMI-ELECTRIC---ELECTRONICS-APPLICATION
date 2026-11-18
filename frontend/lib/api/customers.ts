import api from '@/lib/axios';

export interface Customer {
  id: string;
  name: string;
  phone: string;
  gstin?: string;
  address?: string;
  outstandingBalance: number;
  creditLimit?: number;
  whatsappOptIn: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerPayment {
  id: string;
  customerId: string;
  amount: number;
  note?: string;
  recordedBy: string;
  createdAt: string;
}

export interface CustomerMetrics {
  totalCustomers: number;
  totalOutstanding: number;
  overLimitCount: number;
}

export interface LedgerEntry {
  id: string;
  date: string;
  type: string;
  description: string;
  credit: number;
  debit: number;
  runningBalance: number;
}

export interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ── Metrics & Exports ─────────────────────────────────────────────────────────

export async function getCustomerMetrics(): Promise<CustomerMetrics> {
  const res = await api.get('/customers/metrics');
  return res.data;
}

export async function exportCustomersCsv(): Promise<string> {
  const res = await api.get('/customers/export-csv', { responseType: 'text' });
  return res.data;
}

// ── List / search ─────────────────────────────────────────────────────────────

export async function getCustomers(params?: {
  search?: string;
  page?: number;
  limit?: number;
}): Promise<{ customers: Customer[]; pagination: Pagination }> {
  const res = await api.get('/customers', { params });
  return res.data;
}

export async function searchCustomers(q: string): Promise<{ customers: Customer[] }> {
  const res = await api.get('/customers/search', { params: { q } });
  return res.data;
}

// ── Single customer ───────────────────────────────────────────────────────────

export async function getCustomer(id: string): Promise<{ customer: Customer }> {
  const res = await api.get(`/customers/${id}`);
  return res.data;
}

// ── Create / Update / Delete ──────────────────────────────────────────────────

export async function createCustomer(data: {
  name: string;
  phone: string;
  gstin?: string;
  address?: string;
  creditLimit?: number;
  whatsappOptIn?: boolean;
}): Promise<{ customer: Customer }> {
  const res = await api.post('/customers', data);
  return res.data;
}

export async function updateCustomer(
  id: string,
  data: Partial<{
    name: string;
    phone: string;
    gstin: string;
    address: string;
    creditLimit: number;
    whatsappOptIn: boolean;
  }>,
): Promise<{ customer: Customer }> {
  const res = await api.patch(`/customers/${id}`, data);
  return res.data;
}

export async function deleteCustomer(id: string): Promise<{ message: string }> {
  const res = await api.delete(`/customers/${id}`);
  return res.data;
}

export async function updateCustomerWhatsappOptIn(
  id: string,
  optIn: boolean,
): Promise<{ customer: Customer; message: string }> {
  const res = await api.patch(`/customers/${id}/whatsapp-optin`, { optIn });
  return res.data;
}

// ── Payments & Ledgers ────────────────────────────────────────────────────────

export async function recordPayment(
  customerId: string,
  data: { amount: number; note?: string },
): Promise<{ customer: Customer; payment: CustomerPayment; message: string }> {
  const res = await api.post(`/customers/${customerId}/payments`, data);
  return res.data;
}

export async function getPaymentHistory(
  customerId: string,
  params?: { page?: number; limit?: number },
): Promise<{ payments: CustomerPayment[]; pagination: Pagination }> {
  const res = await api.get(`/customers/${customerId}/payments`, { params });
  return res.data;
}

export async function getCustomerLedger(
  customerId: string,
  params?: { page?: number; limit?: number },
): Promise<{ customer: Customer; ledger: LedgerEntry[]; pagination: Pagination }> {
  const res = await api.get(`/customers/${customerId}/ledger`, { params });
  return res.data;
}
