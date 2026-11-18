'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { getPurchase, type Purchase } from '@/lib/api/purchases';
import { ChevronLeft, Loader2, AlertTriangle, Package, Truck, IndianRupee, Calendar, FileText } from 'lucide-react';

function formatINR(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);
}
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
const STATUS_STYLES: Record<string, string> = {
  UNPAID: 'bg-red-100 text-red-700 border-red-200',
  PARTIAL: 'bg-amber-100 text-amber-700 border-amber-200',
  PAID: 'bg-emerald-100 text-emerald-700 border-emerald-200',
};

export default function PurchaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [purchase, setPurchase] = useState<Purchase | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getPurchase(id).then(d => setPurchase(d.purchase)).catch(() => setError('Purchase not found.')).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="min-h-screen bg-slate-50 flex items-center justify-center"><Loader2 className="w-10 h-10 animate-spin text-indigo-600" /></div>;
  if (error || !purchase) return (
    <div className="min-h-screen bg-slate-50"><Navbar />
      <main className="max-w-3xl mx-auto px-6 pt-12 text-center">
        <AlertTriangle className="w-10 h-10 text-red-400 mx-auto mb-3" />
        <p className="text-slate-700 font-semibold">{error}</p>
        <button onClick={() => router.push('/dashboard/purchases')} className="mt-4 px-4 py-2 bg-indigo-600 text-white text-sm rounded-xl">Back</button>
      </main>
    </div>
  );

  const balance = purchase.total - purchase.amountPaid;

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <Navbar />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 pt-8">
        <button onClick={() => router.push('/dashboard/purchases')} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-indigo-700 mb-6 transition-colors">
          <ChevronLeft className="w-4 h-4" /> Back to Purchases
        </button>

        {/* Header card */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm mb-6 overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <span className="font-mono text-lg font-extrabold text-indigo-700">{purchase.purchaseNo}</span>
                <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${STATUS_STYLES[purchase.paymentStatus]}`}>{purchase.paymentStatus}</span>
              </div>
              <div className="flex items-center gap-4 text-xs text-slate-500 flex-wrap">
                <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" />{formatDate(purchase.date)}</span>
                <span className="flex items-center gap-1"><Truck className="w-3.5 h-3.5" />{purchase.supplier?.name}</span>
                {purchase.invoiceRef && <span className="flex items-center gap-1"><FileText className="w-3.5 h-3.5" />Inv: {purchase.invoiceRef}</span>}
              </div>
            </div>
            <button onClick={() => router.push(`/dashboard/suppliers/${purchase.supplierId}`)}
              className="flex items-center gap-2 px-4 py-2 bg-orange-50 border border-orange-200 hover:border-orange-400 text-orange-700 text-sm font-semibold rounded-xl transition">
              <Truck className="w-4 h-4" /> View Supplier
            </button>
          </div>

          {/* Financials */}
          <div className="px-6 py-5 grid grid-cols-2 sm:grid-cols-4 gap-4">
            {[
              { label: 'Total', value: formatINR(purchase.total), color: 'text-slate-900' },
              { label: 'Amount Paid', value: formatINR(purchase.amountPaid), color: 'text-emerald-600' },
              { label: 'Balance Due', value: formatINR(balance), color: balance > 0 ? 'text-orange-600' : 'text-slate-400' },
              { label: 'Items', value: String(purchase.items?.length ?? 0), color: 'text-slate-700' },
            ].map(({ label, value, color }) => (
              <div key={label} className="bg-slate-50 rounded-xl p-4 border border-slate-100">
                <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-1">{label}</p>
                <p className={`text-xl font-extrabold ${color}`}>{value}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Items table */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden mb-6">
          <div className="px-5 py-4 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-700 flex items-center gap-2"><Package className="w-4 h-4 text-indigo-500" /> Purchase Items</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="bg-slate-50 border-b border-slate-200">
                {['Product', 'Barcode', 'Qty', 'Unit', 'Rate', 'Sell Price', 'Amount'].map(h => (
                  <th key={h} className={`px-5 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide ${['Rate', 'Sell Price', 'Amount'].includes(h) ? 'text-right' : 'text-left'}`}>{h}</th>
                ))}
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {purchase.items?.map(item => {
                  const barcodeStr = item.product.barcodes?.find(b => b.isPrimary)?.barcode || item.product.barcodes?.[0]?.barcode || '—';
                  return (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="px-5 py-4 font-semibold text-slate-900">{item.product.name}</td>
                      <td className="px-5 py-4 font-mono text-xs text-slate-500">{barcodeStr}</td>
                      <td className="px-5 py-4 text-slate-700">{item.qty}</td>
                      <td className="px-5 py-4 text-slate-500 text-xs">{item.product.purchaseUnit || item.product.sellingUnit || 'pcs'}</td>
                      <td className="px-5 py-4 text-right font-semibold text-indigo-700">{formatINR(item.rate)}</td>
                      <td className="px-5 py-4 text-right text-slate-400 text-xs">{formatINR(item.product.sellingPrice)}</td>
                      <td className="px-5 py-4 text-right font-semibold text-slate-900">{formatINR(item.amount)}</td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-200 bg-slate-50">
                  <td colSpan={6} className="px-5 py-3 text-right text-sm font-bold text-slate-700">Grand Total</td>
                  <td className="px-5 py-3 text-right text-sm font-extrabold text-slate-900">{formatINR(purchase.total)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Notes */}
        {purchase.notes && (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 mb-6">
            <h2 className="text-sm font-bold text-slate-700 mb-2">Notes</h2>
            <p className="text-slate-600 text-sm">{purchase.notes}</p>
          </div>
        )}

        {/* Payment history */}
        {purchase.payments && purchase.payments.length > 0 && (
          <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100">
              <h2 className="text-sm font-bold text-slate-700 flex items-center gap-2"><IndianRupee className="w-4 h-4 text-emerald-500" /> Payment History</h2>
            </div>
            <table className="w-full text-sm">
              <thead><tr className="bg-slate-50 border-b border-slate-200">
                {['Date', 'Amount', 'Note'].map(h => <th key={h} className={`px-5 py-3 text-xs font-semibold text-slate-500 uppercase ${h === 'Amount' ? 'text-right' : 'text-left'}`}>{h}</th>)}
              </tr></thead>
              <tbody className="divide-y divide-slate-100">
                {purchase.payments.map((p: any) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="px-5 py-4 text-xs text-slate-500">{formatDate(p.createdAt)}</td>
                    <td className="px-5 py-4 text-right font-semibold text-emerald-600">+{formatINR(p.amount)}</td>
                    <td className="px-5 py-4 text-slate-600">{p.note || <span className="text-slate-300">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
