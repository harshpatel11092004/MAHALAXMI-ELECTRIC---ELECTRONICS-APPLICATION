'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { useAuthStore } from '@/lib/auth';
import {
  getExpenses,
  getExpenseSummary,
  createExpense,
  updateExpense,
  deleteExpense,
  ExpenseItem,
  ExpenseCategory,
  ExpenseSummaryData,
} from '@/lib/api/expenses';
import {
  DollarSign,
  Plus,
  Search,
  Filter,
  Calendar,
  Trash2,
  Edit2,
  Loader2,
  ArrowLeft,
  PieChart,
  Tag,
  FileText,
  AlertCircle,
  CheckCircle,
  X,
  ShieldAlert,
} from 'lucide-react';

const CATEGORIES: ExpenseCategory[] = ['RENT', 'UTILITIES', 'SALARIES', 'TRANSPORT', 'MISC'];

const CATEGORY_COLORS: Record<ExpenseCategory, { bg: string; text: string; border: string }> = {
  RENT: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-200' },
  UTILITIES: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-200' },
  SALARIES: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-200' },
  TRANSPORT: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-200' },
  MISC: { bg: 'bg-slate-100', text: 'text-slate-700', border: 'border-slate-200' },
};

export default function ExpensesPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuthStore();

  const [expenses, setExpenses] = useState<ExpenseItem[]>([]);
  const [totalExpenses, setTotalExpenses] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Category Summary
  const [summaryData, setSummaryData] = useState<{ totalExpense: number; byCategory: Record<string, number> } | null>(null);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<ExpenseItem | null>(null);
  const [formCategory, setFormCategory] = useState<ExpenseCategory>('MISC');
  const [formCustomCategory, setFormCustomCategory] = useState('');
  const [formAmount, setFormAmount] = useState('');
  const [formDate, setFormDate] = useState(new Date().toISOString().split('T')[0]);
  const [formNote, setFormNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete modal state
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    fetchExpenses();
    fetchSummary();
  }, [categoryFilter, startDate, endDate, page]);

  const fetchExpenses = async () => {
    setLoading(true);
    try {
      const data: any = await getExpenses({
        category: (categoryFilter as ExpenseCategory) || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });

      // Handle backend pagination or flat array response
      if (data.items) {
        setExpenses(data.items);
        setTotalExpenses(data.items.reduce((s: number, i: any) => s + i.amount, 0));
        setTotalPages(data.totalPages || 1);
      } else if (data.expenses) {
        setExpenses(data.expenses);
        setTotalExpenses(data.totalAmount || 0);
      } else if (Array.isArray(data)) {
        setExpenses(data);
        setTotalExpenses(data.reduce((s: number, i: any) => s + i.amount, 0));
      }
    } catch (err) {
      console.error('Failed to fetch expenses', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchSummary = async () => {
    try {
      const res = await getExpenseSummary({
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setSummaryData(res as any);
    } catch (err) {
      console.error('Failed to fetch expense summary', err);
    }
  };

  const openAddModal = () => {
    setEditingExpense(null);
    setFormCategory('MISC');
    setFormCustomCategory('');
    setFormAmount('');
    setFormDate(new Date().toISOString().split('T')[0]);
    setFormNote('');
    setFormError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (exp: ExpenseItem) => {
    setEditingExpense(exp);
    setFormCategory(exp.category);
    setFormCustomCategory(exp.customCategory || '');
    setFormAmount(exp.amount.toString());
    setFormDate(new Date(exp.date).toISOString().split('T')[0]);
    setFormNote(exp.note || '');
    setFormError(null);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const amountNum = parseFloat(formAmount);
    if (isNaN(amountNum) || amountNum <= 0) {
      setFormError('Amount must be greater than zero');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        category: formCategory,
        customCategory: formCustomCategory || undefined,
        amount: amountNum,
        date: formDate,
        note: formNote || undefined,
      };

      if (editingExpense) {
        await updateExpense(editingExpense.id, payload);
      } else {
        await createExpense(payload);
      }

      setIsModalOpen(false);
      fetchExpenses();
      fetchSummary();
    } catch (err: any) {
      setFormError(err.response?.data?.message || 'Failed to save expense');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deletingId) return;
    setDeleting(true);
    try {
      await deleteExpense(deletingId);
      setDeletingId(null);
      fetchExpenses();
      fetchSummary();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete expense');
    } finally {
      setDeleting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
      </div>
    );
  }

  // Access check: Only ADMIN & ACCOUNTANT can view
  const isStaff = user?.role === 'STAFF';
  if (isStaff) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <main className="max-w-4xl mx-auto px-6 pt-16 text-center">
          <div className="glass-card rounded-2xl p-12 border border-slate-200 shadow-sm">
            <ShieldAlert className="w-16 h-16 text-rose-500 mx-auto mb-4" />
            <h2 className="text-2xl font-extrabold text-slate-900">Access Restricted</h2>
            <p className="text-slate-600 mt-2 text-sm">
              Expense tracking is accessible only by Admin and Accountant roles.
            </p>
            <button
              onClick={() => router.push('/dashboard')}
              className="mt-6 px-6 py-2.5 bg-brand-700 hover:bg-brand-800 text-white font-bold text-xs rounded-xl shadow-sm cursor-pointer"
            >
              Return to Dashboard
            </button>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <Navbar />

      <main className="max-w-7xl mx-auto px-6 pt-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
              <button
                onClick={() => router.push('/dashboard')}
                className="hover:text-brand-600 flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> Dashboard
              </button>
              <span>/</span>
              <span className="text-slate-900 font-semibold">Expense Tracking</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-3">
              <DollarSign className="w-8 h-8 text-rose-600" /> Expense Tracking
            </h1>
            <p className="text-slate-600 text-sm mt-1">
              Track store operating expenses (Rent, Salaries, Transport, Utilities) for accurate net profit reports.
            </p>
          </div>

          <button
            onClick={openAddModal}
            className="px-5 py-2.5 bg-rose-600 hover:bg-rose-700 text-white font-extrabold text-xs rounded-xl shadow-md transition-all flex items-center gap-2 self-start sm:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Record New Expense
          </button>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="glass-card rounded-2xl p-5 border border-slate-200 shadow-sm bg-gradient-to-br from-rose-50 to-white">
            <span className="text-xs font-extrabold uppercase text-rose-600 tracking-wider">
              Total Expenses (Selected Filter)
            </span>
            <p className="text-3xl font-black text-slate-900 mt-2">
              ₹{totalExpenses.toLocaleString('en-IN')}
            </p>
            <span className="text-xs text-slate-500 mt-1 block">
              {expenses.length} expense records
            </span>
          </div>

          {CATEGORIES.slice(0, 3).map((cat) => {
            const catAmount = summaryData?.byCategory?.[cat] || 0;
            const style = CATEGORY_COLORS[cat];
            return (
              <div key={cat} className={`glass-card rounded-2xl p-5 border ${style.border} shadow-sm bg-white`}>
                <span className={`text-[11px] font-extrabold uppercase tracking-wider ${style.text}`}>
                  {cat} Expenses
                </span>
                <p className="text-2xl font-black text-slate-900 mt-2">
                  ₹{catAmount.toLocaleString('en-IN')}
                </p>
                <span className="text-[11px] text-slate-400 mt-1 block">Category Total</span>
              </div>
            );
          })}
        </div>

        {/* Filters */}
        <div className="glass-card rounded-2xl p-5 border border-slate-200 shadow-sm mb-6 bg-white flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
              <Filter className="w-4 h-4 text-slate-400" /> Filter Category:
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-rose-500"
            >
              <option value="">All Categories</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-2 text-xs font-bold text-slate-700 ml-4">
              <Calendar className="w-4 h-4 text-slate-400" /> Date Range:
            </div>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-800"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-800"
            />
          </div>

          {(categoryFilter || startDate || endDate) && (
            <button
              onClick={() => {
                setCategoryFilter('');
                setStartDate('');
                setEndDate('');
              }}
              className="text-xs font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
            >
              Reset Filters
            </button>
          )}
        </div>

        {/* Expenses Table */}
        <div className="glass-card rounded-2xl border border-slate-200 overflow-hidden shadow-sm bg-white">
          {loading ? (
            <div className="py-16 text-center text-xs text-slate-500">Loading expenses...</div>
          ) : expenses.length === 0 ? (
            <div className="py-16 text-center text-slate-500">
              <DollarSign className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="font-bold text-sm">No expense records found</p>
              <p className="text-xs text-slate-400 mt-1">
                Click "Record New Expense" to add operating cost entries.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 uppercase font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4">Category</th>
                    <th className="py-3.5 px-4 text-right">Amount (₹)</th>
                    <th className="py-3.5 px-4">Note / Details</th>
                    <th className="py-3.5 px-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                  {expenses.map((exp) => {
                    const color = CATEGORY_COLORS[exp.category] || CATEGORY_COLORS.MISC;
                    return (
                      <tr key={exp.id} className="hover:bg-slate-50">
                        <td className="py-3.5 px-4 text-slate-500 font-mono">
                          {new Date(exp.date).toLocaleDateString('en-IN')}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-1 text-[11px] font-extrabold rounded-lg uppercase tracking-wider border ${color.bg} ${color.text} ${color.border}`}
                          >
                            {exp.customCategory ? `${exp.category} (${exp.customCategory})` : exp.category}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-black text-slate-900 text-sm">
                          ₹{exp.amount.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">{exp.note || '—'}</td>
                        <td className="py-3.5 px-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => openEditModal(exp)}
                              className="p-1.5 hover:bg-slate-100 text-slate-600 rounded-lg transition-all cursor-pointer"
                              title="Edit expense"
                            >
                              <Edit2 className="w-4 h-4 text-brand-600" />
                            </button>
                            {user?.role === 'ADMIN' && (
                              <button
                                onClick={() => setDeletingId(exp.id)}
                                className="p-1.5 hover:bg-rose-50 text-rose-600 rounded-lg transition-all cursor-pointer"
                                title="Delete expense"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ADD / EDIT EXPENSE MODAL */}
        {isModalOpen && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
              <div className="flex justify-between items-center border-b border-slate-200 pb-4 mb-4">
                <h3 className="text-lg font-extrabold text-slate-900 flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-rose-600" />
                  {editingExpense ? 'Edit Expense Record' : 'Record New Expense'}
                </h3>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSave} className="space-y-4 text-xs">
                {formError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 font-bold rounded-xl flex items-center gap-2">
                    <AlertCircle className="w-4 h-4" /> {formError}
                  </div>
                )}

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Expense Category *</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as ExpenseCategory)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-800 focus:ring-2 focus:ring-rose-500"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Custom Category Label (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Internet Bill, Office Snacks..."
                    value={formCustomCategory}
                    onChange={(e) => setFormCustomCategory(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-800 focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Amount (₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0.01"
                      required
                      placeholder="0.00"
                      value={formAmount}
                      onChange={(e) => setFormAmount(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-bold text-slate-900 focus:ring-2 focus:ring-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Date *</label>
                    <input
                      type="date"
                      required
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-800 focus:ring-2 focus:ring-rose-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Note / Description</label>
                  <textarea
                    rows={3}
                    placeholder="Details about vendor, bill payment reference..."
                    value={formNote}
                    onChange={(e) => setFormNote(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl font-medium text-slate-800 focus:ring-2 focus:ring-rose-500"
                  />
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 text-white font-extrabold rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : editingExpense ? 'Save Changes' : 'Record Expense'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* DELETE CONFIRMATION MODAL */}
        {deletingId && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-slate-200 text-center animate-in fade-in zoom-in-95">
              <Trash2 className="w-12 h-12 text-rose-600 mx-auto mb-3" />
              <h3 className="text-lg font-black text-slate-900">Delete Expense Record?</h3>
              <p className="text-xs text-slate-500 mt-1">
                This action cannot be undone and will update your net profit calculations.
              </p>
              <div className="flex justify-center gap-3 mt-6">
                <button
                  onClick={() => setDeletingId(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  disabled={deleting}
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-md cursor-pointer flex items-center gap-2"
                >
                  {deleting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Yes, Delete'}
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
