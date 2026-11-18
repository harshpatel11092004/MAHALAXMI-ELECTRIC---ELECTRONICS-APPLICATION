'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { getPurchases, type Purchase } from '@/lib/api/purchases';
import { ShoppingCart, Plus, Search, Loader2, AlertTriangle, ChevronLeft, ChevronRight, Filter } from 'lucide-react';

function formatINR(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);
}
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}
const STATUS_STYLES: Record<string, string> = {
  UNPAID: 'bg-red-100 text-red-700 border-red-200',
  PARTIAL: 'bg-amber-100 text-amber-700 border-amber-200',
  PAID: 'bg-emerald-100 text-emerald-700 border-emerald-200',
};

export default function PurchasesPage() {
  const router = useRouter();
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const d = await getPurchases({ search, status: statusFilter || undefined, page, limit: 15 });
      setPurchases(d.purchases); setTotalPages(d.pagination.totalPages); setTotal(d.pagination.total);
    } catch (e: any) { setError(e?.response?.data?.message || 'Failed to load purchases'); }
    finally { setLoading(false); }
  }, [search, statusFilter, page]);

  useEffect(() => { fetch(); }, [fetch]);
  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center"><ShoppingCart className="w-5 h-5" /></span>
              Purchase History
            </h1>
            <p className="text-slate-500 text-sm mt-1">{total} purchase{total !== 1 ? 's' : ''} recorded</p>
          </div>
          <button onClick={() => router.push('/dashboard/purchases/new')}
            className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl transition shadow-sm">
            <Plus className="w-4 h-4" /> New Purchase Entry
          </button>
        </div>

        {/* Search + filter row */}
        <div className="flex flex-col sm:flex-row gap-3 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <input type="text" placeholder="Search purchase # or invoice ref…" value={searchInput} onChange={e => setSearchInput(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm" />
          </div>
          <div className="relative">
            <Filter className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
            <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
              className="pl-10 pr-8 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-sm appearance-none cursor-pointer">
              <option value="">All Status</option>
              <option value="UNPAID">Unpaid</option>
              <option value="PARTIAL">Partial</option>
              <option value="PAID">Paid</option>
            </select>
          </div>
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />{error}
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-indigo-600" /></div>
          ) : purchases.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center px-4">
              <ShoppingCart className="w-14 h-14 text-slate-200 mb-4" />
              <h3 className="text-lg font-bold text-slate-700 mb-1">{search || statusFilter ? 'No purchases found' : 'No purchases yet'}</h3>
              <p className="text-slate-400 text-sm mb-6">{search || statusFilter ? 'Try adjusting your search or filter.' : 'Record your first purchase to track stock and payables.'}</p>
              {!search && !statusFilter && (
                <button onClick={() => router.push('/dashboard/purchases/new')}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white text-sm font-semibold rounded-xl">
                  <Plus className="w-4 h-4" /> New Purchase Entry
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    {['Purchase #', 'Date', 'Supplier', 'Invoice Ref', 'Items', 'Total', 'Paid', 'Balance', 'Status'].map(h => (
                      <th key={h} className={`px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide ${['Total', 'Paid', 'Balance'].includes(h) ? 'text-right' : 'text-left'}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {purchases.map(p => (
                    <tr key={p.id} className="hover:bg-slate-50 cursor-pointer transition-colors" onClick={() => router.push(`/dashboard/purchases/${p.id}`)}>
                      <td className="px-5 py-4 font-mono text-xs font-bold text-indigo-700">{p.purchaseNo}</td>
                      <td className="px-5 py-4 text-slate-500 text-xs whitespace-nowrap">{formatDate(p.date)}</td>
                      <td className="px-5 py-4 font-semibold text-slate-900">{p.supplier?.name}</td>
                      <td className="px-5 py-4 text-slate-500 text-xs">{p.invoiceRef || '—'}</td>
                      <td className="px-5 py-4 text-slate-600">{(p as any)._count?.items ?? '—'}</td>
                      <td className="px-5 py-4 text-right font-semibold text-slate-900">{formatINR(p.total)}</td>
                      <td className="px-5 py-4 text-right text-emerald-600 font-semibold">{formatINR(p.amountPaid)}</td>
                      <td className="px-5 py-4 text-right font-semibold text-orange-600">{formatINR(p.total - p.amountPaid)}</td>
                      <td className="px-5 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${STATUS_STYLES[p.paymentStatus]}`}>{p.paymentStatus}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4">
            <p className="text-xs text-slate-500">Page {page} of {totalPages}</p>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 transition"><ChevronLeft className="w-4 h-4 text-slate-600" /></button>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 transition"><ChevronRight className="w-4 h-4 text-slate-600" /></button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
