import api from '../axios';

export interface ReturnableItem {
  invoiceItemId: string;
  productId: string;
  productName: string;
  originalQty: number;
  returnedQty: number;
  returnableQty: number;
  rate: number;
  gstRate: number;
  discount: number;
  warrantyStatus: string;
}

export interface ReturnableData {
  invoiceId: string;
  invoiceNo: string;
  invoiceStatus: string;
  customer?: { id: string; name: string; phone: string } | null;
  items: ReturnableItem[];
}

export interface CreateSaleReturnPayload {
  invoiceId: string;
  items: {
    invoiceItemId: string;
    qty: number;
    reason?: string;
  }[];
  refundMode?: 'CASH' | 'CREDIT';
}

export interface CreditNoteItem {
  id: string;
  creditNoteId: string;
  invoiceItemId: string;
  productId: string;
  productName: string;
  qty: number;
  rate: number;
  gstRate: number;
  discount: number;
  amount: number;
  createdAt: string;
}

export interface CreditNote {
  id: string;
  creditNoteNo: string;
  invoiceId: string;
  customerId?: string;
  date: string;
  subtotal: number;
  gstAmount: number;
  total: number;
  refundMode: string;
  note?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  items: CreditNoteItem[];
  customer?: { id: string; name: string; phone: string };
  invoice?: { id: string; invoiceNo: string };
}

export async function checkReturnability(invoiceId: string): Promise<ReturnableData> {
  const res = await api.get(`/returns/invoice/${invoiceId}/returnable`);
  return res.data;
}

export async function createSaleReturn(payload: CreateSaleReturnPayload): Promise<{
  message: string;
  creditNote: CreditNote;
  invoiceStatus: string;
}> {
  const res = await api.post('/returns/sale', payload);
  return res.data;
}

export async function getCreditNotes(params?: { startDate?: string; endDate?: string }): Promise<CreditNote[]> {
  const res = await api.get('/returns/credit-notes', { params });
  return res.data;
}

export async function getCreditNote(id: string): Promise<CreditNote> {
  const res = await api.get(`/returns/credit-notes/${id}`);
  return res.data;
}

export async function deleteSaleReturn(id: string): Promise<{ message: string; movementId: string }> {
  const res = await api.delete(`/returns/sale/${id}`);
  return res.data;
}
