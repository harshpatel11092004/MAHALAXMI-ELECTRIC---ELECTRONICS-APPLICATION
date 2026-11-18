import api from '@/lib/axios';

export interface LowStockAlert {
  id: string;
  name: string;
  currentStock: number;
  reorderLevel: number;
  unit: string;
}

export interface OverdueCustomerAlert {
  id: string;
  name: string;
  phone: string;
  outstandingBalance: number;
  overdueInvoiceCount: number;
}

export interface WhatsappFailedAlert {
  id: string;
  invoiceNo: string;
  customerName: string | null;
  customerPhone: string | null;
  createdAt: string;
}

export interface NotificationSummary {
  lowStock: LowStockAlert[];
  overdueCustomers: OverdueCustomerAlert[];
  whatsappFailed: WhatsappFailedAlert[];
  totalCount: number;
}

export async function getNotificationsSummary(): Promise<NotificationSummary> {
  const res = await api.get('/notifications/summary');
  return res.data;
}
