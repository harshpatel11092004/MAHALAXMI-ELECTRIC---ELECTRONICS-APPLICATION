'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { getInvoices, getInvoicePdfUrl, deleteInvoice, cancelInvoice, sendWhatsAppInvoice, getWhatsAppShareUrl, type Invoice } from '@/lib/api/billing';
import {
  FileText, Search, Filter, Download, Eye, Loader2,
  Receipt, CreditCard, Banknote, Smartphone, ChevronLeft,
  ChevronRight, Calendar, ShoppingCart, AlertTriangle, Trash2,
  X, AlertCircle, Send,
} from 'lucide-react';

const PAYMENT_MODE_CONFIG: Record<string, { label: string; color: string }> = {
  CASH:   { label: 'Cash',   color: 'bg-emerald-100 text-emerald-800' },
  UPI:    { label: 'UPI',    color: 'bg-violet-100 text-violet-800' },
  CARD:   { label: 'Card',   color: 'bg-blue-100 text-blue-800' },
  CREDIT: { label: 'Credit', color: 'bg-amber-100 text-amber-800' },
};

const STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  PAID:    { label: 'Paid',    color: 'bg-emerald-100 text-emerald-800' },
  UNPAID:  { label: 'Unpaid',  color: 'bg-red-100 text-red-700' },
  PARTIAL: { label: 'Partial', color: 'bg-amber-100 text-amber-800' },
};

