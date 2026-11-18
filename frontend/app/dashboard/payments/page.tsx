'use me';
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  IndianRupee,
  ArrowDownLeft,
  ArrowUpRight,
  Receipt,
  PlusCircle,
  Clock,
  UserCheck,
  Truck,
  Sparkles,
  RefreshCw,
  Search,
  ExternalLink,
  ChevronRight,
  Wallet,
} from 'lucide-react';
import {
  getPaymentsSummary,
  PaymentsSummaryResponse,
  RecentActivityItem,
} from '@/lib/api/payments';

export default function PaymentsDashboardPage() {
  const [data, setData] = useState<PaymentsSummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchSummary = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await getPaymentsSummary();
      setData(res);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to load payments summary');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSummary();
  }, []);

  const formatMode = (modeStr?: string) => {
    if (!modeStr) return 'N/A';
    if (modeStr.startsWith('[')) {
      try {
        const splits = JSON.parse(modeStr);
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold bg-purple-500/10 text-purple-400 border border-purple-500/20">
            SPLIT ({splits.length})
          </span>
        );
      } catch {
        return modeStr;
      }
    }
    const colorMap: Record<string, string> = {
      CASH: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
      UPI: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
      CARD: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
      CREDIT: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
    };
    return (
      <span
        className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-semibold border ${
          colorMap[modeStr] || 'bg-zinc-800 text-zinc-300 border-zinc-700'
        }`}
      >
        {modeStr}
      </span>
    );
  };

  return (
    <div className="space-y-8 p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-gradient-to-br from-emerald-500/20 to-teal-500/20 border border-emerald-500/30 rounded-xl text-emerald-400">
              <Wallet className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white tracking-tight">
                Payments & Financial Ledger
              </h1>
              <p className="text-sm text-zinc-400">
                Track receivables, payables, customer collections, and supplier payouts
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchSummary}
            className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-800 transition"
            title="Refresh Data"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <Link
            href="/dashboard/payments/receive"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-semibold rounded-xl transition shadow-lg shadow-emerald-900/30 border border-emerald-500/30"
          >
            <ArrowDownLeft className="w-4 h-4" />
            Receive Payment
          </Link>
          <Link
            href="/dashboard/payments/pay-supplier"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white text-sm font-semibold rounded-xl transition shadow-lg shadow-rose-900/30 border border-rose-500/30"
          >
            <ArrowUpRight className="w-4 h-4" />
            Pay Supplier
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm">
          {error}
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Today's Collections */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-zinc-900 via-zinc-900/90 to-emerald-950/30 border border-emerald-500/20 p-6 shadow-xl">
          <div className="absolute top-0 right-0 p-8 opacity-10 text-emerald-400 pointer-events-none">
            <IndianRupee className="w-32 h-32" />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-400 tracking-wider uppercase bg-emerald-500/10 px-2.5 py-1 rounded-full border border-emerald-500/20">
              Today's Collections
            </span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
              <ArrowDownLeft className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold text-white tracking-tight">
              {loading ? (
                <span className="animate-pulse">₹...</span>
              ) : (
                `₹${(data?.todayCollections || 0).toLocaleString('en-IN')}`
              )}
            </div>
            <p className="text-xs text-zinc-400 mt-1">Total received today across all customers</p>
          </div>
        </div>

        {/* Total Receivables */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-zinc-900 via-zinc-900/90 to-amber-950/30 border border-amber-500/20 p-6 shadow-xl">
          <div className="absolute top-0 right-0 p-8 opacity-10 text-amber-400 pointer-events-none">
            <UserCheck className="w-32 h-32" />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-400 tracking-wider uppercase bg-amber-500/10 px-2.5 py-1 rounded-full border border-amber-500/20">
              Total Receivables
            </span>
            <div className="p-2 rounded-xl bg-amber-500/10 text-amber-400">
              <Receipt className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold text-white tracking-tight">
              {loading ? (
                <span className="animate-pulse">₹...</span>
              ) : (
                `₹${(data?.totalReceivables || 0).toLocaleString('en-IN')}`
              )}
            </div>
            <p className="text-xs text-zinc-400 mt-1">Total pending customer credit balances</p>
          </div>
        </div>

        {/* Total Payables */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-zinc-900 via-zinc-900/90 to-rose-950/30 border border-rose-500/20 p-6 shadow-xl">
          <div className="absolute top-0 right-0 p-8 opacity-10 text-rose-400 pointer-events-none">
            <Truck className="w-32 h-32" />
          </div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-400 tracking-wider uppercase bg-rose-500/10 px-2.5 py-1 rounded-full border border-rose-500/20">
              Total Payables
            </span>
            <div className="p-2 rounded-xl bg-rose-500/10 text-rose-400">
              <ArrowUpRight className="w-5 h-5" />
            </div>
          </div>
          <div className="mt-4">
            <div className="text-3xl font-extrabold text-white tracking-tight">
              {loading ? (
                <span className="animate-pulse">₹...</span>
              ) : (
                `₹${(data?.totalPayables || 0).toLocaleString('en-IN')}`
              )}
            </div>
            <p className="text-xs text-zinc-400 mt-1">Total pending supplier purchase balances</p>
          </div>
        </div>
      </div>

      {/* Quick Action Navigation Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link
          href="/dashboard/payments/receive"
          className="group p-5 rounded-2xl bg-zinc-900/80 border border-zinc-800 hover:border-emerald-500/40 transition-all shadow-md flex items-center justify-between"
        >
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-400 group-hover:scale-110 transition">
              <ArrowDownLeft className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-semibold text-white group-hover:text-emerald-400 transition">
                Record Customer Receipt
              </h3>
              <p className="text-xs text-zinc-400">
                Collect payment from customer for unpaid credit invoices with multi-mode split support
              </p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-zinc-500 group-hover:text-emerald-400 group-hover:translate-x-1 transition" />
        </Link>

        <Link
          href="/dashboard/payments/pay-supplier"
          className="group p-5 rounded-2xl bg-zinc-900/80 border border-zinc-800 hover:border-rose-500/40 transition-all shadow-md flex items-center justify-between"
        >
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-xl bg-rose-500/10 text-rose-400 group-hover:scale-110 transition">
              <ArrowUpRight className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-semibold text-white group-hover:text-rose-400 transition">
                Pay Supplier / Purchase Order
              </h3>
              <p className="text-xs text-zinc-400">
                Disburse payment to vendor against purchases with split payment options
              </p>
            </div>
          </div>
          <ChevronRight className="w-5 h-5 text-zinc-500 group-hover:text-rose-400 group-hover:translate-x-1 transition" />
        </Link>
      </div>

      {/* Recent Payments Feed */}
      <div className="rounded-2xl bg-zinc-900/70 border border-zinc-800 overflow-hidden shadow-xl">
        <div className="p-6 border-b border-zinc-800/80 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-emerald-400" />
            <h2 className="text-lg font-bold text-white">Recent Payment Activity</h2>
          </div>
          <span className="text-xs text-zinc-500">Real-time ledger updates</span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-zinc-500 animate-pulse">
            Loading recent transactions...
          </div>
        ) : !data?.recentActivity || data.recentActivity.length === 0 ? (
          <div className="p-12 text-center">
            <Receipt className="w-12 h-12 text-zinc-600 mx-auto mb-3 opacity-40" />
            <p className="text-zinc-400 text-sm">No payment transactions recorded yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-zinc-300">
              <thead className="bg-zinc-900/90 text-xs font-semibold text-zinc-400 uppercase tracking-wider border-b border-zinc-800">
                <tr>
                  <th className="px-6 py-4">Type</th>
                  <th className="px-6 py-4">Party Name</th>
                  <th className="px-6 py-4">Reference</th>
                  <th className="px-6 py-4">Mode</th>
                  <th className="px-6 py-4">Note</th>
                  <th className="px-6 py-4">Amount</th>
                  <th className="px-6 py-4 text-right">Date & Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/60">
                {data.recentActivity.map((item: RecentActivityItem) => (
                  <tr
                    key={item.id}
                    className="hover:bg-zinc-800/40 transition-colors"
                  >
                    <td className="px-6 py-4 whitespace-nowrap">
                      {item.type === 'CUSTOMER_RECEIPT' ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                          <ArrowDownLeft className="w-3.5 h-3.5" />
                          Collection
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-rose-500/10 text-rose-400 border border-rose-500/20">
                          <ArrowUpRight className="w-3.5 h-3.5" />
                          Payout
                        </span>
                      )}
                    </td>

                    <td className="px-6 py-4 font-semibold text-white whitespace-nowrap">
                      <Link
                        href={
                          item.type === 'CUSTOMER_RECEIPT'
                            ? `/dashboard/customers/${item.partyId}`
                            : `/dashboard/suppliers/${item.partyId}`
                        }
                        className="hover:underline flex items-center gap-1.5"
                      >
                        {item.partyName}
                        <ExternalLink className="w-3 h-3 text-zinc-500" />
                      </Link>
                    </td>

                    <td className="px-6 py-4 text-zinc-400 font-mono text-xs whitespace-nowrap">
                      {item.reference || '-'}
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap">
                      {formatMode(item.mode)}
                    </td>

                    <td className="px-6 py-4 text-zinc-400 max-w-xs truncate">
                      {item.note || '-'}
                    </td>

                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`font-bold ${
                          item.type === 'CUSTOMER_RECEIPT'
                            ? 'text-emerald-400'
                            : 'text-rose-400'
                        }`}
                      >
                        {item.type === 'CUSTOMER_RECEIPT' ? '+' : '-'}₹
                        {item.amount.toLocaleString('en-IN')}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-right text-zinc-400 text-xs whitespace-nowrap font-mono">
                      {new Date(item.date).toLocaleString('en-IN', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
