'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import {
  getSupplier, getSupplierPayments, recordSupplierPayment,
  type Supplier, type SupplierPayment, type Pagination,
} from '@/lib/api/suppliers';
import { getPurchases, type Purchase } from '@/lib/api/purchases';
import { getSupplierStatement, StatementEntry } from '@/lib/api/payments';
import {
  ChevronLeft, Phone, MapPin, BadgeCheck, IndianRupee, Pencil,
  Loader2, AlertTriangle, CheckCircle2, CreditCard, ShoppingCart, X,
  ChevronRight, Truck, Package, FileSpreadsheet,
} from 'lucide-react';

function formatINR(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);
}
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

const STATUS_STYLES: Record<string, string> = {
  UNPAID: 'bg-red-100 text-red-700',
  PARTIAL: 'bg-amber-100 text-amber-700',
  PAID: 'bg-emerald-100 text-emerald-700',
};

type Tab = 'overview' | 'statement' | 'payments' | 'purchases';

export default function SupplierDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('overview');

  // Ledger Statement
  const [statement, setStatement] = useState<StatementEntry[]>([]);
  const [stmtPage, setStmtPage] = useState(1);
  const [stmtPag, setStmtPag] = useState<Pagination | null>(null);
  const [stmtLoading, setStmtLoading] = useState(false);

  // Payments
  const [payments, setPayments] = useState<SupplierPayment[]>([]);
  const [payPage, setPayPage] = useState(1);
  const [payPag, setPayPag] = useState<Pagination | null>(null);
  const [paymentsLoading, setPaymentsLoading] = useState(false);

  // Purchases
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [purPag, setPurPag] = useState<Pagination | null>(null);
  const [purPage, setPurPage] = useState(1);
  const [purchasesLoading, setPurchasesLoading] = useState(false);

  // Payment modal
  const [showModal, setShowModal] = useState(false);
  const [payAmount, setPayAmount] = useState('');
  const [payNote, setPayNote] = useState('');
  const [payPurchaseId, setPayPurchaseId] = useState('');
  const [payLoading, setPayLoading] = useState(false);
  const [payError, setPayError] = useState<string | null>(null);
  const [paySuccess, setPaySuccess] = useState<string | null>(null);

  useEffect(() => {
    getSupplier(id).then(d => setSupplier(d.supplier)).catch(() => setError('Supplier not found.')).finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (tab !== 'statement') return;
    setStmtLoading(true);
    getSupplierStatement(id, { page: stmtPage, limit: 15 })
      .then(d => { setStatement(d.statement); setStmtPag(d.pagination); })
      .finally(() => setStmtLoading(false));
  }, [tab, id, stmtPage]);

  useEffect(() => {
    if (tab !== 'payments') return;
    setPaymentsLoading(true);
    getSupplierPayments(id, { page: payPage, limit: 15 })
      .then(d => { setPayments(d.payments); setPayPag(d.pagination); })
      .finally(() => setPaymentsLoading(false));
  }, [tab, id, payPage]);

  useEffect(() => {
    if (tab !== 'purchases') return;
    setPurchasesLoading(true);
    getPurchases({ supplierId: id, page: purPage, limit: 15 })
      .then(d => { setPurchases(d.purchases); setPurPag(d.pagination); })
      .finally(() => setPurchasesLoading(false));
  }, [tab, id, purPage]);

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = parseFloat(payAmount);
    if (!amount || amount <= 0) { setPayError('Enter a valid amount'); return; }
    setPayLoading(true); setPayError(null);
    try {
      const res = await recordSupplierPayment(id, { amount, purchaseId: payPurchaseId || undefined, note: payNote || undefined });
      setSupplier(res.supplier);
      setPaySuccess(res.message);
      setPayAmount(''); setPayNote(''); setPayPurchaseId('');
      if (tab === 'payments') {
        const d = await getSupplierPayments(id, { page: 1, limit: 15 });
        setPayments(d.payments); setPayPag(d.pagination); setPayPage(1);
      }
      setTimeout(() => { setShowModal(false); setPaySuccess(null); }, 1800);
    } catch (err: any) { setPayError(err?.response?.data?.message || 'Payment failed'); }
    finally { setPayLoading(false); }
  };

  if (loading) return <div className="min-h-screen bg-slate-50 flex items-center justify-center"><Loader2 className="w-10 h-10 animate-spin text-orange-600" /></div>;
  if (error || !supplier) return (
    <div className="min-h-screen bg-slate-50"><Navbar />
      <main className="max-w-3xl mx-auto px-6 pt-12 text-center">
        <AlertTriangle className="w-10 h-10 text-red-400 mx-auto mb-3" />
        <p className="text-slate-700 font-semibold">{error}</p>
        <button onClick={() => router.push('/dashboard/suppliers')} className="mt-4 px-4 py-2 bg-orange-600 text-white text-sm rounded-xl">Back</button>
      </main>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-8">
        <button onClick={() => router.push('/dashboard/suppliers')}
          className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-orange-700 mb-6 transition-colors">
          <ChevronLeft className="w-4 h-4" /> Back to Suppliers
        </button>

        {/* Profile card */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm mb-6 overflow-hidden">
          <div className="px-6 py-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-orange-100 text-orange-700 flex items-center justify-center text-2xl font-bold">
                {supplier.name.charAt(0).toUpperCase()}
              </div>
              <div>
                <h1 className="text-xl font-extrabold text-slate-900">{supplier.name}</h1>
                <div className="flex items-center gap-2 text-slate-500 text-sm mt-0.5">
                  <Phone className="w-3.5 h-3.5" />{supplier.phone}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setShowModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold rounded-xl transition">
                <IndianRupee className="w-4 h-4" /> Pay Supplier
              </button>
              <button onClick={() => router.push(`/dashboard/suppliers/${id}/edit`)}
                className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 hover:border-orange-300 text-slate-700 text-sm font-semibold rounded-xl transition">
                <Pencil className="w-4 h-4" /> Edit
              </button>
            </div>
          </div>

          <div className="px-6 py-5 grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div className="col-span-2 sm:col-span-1 bg-slate-50 rounded-xl p-4 border border-slate-100">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">Outstanding Payable</p>
              <p className={`text-2xl font-extrabold ${supplier.outstandingPayable > 0 ? 'text-orange-600' : 'text-emerald-600'}`}>
                {formatINR(supplier.outstandingPayable)}
              </p>
            </div>
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">GSTIN</p>
              {supplier.gstin ? (
                <span className="inline-flex items-center gap-1 text-sm font-semibold text-blue-700"><BadgeCheck className="w-4 h-4" />Registered</span>
              ) : <span className="text-slate-400 text-sm">None</span>}
            </div>
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-100">
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">Since</p>
              <p className="text-sm font-bold text-slate-700">{formatDate(supplier.createdAt)}</p>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 bg-slate-100 p-1 rounded-xl mb-6 w-fit">
          {([['overview', 'Overview', Truck], ['statement', 'Ledger Statement', FileSpreadsheet], ['payments', 'Payments', CreditCard], ['purchases', 'Purchases', ShoppingCart]] as [Tab, string, any][]).map(([k, l, Icon]) => (
            <button key={k} onClick={() => setTab(k)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all ${tab === k ? 'bg-white text-orange-700 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}>
              <Icon className="w-4 h-4" />{l}
            </button>
          ))}
        </div>

        {/* Overview */}
        {tab === 'overview' && (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-6 space-y-4">
            {[['Name', supplier.name], ['Phone', supplier.phone], ['Address', supplier.address || '—'], ['GSTIN', supplier.gstin || '—']].map(([l, v]) => (
              <div key={l} className="flex items-start justify-between gap-4 py-3 border-b border-slate-100 last:border-0">
                <span className="text-sm font-semibold text-slate-500 min-w-[130px]">{l}</span>
                <span className="text-sm text-slate-900 text-right font-mono">{v}</span>
              </div>
            ))}
          </div>
        )}

        {/* Statement */}
        {tab === 'statement' && (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden text-xs">
            {stmtLoading ? (
              <div className="flex items-center justify-center py-16"><Loader2 className="w-7 h-7 animate-spin text-orange-600" /></div>
            ) : statement.length === 0 ? (
              <div className="flex flex-col items-center py-16 text-center px-4">
                <FileSpreadsheet className="w-10 h-10 text-slate-200 mb-3" />
                <p className="text-slate-500 font-semibold">No ledger transactions</p>
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase">
                  <tr>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">Reference</th>
                    <th className="px-5 py-3">Description</th>
                    <th className="px-5 py-3 text-right text-emerald-700">Payment Out (−)</th>
                    <th className="px-5 py-3 text-right text-rose-700">Purchase In (+)</th>
                    <th className="px-5 py-3 text-right">Running Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {statement.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50">
                      <td className="px-5 py-3.5 font-mono text-slate-500">{formatDate(s.date)}</td>
                      <td className="px-5 py-3.5 font-bold">{s.type}</td>
                      <td className="px-5 py-3.5 font-mono text-slate-600">{s.reference}</td>
                      <td className="px-5 py-3.5 text-slate-700">{s.description}</td>
                      <td className="px-5 py-3.5 text-right font-mono font-bold text-emerald-600">
                        {s.credit > 0 ? `-${formatINR(s.credit)}` : '—'}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-bold text-rose-600">
                        {s.debit > 0 ? `+${formatINR(s.debit)}` : '—'}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-extrabold text-slate-900">
                        {formatINR(s.runningBalance)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Payments */}
        {tab === 'payments' && (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            {paymentsLoading ? (
              <div className="flex items-center justify-center py-16"><Loader2 className="w-7 h-7 animate-spin text-orange-600" /></div>
            ) : payments.length === 0 ? (
              <div className="flex flex-col items-center py-16 text-center px-4">
                <CreditCard className="w-10 h-10 text-slate-200 mb-3" />
                <p className="text-slate-500 font-semibold">No payments recorded</p>
                <p className="text-slate-400 text-sm mt-1">Use "Pay Supplier" to log a payment.</p>
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead><tr className="bg-slate-50 border-b border-slate-200">
                  {['Date', 'Amount', 'Purchase', 'Note'].map(h => <th key={h} className={`px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide ${h === 'Amount' ? 'text-right' : 'text-left'}`}>{h}</th>)}
                </tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map(p => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-5 py-4 text-slate-500 text-xs whitespace-nowrap">{formatDate(p.createdAt)}</td>
                      <td className="px-5 py-4 text-right font-semibold text-emerald-600">+{formatINR(p.amount)}</td>
                      <td className="px-5 py-4 text-slate-600 text-xs">{p.purchase?.purchaseNo || '—'}</td>
                      <td className="px-5 py-4 text-slate-600">{p.note || <span className="text-slate-300">—</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* Purchases */}
        {tab === 'purchases' && (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            {purchasesLoading ? (
              <div className="flex items-center justify-center py-16"><Loader2 className="w-7 h-7 animate-spin text-orange-600" /></div>
            ) : purchases.length === 0 ? (
              <div className="flex flex-col items-center py-16 text-center px-4">
                <Package className="w-10 h-10 text-slate-200 mb-3" />
                <p className="text-slate-500 font-semibold">No purchases yet</p>
                <button onClick={() => router.push('/dashboard/purchases/new')}
                  className="mt-4 px-4 py-2 bg-orange-600 text-white text-sm font-semibold rounded-xl">New Purchase Entry</button>
              </div>
            ) : (
              <>
                <table className="w-full text-sm">
                  <thead><tr className="bg-slate-50 border-b border-slate-200">
                    {['Purchase #', 'Date', 'Items', 'Total', 'Paid', 'Status', ''].map(h => <th key={h} className={`px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide ${['Total', 'Paid'].includes(h) ? 'text-right' : 'text-left'}`}>{h}</th>)}
                  </tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {purchases.map(pur => (
                      <tr key={pur.id} className="hover:bg-slate-50 cursor-pointer" onClick={() => router.push(`/dashboard/purchases/${pur.id}`)}>
                        <td className="px-5 py-4 font-mono text-xs text-brand-700 font-semibold">{pur.purchaseNo}</td>
                        <td className="px-5 py-4 text-slate-500 text-xs">{formatDate(pur.date)}</td>
                        <td className="px-5 py-4 text-slate-600">{(pur as any)._count?.items ?? '—'}</td>
                        <td className="px-5 py-4 text-right font-semibold">{formatINR(pur.total)}</td>
                        <td className="px-5 py-4 text-right text-emerald-600 font-semibold">{formatINR(pur.amountPaid)}</td>
                        <td className="px-5 py-4">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${STATUS_STYLES[pur.paymentStatus]}`}>{pur.paymentStatus}</span>
                        </td>
                        <td className="px-5 py-4 text-right">
                          <ChevronRight className="w-4 h-4 text-slate-400 inline-block" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {purPag && purPag.totalPages > 1 && (
                  <div className="flex items-center justify-between px-5 py-3 border-t border-slate-100">
                    <p className="text-xs text-slate-400">Page {purPage} of {purPag.totalPages}</p>
                    <div className="flex gap-2">
                      <button onClick={() => setPurPage(p => Math.max(1, p - 1))} disabled={purPage === 1} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"><ChevronLeft className="w-4 h-4" /></button>
                      <button onClick={() => setPurPage(p => Math.min(purPag.totalPages, p + 1))} disabled={purPage === purPag.totalPages} className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 disabled:opacity-40"><ChevronRight className="w-4 h-4" /></button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>

      {/* Payment modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center z-50 px-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
              <h2 className="text-lg font-bold text-slate-900">Pay Supplier</h2>
              <button onClick={() => { setShowModal(false); setPayError(null); setPaySuccess(null); setPayAmount(''); setPayNote(''); setPayPurchaseId(''); }} className="text-slate-400 hover:text-slate-600 transition"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={handlePay} className="p-6 space-y-4">
              <div className="bg-slate-50 rounded-xl px-4 py-3 flex items-center justify-between">
                <span className="text-xs text-slate-500 font-semibold">Outstanding</span>
                <span className="font-extrabold text-lg text-orange-600">{formatINR(supplier.outstandingPayable)}</span>
              </div>
              {payError && <div className="flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-sm px-3 py-2.5 rounded-xl"><AlertTriangle className="w-4 h-4" />{payError}</div>}
              {paySuccess && <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm px-3 py-2.5 rounded-xl"><CheckCircle2 className="w-4 h-4" />{paySuccess}</div>}
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Amount (₹) <span className="text-red-500">*</span></label>
                <div className="relative">
                  <IndianRupee className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input type="number" min="0.01" step="0.01" required value={payAmount} onChange={e => setPayAmount(e.target.value)} placeholder="0.00"
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500" />
                </div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1.5">Note (optional)</label>
                <input type="text" value={payNote} onChange={e => setPayNote(e.target.value)} placeholder="e.g. Cash, NEFT"
                  className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500" />
              </div>
              <button type="submit" disabled={payLoading}
                className="w-full py-2.5 bg-orange-600 hover:bg-orange-700 disabled:bg-slate-300 text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 transition">
                {payLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                {payLoading ? 'Recording…' : 'Confirm Payment'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