export default function InvoiceListPage() {
  const router = useRouter();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });

  // Filters state
  const [search, setSearch] = useState('');
  const [paymentModeFilter, setPaymentModeFilter] = useState('');
  const [invoiceTypeFilter, setInvoiceTypeFilter] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  // Delete modal state
  const [deleteTarget, setDeleteTarget] = useState<Invoice | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteReason, setDeleteReason] = useState('Wrong invoice entry');
  const [toastMessage, setToastMessage] = useState('');

  const handleDeleteInvoice = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await deleteInvoice(deleteTarget.id, deleteReason);
      setToastMessage(`Invoice ${deleteTarget.invoiceNo} deleted permanently and stock returned to inventory.`);
      setDeleteTarget(null);
      fetchInvoices();
      setTimeout(() => setToastMessage(''), 4000);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to delete invoice');
    } finally {
      setDeleting(false);
    }
  };

  const fetchInvoices = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getInvoices({
        search: search || undefined,
        paymentMode: paymentModeFilter || undefined,
        invoiceType: invoiceTypeFilter || undefined,
        dateFrom: dateFrom || undefined,
        dateTo: dateTo || undefined,
        page,
        limit: 20,
      });
      setInvoices(res.invoices);
      setPagination(res.pagination);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load invoices');
    } finally {
      setLoading(false);
    }
  }, [search, paymentModeFilter, invoiceTypeFilter, dateFrom, dateTo, page]);

  useEffect(() => {
    const t = setTimeout(fetchInvoices, 300);
    return () => clearTimeout(t);
  }, [fetchInvoices]);

  const totalRevenue = invoices.reduce((s, inv) => s + inv.total, 0);

  return (
    <div className="min-h-screen bg-slate-50 pb-10">
      <Navbar />

      <main className="max-w-7xl mx-auto px-6 pt-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <button
              onClick={() => router.push('/dashboard/billing')}
              className="w-9 h-9 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:bg-slate-50 transition cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <div className="w-10 h-10 bg-brand-700 rounded-xl flex items-center justify-center shadow-md shadow-brand-700/20">
              <Receipt className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900">Invoice History</h1>
              <p className="text-xs text-slate-500">{pagination.total} invoices found</p>
            </div>
          </div>
          <button
            onClick={() => router.push('/dashboard/billing')}
            className="flex items-center gap-2 px-4 py-2 bg-brand-700 hover:bg-brand-800 text-white rounded-xl text-sm font-bold transition shadow-md shadow-brand-700/20 cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4" />
            New Sale
          </button>
        </div>

        {/* Stats bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          {[
            { label: 'Total Invoices', value: pagination.total, icon: <FileText className="w-5 h-5" />, color: 'text-brand-700 bg-brand-50 border-brand-200' },
            { label: 'Page Revenue', value: `₹${totalRevenue.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, icon: <Banknote className="w-5 h-5" />, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
            { label: 'Cash Sales', value: invoices.filter((i) => i.paymentMode === 'CASH').length, icon: <Banknote className="w-4 h-4" />, color: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
            { label: 'Credit Sales', value: invoices.filter((i) => i.paymentMode === 'CREDIT').length, icon: <CreditCard className="w-4 h-4" />, color: 'text-amber-700 bg-amber-50 border-amber-200' },
          ].map((stat) => (
            <div key={stat.label} className={`glass-card rounded-xl p-4 border ${stat.color} flex items-center gap-3`}>
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${stat.color}`}>
                {stat.icon}
              </div>
              <div>
                <p className="text-xs font-medium opacity-70">{stat.label}</p>
                <p className="font-extrabold text-lg leading-tight">{stat.value}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Filter bar */}
        <div className="glass-card rounded-2xl p-4 border border-slate-200 shadow-sm mb-5">
          <div className="flex flex-wrap gap-3">
            {/* Search */}
            <div className="flex-1 min-w-52 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search invoice no, customer…"
                className="w-full pl-9 pr-4 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white"
              />
            </div>

            {/* Invoice Type filter */}
            <select
              value={invoiceTypeFilter}
              onChange={(e) => { setInvoiceTypeFilter(e.target.value); setPage(1); }}
              className="px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white cursor-pointer"
            >
              <option value="">All Invoice Types</option>
              <option value="TAX_INVOICE">Tax Invoice (GST)</option>
              <option value="BILL_OF_SUPPLY">Bill of Supply (Exempt)</option>
            </select>

            {/* Payment mode filter */}
            <select
              value={paymentModeFilter}
              onChange={(e) => { setPaymentModeFilter(e.target.value); setPage(1); }}
              className="px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white cursor-pointer"
            >
              <option value="">All Modes</option>
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="CARD">Card</option>
              <option value="CREDIT">Credit</option>
            </select>

            {/* Date from */}
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-slate-400" />
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
                className="px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white cursor-pointer"
              />
              <span className="text-slate-400 text-xs">to</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
                className="px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-400 bg-white cursor-pointer"
              />
            </div>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="flex items-center justify-center py-20 text-slate-500">
            <Loader2 className="w-8 h-8 animate-spin mr-3 text-brand-600" />
            Loading invoices…
          </div>
        ) : error ? (
          <div className="flex items-center gap-2 py-10 text-red-600 justify-center">
            <AlertTriangle className="w-5 h-5" />
            {error}
          </div>
        ) : invoices.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-400">
            <FileText className="w-14 h-14 mb-3 opacity-30" />
            <p className="font-semibold">No invoices found</p>
            <p className="text-sm mt-1">Try adjusting your search filters</p>
          </div>
        ) : (
          <div className="glass-card rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200">
                <tr className="text-xs font-bold text-slate-500 uppercase">
                  <th className="px-5 py-3.5 text-left">Invoice No</th>
                  <th className="px-4 py-3.5 text-left">Type</th>
                  <th className="px-4 py-3.5 text-left">Customer</th>
                  <th className="px-4 py-3.5 text-left">Date</th>
                  <th className="px-4 py-3.5 text-center">Items</th>
                  <th className="px-4 py-3.5 text-center">Mode</th>
                  <th className="px-4 py-3.5 text-center">Status</th>
                  <th className="px-4 py-3.5 text-right">Total</th>
                  <th className="px-4 py-3.5 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-slate-50/70 transition group">
                    <td className="px-5 py-3.5">
                      <span className="font-mono font-bold text-brand-700 text-xs">{inv.invoiceNo}</span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                        inv.invoiceType === 'BILL_OF_SUPPLY'
                          ? 'bg-amber-100 text-amber-800 border border-amber-200'
                          : 'bg-blue-100 text-blue-800 border border-blue-200'
                      }`}>
                        {inv.invoiceType === 'BILL_OF_SUPPLY' ? 'Bill of Supply' : 'Tax Invoice'}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-slate-900 text-sm">{inv.customerName}</p>
                      {inv.customerPhone && (
                        <p className="text-xs text-slate-400">{inv.customerPhone}</p>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-slate-700 text-xs">
                        {new Date(inv.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                      </p>
                      <p className="text-slate-400 text-xs">
                        {new Date(inv.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span className="text-slate-600 font-medium">{inv._count?.items ?? '—'}</span>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span className={`px-2 py-1 rounded-full text-xs font-bold ${PAYMENT_MODE_CONFIG[inv.paymentMode]?.color}`}>
                        {PAYMENT_MODE_CONFIG[inv.paymentMode]?.label}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span className={`px-2 py-1 rounded-full text-xs font-bold ${STATUS_CONFIG[inv.paymentStatus]?.color}`}>
                        {STATUS_CONFIG[inv.paymentStatus]?.label}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <span className="font-extrabold text-slate-900">
                        ₹{inv.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex items-center justify-center gap-1">
                        <button
                          onClick={() => router.push(`/dashboard/billing/invoices/${inv.id}`)}
                          className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-brand-100 text-slate-500 hover:text-brand-700 flex items-center justify-center transition cursor-pointer"
                          title="View Invoice Details"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => {
                            let phone = inv.customerPhone;
                            if (!phone || !phone.trim()) {
                              const inputPhone = prompt('Enter customer WhatsApp mobile number (10 digits):', '');
                              if (!inputPhone) return;
                              phone = inputPhone;
                            }
                            const cleanPhone = phone.replace(/\D/g, '');
                            if (cleanPhone.length < 10) {
                              alert('Please enter a valid 10-digit mobile number');
                              return;
                            }
                            const url = getWhatsAppShareUrl({
                              id: inv.id,
                              invoiceNo: inv.invoiceNo,
                              customerName: inv.customerName,
                              customerPhone: cleanPhone,
                              total: inv.total,
                              paymentMode: inv.paymentMode,
                              date: inv.date,
                            });
                            sendWhatsAppInvoice(inv.id).catch(() => {});
                            if (url) window.open(url, '_blank');
                          }}
                          className="w-8 h-8 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-600 hover:text-emerald-800 flex items-center justify-center transition cursor-pointer border border-emerald-200"
                          title="Send WhatsApp PDF Invoice"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                        <a
                          href={getInvoicePdfUrl(inv.id)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-blue-100 text-slate-500 hover:text-blue-700 flex items-center justify-center transition"
                          title="Download A4 PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </a>
                        <button
                          onClick={() => setDeleteTarget(inv)}
                          className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-red-100 text-slate-500 hover:text-red-600 flex items-center justify-center transition cursor-pointer"
                          title="Delete / Cancel Invoice"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {deleteTarget && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl border border-slate-100 animate-in fade-in zoom-in duration-150">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-100 flex items-center justify-center text-red-600">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-extrabold text-slate-900">Delete Invoice?</h3>
                    <p className="text-xs text-slate-500">{deleteTarget.invoiceNo}</p>
                  </div>
                </div>
                <button
                  onClick={() => setDeleteTarget(null)}
                  className="w-8 h-8 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="bg-amber-50 rounded-xl p-3.5 border border-amber-200 text-amber-900 text-xs mb-4 space-y-1">
                <p className="font-bold flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                  Stock Reversion & Ledger Update:
                </p>
                <p className="opacity-90 pl-5">
                  Deleting this invoice will automatically return all billed items back to inventory stock and adjust the customer balance.
                </p>
              </div>

              <div className="mb-5">
                <label className="block text-xs font-bold text-slate-700 mb-1">Deletion Reason</label>
                <input
                  type="text"
                  value={deleteReason}
                  onChange={(e) => setDeleteReason(e.target.value)}
                  placeholder="e.g. Wrong invoice entry, customer return..."
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-400 bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5">
                <button
                  onClick={() => setDeleteTarget(null)}
                  disabled={deleting}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDeleteInvoice}
                  disabled={deleting}
                  className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-bold shadow-md shadow-red-600/20 flex items-center gap-2 transition cursor-pointer"
                >
                  {deleting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Deleting…
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-4 h-4" />
                      Delete Invoice
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Toast Notification */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 bg-slate-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-xl flex items-center gap-2 z-50 animate-in fade-in slide-in-from-bottom duration-200">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            {toastMessage}
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between mt-5">
            <p className="text-sm text-slate-500">
              Showing {(pagination.page - 1) * pagination.limit + 1}–
              {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={pagination.page === 1}
                className="w-9 h-9 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="px-4 h-9 flex items-center justify-center rounded-xl bg-brand-700 text-white font-bold text-sm">
                {pagination.page}
              </span>
              <button
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                disabled={pagination.page >= pagination.totalPages}
                className="w-9 h-9 rounded-xl border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
