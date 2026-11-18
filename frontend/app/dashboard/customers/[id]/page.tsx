'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import {
  getCustomer,
  getPaymentHistory,
  recordPayment,
  updateCustomerWhatsappOptIn,
  type Customer,
  type CustomerPayment,
  type LedgerEntry,
  type Pagination,
} from '@/lib/api/customers';
import { getCustomerStatement } from '@/lib/api/payments';
import {
  ChevronLeft,
  Phone,
  BadgeCheck,
  IndianRupee,
  MessageCircle,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Pencil,
  CreditCard,
  User,
  ChevronRight,
  X,
  FileSpreadsheet,
} from 'lucide-react';

function formatINR(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(amount);
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

type Tab = 'overview' | 'ledger' | 'payments';

export default function CustomerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>('overview');

  // Payments & Ledger Tab
  const [payments, setPayments] = useState<CustomerPayment[]>([]);
  const [ledgerEntries, setLedgerEntries] = useState<LedgerEntry[]>([]);
  const [payPage, setPayPage] = useState(1);
  const [ledgerPage, setLedgerPage] = useState(1);
  const [payPagination, setPayPagination] = useState<Pagination | null>(null);
  const [ledgerPagination, setLedgerPagination] = useState<Pagination | null>(null);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [ledgerLoading, setLedgerLoading] = useState(false);

  // Record payment modal
  const [showPayModal, setShowPayModal] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [optInLoading, setOptInLoading] = useState(false);
  const [payNote, setPayNote] = useState('');
  const [payLoading, setPayLoading] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [paySuccess, setPaySuccess] = useState<string | null>(null);

  // Load customer
  const loadCustomer = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getCustomer(id);
      setCustomer(data.customer);
    } catch {
      setError('Customer account not found or failed to load.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadCustomer();
  }, [loadCustomer]);

  // Load payments
  const loadPayments = useCallback(async () => {
    setPaymentsLoading(true);
    try {
      const data = await getPaymentHistory(id, { page: payPage, limit: 15 });
      setPayments(data.payments);
      setPayPagination(data.pagination);
    } catch {
      // silent
    } finally {
      setPaymentsLoading(false);
    }
  }, [id, payPage]);

  // Load ledger
  const loadLedger = useCallback(async () => {
    setLedgerLoading(true);
    try {
      const data = await getCustomerStatement(id, { page: ledgerPage, limit: 15 });
      setLedgerEntries(data.statement as any);
      setLedgerPagination(data.pagination);
    } catch {
      // silent
    } finally {
      setLedgerLoading(false);
    }
  }, [id, ledgerPage]);

  useEffect(() => {
    if (activeTab === 'payments') loadPayments();
    if (activeTab === 'ledger') loadLedger();
  }, [activeTab, loadPayments, loadLedger]);

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(payAmount);
    if (!amount || amount <= 0) {
      setPayError('Enter a valid amount greater than ₹0');
      return;
    }
    setPayLoading(true);
    setPayError(null);
    try {
      const result = await recordPayment(id, { amount, note: payNote || undefined });
      setCustomer(result.customer);
      setPaySuccess(result.message);
      setPayAmount('');
      setPayNote('');

      if (activeTab === 'payments') loadPayments();
      if (activeTab === 'ledger') loadLedger();

      setTimeout(() => {
        setShowPayModal(false);
        setPaySuccess(null);
      }, 1800);
    } catch (err: any) {
      setPayError(err?.response?.data?.message || 'Payment failed');
    } finally {
      setPayLoading(false);
    }
  };

  const getWhatsAppLink = (c: Customer) => {
    const cleanPhone = c.phone.replace(/\D/g, '');
    const phoneWithCountry = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const text = encodeURIComponent(
      `Dear ${c.name}, your current outstanding balance with Mahalaxmi Enterprises is ${formatINR(c.outstandingBalance)}. ${c.creditLimit ? 'Credit limit: ' + formatINR(c.creditLimit) + '.' : ''} Kindly clear the pending dues at your earliest convenience. Thank you!`,
    );
    return `https://wa.me/${phoneWithCountry}?text=${text}`;
  };

  const handleToggleOptIn = async () => {
    if (!customer) return;
    setOptInLoading(true);
    try {
      const res = await updateCustomerWhatsappOptIn(customer.id, !customer.whatsappOptIn);
      setCustomer(res.customer);
    } catch (err: any) {
      alert(err?.response?.data?.message || 'Failed to update WhatsApp opt-in');
    } finally {
      setOptInLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-zinc-400">
        <Loader2 className="w-10 h-10 animate-spin text-blue-400" />
      </div>
    );
  }

  if (error || !customer) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100">
        <Navbar />
        <main className="max-w-3xl mx-auto px-6 pt-16 text-center">
          <AlertTriangle className="w-12 h-12 text-rose-400 mx-auto mb-4" />
          <p className="text-zinc-300 font-semibold">{error}</p>
          <button
            onClick={() => router.push('/dashboard/customers')}
            className="mt-6 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-xl transition"
          >
            Back to Customers
          </button>
        </main>
      </div>
    );
  }

  const overLimit =
    customer.creditLimit != null && customer.outstandingBalance > customer.creditLimit;

  const currentBal = customer.outstandingBalance;
  const payVal = parseFloat(payAmount) || 0;
  const remainingBal = Math.max(0, currentBal - payVal);

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-16">
      <Navbar />

      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-8">
        {/* Back */}
        <button
          onClick={() => router.push('/dashboard/customers')}
          className="flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white mb-6 transition-colors font-semibold"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Customer List
        </button>

        {/* Credit limit warning */}
        {overLimit && (
          <div className="mb-6 flex items-start gap-3 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-semibold px-4 py-3.5 rounded-2xl shadow-lg">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
            <span>
              <strong className="text-white">Credit Limit Exceeded!</strong> Outstanding balance:{' '}
              <strong className="font-mono text-rose-400">{formatINR(customer.outstandingBalance)}</strong> / Limit:{' '}
              <strong className="font-mono">{formatINR(customer.creditLimit!)}</strong>
            </span>
          </div>
        )}

        {/* Profile Header Card */}
        <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl shadow-2xl mb-6 overflow-hidden">
          <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-blue-500/10 text-blue-400 border border-blue-500/20 flex items-center justify-center text-2xl font-bold">
                {customer.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-white">{customer.name}</h1>
                <div className="flex items-center gap-2 text-zinc-400 text-xs font-mono mt-0.5">
                  <Phone className="w-3.5 h-3.5" />
                  {customer.phone}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {customer.outstandingBalance > 0 && (
                <a
                  href={getWhatsAppLink(customer)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 text-xs font-bold rounded-xl transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp Reminder</span>
                </a>
              )}
              <button
                onClick={() => setShowPayModal(true)}
                className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-bold rounded-xl transition shadow-lg shadow-emerald-900/30 border border-emerald-500/30"
              >
                <IndianRupee className="w-4 h-4" />
                <span>Record Payment</span>
              </button>
              <button
                onClick={() => router.push(`/dashboard/customers/${id}/edit`)}
                className="flex items-center gap-1.5 px-3.5 py-2 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold rounded-xl transition border border-zinc-700"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>
            </div>
          </div>

          {/* Outstanding metrics banner */}
          <div className="px-6 py-5 grid grid-cols-2 sm:grid-cols-4 gap-4 bg-zinc-950/60">
            <div className="col-span-2 sm:col-span-1 bg-zinc-900/90 rounded-xl p-4 border border-zinc-800">
              <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">
                Outstanding Balance
              </p>
              <p
                className={`text-2xl font-extrabold font-mono ${
                  customer.outstandingBalance > 0
                    ? overLimit
                      ? 'text-rose-400'
                      : 'text-amber-400'
                    : 'text-emerald-400'
                }`}
              >
                {formatINR(customer.outstandingBalance)}
              </p>
            </div>
            <div className="bg-zinc-900/90 rounded-xl p-4 border border-zinc-800">
              <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">
                Credit Limit
              </p>
              <p className="text-lg font-bold font-mono text-white">
                {customer.creditLimit != null ? formatINR(customer.creditLimit) : '—'}
              </p>
            </div>
            <div className="bg-zinc-900/90 rounded-xl p-4 border border-zinc-800">
              <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">
                GSTIN Status
              </p>
              {customer.gstin ? (
                <span className="inline-flex items-center gap-1 text-xs font-bold text-blue-400">
                  <BadgeCheck className="w-3.5 h-3.5" />
                  {customer.gstin}
                </span>
              ) : (
                <span className="text-zinc-500 text-xs">B2C Unregistered</span>
              )}
            </div>
            <div className="bg-zinc-900/90 rounded-xl p-4 border border-zinc-800">
              <p className="text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1">
                Registered Date
              </p>
              <p className="text-xs font-bold text-white">
                {new Date(customer.createdAt).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-zinc-900/90 p-1.5 rounded-xl border border-zinc-800 mb-6 w-fit text-xs font-bold">
          {(
            [
              { key: 'overview', label: 'Customer Info', icon: User },
              { key: 'ledger', label: 'Financial Ledger', icon: FileSpreadsheet },
              { key: 'payments', label: 'Payment Logs', icon: CreditCard },
            ] as { key: Tab; label: string; icon: any }[]
          ).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setActiveTab(key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all ${
                activeTab === key
                  ? 'bg-blue-600 text-white shadow-md'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl shadow-xl p-6 space-y-4 text-xs divide-y divide-zinc-800/60">
            <Row label="Full Name" value={<span className="font-bold text-white">{customer.name}</span>} />
            <Row label="Phone Number" value={<span className="font-mono text-zinc-300">{customer.phone}</span>} />
            <Row label="Address" value={customer.address || '—'} />
            <Row
              label="GSTIN Number"
              value={
                customer.gstin ? (
                  <span className="font-mono font-bold text-blue-400">{customer.gstin}</span>
                ) : (
                  '—'
                )
              }
            />
            <Row
              label="WhatsApp Opt-in"
              value={
                <div className="flex items-center gap-3 justify-end">
                  <span
                    className={`flex items-center gap-1 font-bold ${
                      customer.whatsappOptIn ? 'text-emerald-400' : 'text-zinc-500'
                    }`}
                  >
                    {customer.whatsappOptIn ? (
                      <>
                        <CheckCircle2 className="w-4 h-4" /> Opted In
                      </>
                    ) : (
                      'Opted Out'
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleOptIn}
                    disabled={optInLoading}
                    title="Toggle WhatsApp Opt-in consent"
                    className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer disabled:opacity-50 ${
                      customer.whatsappOptIn ? 'bg-emerald-500' : 'bg-zinc-700'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                        customer.whatsappOptIn ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              }
            />
            <Row label="Last Updated" value={formatDate(customer.updatedAt)} />
          </div>
        )}

        {/* TAB 2: LEDGER */}
        {activeTab === 'ledger' && (
          <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl shadow-xl overflow-hidden">
            {ledgerLoading ? (
              <div className="flex items-center justify-center py-16 text-zinc-400 animate-pulse">
                <Loader2 className="w-7 h-7 animate-spin text-blue-400 mr-2" />
                Loading ledger entries...
              </div>
            ) : ledgerEntries.length === 0 ? (
              <div className="flex flex-col items-center py-16 text-center px-4">
                <FileSpreadsheet className="w-10 h-10 text-zinc-600 mb-3 opacity-50" />
                <p className="text-zinc-300 font-bold text-sm">No ledger transactions yet</p>
                <p className="text-zinc-500 text-xs mt-1">
                  Payments and credit billings will populate this ledger dynamically.
                </p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left text-zinc-300">
                    <thead className="bg-zinc-900/90 border-b border-zinc-800 font-bold text-zinc-400 uppercase">
                      <tr>
                        <th className="px-5 py-4">Date</th>
                        <th className="px-5 py-4">Description</th>
                        <th className="px-5 py-4 text-right text-emerald-400">Credit (−)</th>
                        <th className="px-5 py-4 text-right text-zinc-200">Debit (+)</th>
                        <th className="px-5 py-4 text-right">Running Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-800/60">
                      {ledgerEntries.map((l) => (
                        <tr key={l.id} className="hover:bg-zinc-800/40 transition-colors">
                          <td className="px-5 py-3.5 text-zinc-400 font-mono">
                            {formatDate(l.date)}
                          </td>
                          <td className="px-5 py-3.5 font-semibold text-white">
                            {l.description}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono font-bold text-emerald-400">
                            {l.credit > 0 ? `-${formatINR(l.credit)}` : '—'}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono font-bold text-zinc-200">
                            {l.debit > 0 ? `+${formatINR(l.debit)}` : '—'}
                          </td>
                          <td className="px-5 py-3.5 text-right font-mono font-extrabold text-white">
                            {formatINR(l.runningBalance)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {ledgerPagination && ledgerPagination.totalPages > 1 && (
                  <div className="flex items-center justify-between px-5 py-3 bg-zinc-900/90 border-t border-zinc-800 text-xs text-zinc-400">
                    <p>
                      Page {ledgerPage} of {ledgerPagination.totalPages}
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setLedgerPage((p) => Math.max(1, p - 1))}
                        disabled={ledgerPage === 1}
                        className="p-1 rounded border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 disabled:opacity-40"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setLedgerPage((p) => Math.min(ledgerPagination.totalPages, p + 1))}
                        disabled={ledgerPage === ledgerPagination.totalPages}
                        className="p-1 rounded border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 disabled:opacity-40"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* TAB 3: PAYMENTS LOG */}
        {activeTab === 'payments' && (
          <div className="bg-zinc-900/70 border border-zinc-800 rounded-2xl shadow-xl overflow-hidden">
            {paymentsLoading ? (
              <div className="flex items-center justify-center py-16 text-zinc-400 animate-pulse">
                <Loader2 className="w-7 h-7 animate-spin text-blue-400 mr-2" />
                Loading payment logs...
              </div>
            ) : payments.length === 0 ? (
              <div className="flex flex-col items-center py-16 text-center px-4">
                <CreditCard className="w-10 h-10 text-zinc-600 mb-3 opacity-50" />
                <p className="text-zinc-300 font-bold text-sm">No payments recorded</p>
                <p className="text-zinc-500 text-xs mt-1">
                  Click "Record Payment" above to credit funds against outstanding balance.
                </p>
              </div>
            ) : (
              <>
                <table className="w-full text-xs text-left text-zinc-300">
                  <thead className="bg-zinc-900/90 border-b border-zinc-800 font-bold text-zinc-400 uppercase">
                    <tr>
                      <th className="px-5 py-4">Date</th>
                      <th className="px-5 py-4 text-right">Amount Received</th>
                      <th className="px-5 py-4">Audit Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800/60">
                    {payments.map((p) => (
                      <tr key={p.id} className="hover:bg-zinc-800/40 transition-colors">
                        <td className="px-5 py-3.5 text-zinc-400 font-mono">
                          {formatDate(p.createdAt)}
                        </td>
                        <td className="px-5 py-3.5 text-right font-mono font-extrabold text-emerald-400">
                          +{formatINR(p.amount)}
                        </td>
                        <td className="px-5 py-3.5 text-zinc-300">
                          {p.note || <span className="text-zinc-600">—</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {payPagination && payPagination.totalPages > 1 && (
                  <div className="flex items-center justify-between px-5 py-3 bg-zinc-900/90 border-t border-zinc-800 text-xs text-zinc-400">
                    <p>
                      Page {payPage} of {payPagination.totalPages}
                    </p>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setPayPage((p) => Math.max(1, p - 1))}
                        disabled={payPage === 1}
                        className="p-1 rounded border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 disabled:opacity-40"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setPayPage((p) => Math.min(payPagination.totalPages, p + 1))}
                        disabled={payPage === payPagination.totalPages}
                        className="p-1 rounded border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 disabled:opacity-40"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>

      {/* Record Payment Modal */}
      {showPayModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50 px-4">
          <div className="bg-zinc-900 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-zinc-800">
            <div className="flex items-center justify-between px-6 py-4 bg-zinc-950 text-white border-b border-zinc-800">
              <h2 className="text-base font-bold flex items-center gap-2">
                <IndianRupee className="w-5 h-5 text-emerald-400" />
                Record Customer Payment
              </h2>
              <button
                onClick={() => {
                  setShowPayModal(false);
                  setPayError(null);
                  setPaySuccess(null);
                  setPayAmount('');
                  setPayNote('');
                }}
                className="text-zinc-400 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRecordPayment} className="p-6 space-y-4 text-xs">
              {/* Live Preview Card */}
              <div className="bg-zinc-950 rounded-xl p-4 border border-zinc-800 space-y-2">
                <div className="flex justify-between items-center text-zinc-400 font-semibold">
                  <span>Current Outstanding:</span>
                  <span className="font-mono font-bold text-amber-400">
                    {formatINR(currentBal)}
                  </span>
                </div>
                <div className="flex justify-between items-center text-zinc-400 font-semibold">
                  <span>Payment Amount:</span>
                  <span className="font-mono font-bold text-emerald-400">
                    -{formatINR(payVal)}
                  </span>
                </div>
                <div className="pt-2 border-t border-zinc-800 flex justify-between items-center font-bold">
                  <span className="text-zinc-200">New Remaining Balance:</span>
                  <span className="font-mono text-sm text-white">
                    {formatINR(remainingBal)}
                  </span>
                </div>
              </div>

              {payError && (
                <div className="flex items-center gap-2 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-semibold px-3 py-2.5 rounded-xl">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  {payError}
                </div>
              )}
              {paySuccess && (
                <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold px-3 py-2.5 rounded-xl">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                  {paySuccess}
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  Amount Received (₹) <span className="text-rose-400">*</span>
                </label>
                <div className="relative">
                  <IndianRupee className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none" />
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    required
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full pl-10 pr-4 py-2.5 border border-zinc-800 bg-zinc-950 rounded-xl text-sm font-mono font-bold text-white focus:outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-zinc-300 mb-1">
                  Audit Note (optional)
                </label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  placeholder="e.g. Cash payment, GPay / UPI Ref"
                  className="w-full px-3.5 py-2.5 border border-zinc-800 bg-zinc-950 rounded-xl text-xs text-white placeholder-zinc-600 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowPayModal(false)}
                  className="flex-1 py-2.5 border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-semibold text-xs rounded-xl transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={payLoading}
                  className="flex-1 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-900/30"
                >
                  {payLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  <span>{payLoading ? 'Recording…' : 'Confirm Payment'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-zinc-800/60 last:border-0">
      <span className="text-xs font-bold text-zinc-400 min-w-[130px]">{label}</span>
      <span className="text-xs text-zinc-200 text-right">{value}</span>
    </div>
  );
}
