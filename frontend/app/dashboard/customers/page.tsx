'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import {
  getCustomers,
  getCustomerMetrics,
  exportCustomersCsv,
  deleteCustomer,
  type Customer,
  type CustomerMetrics,
} from '@/lib/api/customers';
import {
  Users,
  Plus,
  Search,
  Phone,
  Eye,
  Pencil,
  Trash2,
  Loader2,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  BadgeCheck,
  AlertTriangle,
  FileSpreadsheet,
  Wallet,
  ShieldAlert,
  UserPlus,
  RefreshCw,
} from 'lucide-react';

function formatINR(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

export default function CustomersPage() {
  const router = useRouter();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [metrics, setMetrics] = useState<CustomerMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [data, metricsData] = await Promise.all([
        getCustomers({ search, page, limit: 15 }),
        getCustomerMetrics(),
      ]);
      setCustomers(data.customers);
      setTotalPages(data.pagination.totalPages);
      setTotal(data.pagination.total);
      setMetrics(metricsData);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to load customers');
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  // Debounce search
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const handleDelete = async (id: string) => {
    setDeleteLoading(true);
    try {
      await deleteCustomer(id);
      setDeleteId(null);
      fetchCustomers();
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to delete customer');
    } finally {
      setDeleteLoading(false);
    }
  };

  const handleExportCsv = async () => {
    try {
      const csv = await exportCustomersCsv();
      const blob = new Blob([csv], { type: 'text/csv' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `customers_master_${new Date().toISOString().split('T')[0]}.csv`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to export CSV', err);
    }
  };

  const getWhatsAppLink = (customer: Customer) => {
    const cleanPhone = customer.phone.replace(/\D/g, '');
    const phoneWithCountry = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const text = encodeURIComponent(
      `Dear ${customer.name}, your current outstanding balance with Mahalaxmi Enterprises is ${formatINR(customer.outstandingBalance)}. ${customer.creditLimit ? 'Credit limit: ' + formatINR(customer.creditLimit) + '.' : ''} Kindly clear the pending dues at your earliest convenience. Thank you!`,
    );
    return `https://wa.me/${phoneWithCountry}?text=${text}`;
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-16">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 space-y-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800/80 pb-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400 mb-1">
              <button onClick={() => router.push('/dashboard')} className="hover:text-blue-400 transition">
                Dashboard
              </button>
              <span>/</span>
              <span className="text-zinc-200 font-bold">Customer Management</span>
            </div>
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-gradient-to-br from-blue-500/20 to-indigo-500/20 border border-blue-500/30 text-blue-400">
                <Users className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  Customer & Credit Management
                </h1>
                <p className="text-sm text-zinc-400">
                  Track customer credit accounts, ledger balances, and payment collections
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              onClick={fetchCustomers}
              className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-800 transition"
              title="Refresh Customers"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-300 text-xs font-semibold rounded-xl transition shadow-md"
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
              Export CSV
            </button>
            <button
              onClick={() => router.push('/dashboard/customers/new')}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold rounded-xl transition shadow-lg shadow-blue-900/30 border border-blue-500/30"
            >
              <Plus className="w-4 h-4" />
              Add Customer
            </button>
          </div>
        </div>

        {/* Metrics Cards Banner */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-zinc-900 via-zinc-900/90 to-amber-950/30 border border-amber-500/20 p-6 shadow-xl flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-amber-400 tracking-wider uppercase bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20 w-fit mb-3">
                Total Receivables
              </p>
              <p className="text-3xl font-extrabold text-white tracking-tight">
                {formatINR(metrics?.totalOutstanding || 0)}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <Wallet className="w-6 h-6" />
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-zinc-900 via-zinc-900/90 to-rose-950/30 border border-rose-500/20 p-6 shadow-xl flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-rose-400 tracking-wider uppercase bg-rose-500/10 px-2.5 py-1 rounded-full border border-rose-500/20 w-fit mb-3">
                Over-Limit Accounts
              </p>
              <p
                className={`text-3xl font-extrabold tracking-tight ${
                  (metrics?.overLimitCount || 0) > 0 ? 'text-rose-400' : 'text-white'
                }`}
              >
                {metrics?.overLimitCount || 0}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-rose-500/10 text-rose-400 border border-rose-500/20">
              <ShieldAlert className="w-6 h-6" />
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-zinc-900 via-zinc-900/90 to-blue-950/30 border border-blue-500/20 p-6 shadow-xl flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-blue-400 tracking-wider uppercase bg-blue-500/10 px-2.5 py-1 rounded-full border border-blue-500/20 w-fit mb-3">
                Total Customers
              </p>
              <p className="text-3xl font-extrabold text-white tracking-tight">
                {metrics?.totalCustomers || total}
              </p>
            </div>
            <div className="p-3 rounded-2xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Users className="w-6 h-6" />
            </div>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400 pointer-events-none" />
          <input
            type="text"
            placeholder="Search by customer name or phone number..."
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            className="w-full pl-11 pr-4 py-3 bg-zinc-900/90 border border-zinc-800 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-blue-500 transition shadow-inner"
          />
        </div>

        {/* Error */}
        {error && (
          <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            {error}
          </div>
        )}

        {/* Customer Table */}
        <div className="rounded-2xl bg-zinc-900/70 border border-zinc-800 overflow-hidden shadow-2xl">
          {loading ? (
            <div className="flex items-center justify-center py-20 text-zinc-400 animate-pulse">
              <Loader2 className="w-8 h-8 animate-spin text-blue-400 mr-3" />
              Loading customer accounts...
            </div>
          ) : customers.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center px-4">
              <div className="w-16 h-16 rounded-full bg-zinc-800/80 border border-zinc-700 flex items-center justify-center mb-4 text-zinc-400">
                <Users className="w-8 h-8" />
              </div>
              <h3 className="text-lg font-bold text-white mb-1">
                {search ? 'No matching customers found' : 'No customers registered yet'}
              </h3>
              <p className="text-zinc-400 text-sm mb-6 max-w-md">
                {search
                  ? `No accounts matched "${search}". Try a different name or phone number.`
                  : 'Add your first customer to start tracking credit limits, sales invoices, and receivables.'}
              </p>
              {!search && (
                <button
                  onClick={() => router.push('/dashboard/customers/new')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs font-bold rounded-xl transition shadow-lg shadow-blue-900/30"
                >
                  <Plus className="w-4 h-4" />
                  Add First Customer
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm text-zinc-300">
                <thead className="bg-zinc-900/90 text-xs font-semibold text-zinc-400 uppercase tracking-wider border-b border-zinc-800">
                  <tr>
                    <th className="px-6 py-4">Customer Name</th>
                    <th className="px-6 py-4">Phone</th>
                    <th className="px-6 py-4">GSTIN</th>
                    <th className="px-6 py-4 text-right">Outstanding</th>
                    <th className="px-6 py-4 text-right">Credit Limit</th>
                    <th className="px-6 py-4 text-center">WhatsApp</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60">
                  {customers.map((c) => {
                    const overLimit =
                      c.creditLimit !== null &&
                      c.creditLimit !== undefined &&
                      c.outstandingBalance > c.creditLimit;

                    return (
                      <tr key={c.id} className="hover:bg-zinc-800/40 transition-colors">
                        <td className="px-6 py-4 font-bold text-white whitespace-nowrap">
                          {c.name}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex items-center gap-1.5 text-zinc-400 font-mono text-xs">
                            <Phone className="w-3.5 h-3.5" />
                            {c.phone}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          {c.gstin ? (
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 bg-blue-500/10 text-blue-400 text-xs font-semibold rounded-full border border-blue-500/20">
                              <BadgeCheck className="w-3 h-3" />
                              GST
                            </span>
                          ) : (
                            <span className="text-zinc-500 text-xs">B2C</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <span
                            className={`font-mono font-extrabold ${
                              c.outstandingBalance > 0
                                ? overLimit
                                  ? 'text-rose-400'
                                  : 'text-amber-400'
                                : 'text-zinc-500'
                            }`}
                          >
                            {c.outstandingBalance > 0 ? formatINR(c.outstandingBalance) : '₹0.00'}
                          </span>
                          {overLimit && (
                            <AlertTriangle className="inline-block ml-1.5 w-3.5 h-3.5 text-rose-400" />
                          )}
                        </td>
                        <td className="px-6 py-4 text-right font-mono text-zinc-400 whitespace-nowrap">
                          {c.creditLimit != null ? formatINR(c.creditLimit) : '—'}
                        </td>
                        <td className="px-6 py-4 text-center whitespace-nowrap">
                          {c.outstandingBalance > 0 ? (
                            <a
                              href={getWhatsAppLink(c)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 rounded-lg text-xs font-semibold transition"
                              title="Send WhatsApp Payment Reminder"
                            >
                              <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                              Remind
                            </a>
                          ) : c.whatsappOptIn ? (
                            <MessageCircle className="inline-block w-4 h-4 text-emerald-400" />
                          ) : (
                            <span className="text-zinc-600 text-xs">—</span>
                          )}
                        </td>
                        <td className="px-6 py-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              onClick={() => router.push(`/dashboard/customers/${c.id}`)}
                              title="View Customer Ledger & Profile"
                              className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-blue-400 transition"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => router.push(`/dashboard/customers/${c.id}/edit`)}
                              title="Edit Customer"
                              className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-amber-400 transition"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setDeleteId(c.id)}
                              title="Delete Customer"
                              className="p-2 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-rose-400 transition"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-6 py-4 bg-zinc-900/90 border-t border-zinc-800 text-xs text-zinc-400">
              <p>
                Showing Page {page} of {totalPages} ({total} Total Customers)
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-1.5 rounded-lg border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Delete Confirmation Modal */}
      {deleteId && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 px-4">
          <div className="bg-zinc-900 rounded-2xl shadow-2xl p-6 max-w-sm w-full border border-zinc-800">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-full bg-rose-500/10 text-rose-400 flex items-center justify-center border border-rose-500/20">
                <Trash2 className="w-5 h-5" />
              </div>
              <h2 className="text-lg font-bold text-white">Delete Customer?</h2>
            </div>
            <p className="text-zinc-400 text-xs mb-6">
              This action will permanently delete the customer account and their associated ledger entries.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setDeleteId(null)}
                className="flex-1 py-2.5 rounded-xl border border-zinc-800 text-zinc-300 font-semibold text-xs hover:bg-zinc-800 transition"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(deleteId)}
                disabled={deleteLoading}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white font-bold text-xs flex items-center justify-center gap-2 transition shadow-lg shadow-rose-900/30"
              >
                {deleteLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trash2 className="w-4 h-4" />
                )}
                <span>Delete</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
