'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { getSuppliers, deleteSupplier, type Supplier } from '@/lib/api/suppliers';
import {
  Truck, Plus, Search, Phone, BadgeCheck, IndianRupee,
  Eye, Pencil, Trash2, Loader2, ChevronLeft, ChevronRight,
  AlertTriangle,
} from 'lucide-react';

function formatINR(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);
}

export default function SuppliersPage() {
  const router = useRouter();
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchSuppliers = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const data = await getSuppliers({ search, page, limit: 15 });
      setSuppliers(data.suppliers);
      setTotalPages(data.pagination.totalPages);
      setTotal(data.pagination.total);
    } catch (e: any) { setError(e?.response?.data?.message || 'Failed to load suppliers'); }
    finally { setLoading(false); }
  }, [search, page]);

  useEffect(() => { fetchSuppliers(); }, [fetchSuppliers]);
  useEffect(() => {
    const t = setTimeout(() => { setSearch(searchInput); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  const handleDelete = async (id: string) => {
    setDeleteLoading(true);
    try { await deleteSupplier(id); setDeleteId(null); fetchSuppliers(); }
    catch (e: any) { setError(e?.response?.data?.message || 'Delete failed'); }
    finally { setDeleteLoading(false); }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center">
                <Truck className="w-5 h-5" />
              </span>
              Suppliers
            </h1>
            <p className="text-slate-500 text-sm mt-1">{total} supplier{total !== 1 ? 's' : ''} registered</p>
          </div>
          <button onClick={() => router.push('/dashboard/suppliers/new')}
            className="flex items-center gap-2 px-5 py-2.5 bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold rounded-xl transition shadow-sm">
            <Plus className="w-4 h-4" /> Add Supplier
          </button>
        </div>

        {/* Search */}
        <div className="relative mb-6">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
          <input type="text" placeholder="Search by name or phone…" value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500 shadow-sm" />
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />{error}
          </div>
        )}

        {/* Table */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-orange-600" /></div>
          ) : suppliers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center px-4">
              <Truck className="w-14 h-14 text-slate-200 mb-4" />
              <h3 className="text-lg font-bold text-slate-700 mb-1">{search ? 'No suppliers found' : 'No suppliers yet'}</h3>
              <p className="text-slate-400 text-sm mb-6">{search ? `No results for "${search}".` : 'Add your first supplier to start recording purchases.'}</p>
              {!search && (
                <button onClick={() => router.push('/dashboard/suppliers/new')}
                  className="flex items-center gap-2 px-4 py-2 bg-orange-600 text-white text-sm font-semibold rounded-xl">
                  <Plus className="w-4 h-4" /> Add Supplier
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    {['Supplier', 'Phone', 'GSTIN', 'Outstanding Payable', 'Actions'].map(h => (
                      <th key={h} className={`px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide ${h === 'Outstanding Payable' || h === 'Actions' ? 'text-right' : 'text-left'}`}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {suppliers.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-5 py-4 font-semibold text-slate-900">{s.name}</td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5 text-slate-600"><Phone className="w-3.5 h-3.5" />{s.phone}</div>
                      </td>
                      <td className="px-5 py-4">
                        {s.gstin ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-blue-50 text-blue-700 text-xs font-semibold rounded-full border border-blue-200">
                            <BadgeCheck className="w-3 h-3" /> GST
                          </span>
                        ) : <span className="text-slate-400 text-xs">—</span>}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <span className={`font-semibold ${s.outstandingPayable > 0 ? 'text-orange-600' : 'text-slate-400'}`}>
                          {s.outstandingPayable > 0 ? formatINR(s.outstandingPayable) : '—'}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button onClick={() => router.push(`/dashboard/suppliers/${s.id}`)} title="View"
                            className="p-1.5 rounded-lg hover:bg-orange-50 text-slate-500 hover:text-orange-700 transition-colors"><Eye className="w-4 h-4" /></button>
                          <button onClick={() => router.push(`/dashboard/suppliers/${s.id}/edit`)} title="Edit"
                            className="p-1.5 rounded-lg hover:bg-amber-50 text-slate-500 hover:text-amber-700 transition-colors"><Pencil className="w-4 h-4" /></button>
                          <button onClick={() => setDeleteId(s.id)} title="Delete"
                            className="p-1.5 rounded-lg hover:bg-red-50 text-slate-500 hover:text-red-600 transition-colors"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4">
            <p className="text-xs text-slate-500">Page {page} of {totalPages}</p>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition">
                <ChevronLeft className="w-4 h-4 text-slate-600" /></button>
              <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition">
                <ChevronRight className="w-4 h-4 text-slate-600" /></button>
            </div>
          </div>
        )}
      </main>

      {/* Delete modal */}
      {deleteId && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-2xl shadow-2xl p-6 max-w-sm w-full">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center"><Trash2 className="w-5 h-5 text-red-600" /></div>
              <h2 className="text-lg font-bold text-slate-900">Delete Supplier?</h2>
            </div>
            <p className="text-slate-600 text-sm mb-6">This will permanently delete the supplier and all related records. This cannot be undone.</p>
            <div className="flex gap-3">
              <button onClick={() => setDeleteId(null)} className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition">Cancel</button>
              <button onClick={() => handleDelete(deleteId)} disabled={deleteLoading}
                className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition">
                {deleteLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />} Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
