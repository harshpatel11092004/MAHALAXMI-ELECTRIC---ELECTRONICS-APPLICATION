import api from '../axios';

export type ExpenseCategory = 'RENT' | 'UTILITIES' | 'SALARIES' | 'TRANSPORT' | 'MISC';

export interface ExpenseItem {
  id: string;
  category: ExpenseCategory;
  customCategory?: string | null;
  amount: number;
  date: string;
  note?: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExpenseQuery {
  startDate?: string;
  endDate?: string;
  category?: ExpenseCategory;
  search?: string;
  format?: 'csv';
}

export interface ExpenseSummaryCategory {
  category: string;
  amount: number;
  pct: number;
}

export interface ExpenseSummaryData {
  totalExpenses: number;
  categoryBreakdown: ExpenseSummaryCategory[];
  count: number;
  startDate: string;
  endDate: string;
}

export interface ExpenseListData {
  expenses: ExpenseItem[];
  totalAmount: number;
  count: number;
  startDate: string;
  endDate: string;
}

export async function getExpenses(query: ExpenseQuery = {}): Promise<ExpenseListData> {
  const res = await api.get('/expenses', { params: query });
  return res.data;
}

export async function getExpenseSummary(query: ExpenseQuery = {}): Promise<ExpenseSummaryData> {
  const res = await api.get('/expenses/summary', { params: query });
  return res.data;
}

export async function createExpense(data: {
  category?: ExpenseCategory;
  customCategory?: string;
  amount: number;
  date?: string;
  note?: string;
}): Promise<ExpenseItem> {
  const res = await api.post('/expenses', data);
  return res.data;
}

export async function updateExpense(
  id: string,
  data: Partial<{
    category: ExpenseCategory;
    customCategory: string;
    amount: number;
    date: string;
    note: string;
  }>,
): Promise<ExpenseItem> {
  const res = await api.patch(`/expenses/${id}`, data);
  return res.data;
}

export async function deleteExpense(id: string): Promise<{ id: string }> {
  const res = await api.delete(`/expenses/${id}`);
  return res.data;
}

export function buildExpenseExportUrl(query: ExpenseQuery = {}): string {
  const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
  const params = new URLSearchParams({ ...query, format: 'csv' } as any).toString();
  return `${base}/expenses?${params}`;
}
