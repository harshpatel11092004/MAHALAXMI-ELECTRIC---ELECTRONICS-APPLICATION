'use client';

import React, { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { getInvoice, getInvoicePdfUrl, getThermalReceiptPdfUrl, sendWhatsAppInvoice, getWhatsAppShareUrl, cancelInvoice, type Invoice } from '@/lib/api/billing';
import { WhatsAppSendButton } from '@/components/WhatsAppSendButton';
import {
  FileText, Download, Printer, ChevronLeft, Loader2,
  AlertTriangle, CheckCircle, Clock, XCircle,
  Banknote, Smartphone, CreditCard, Receipt,
  Building2, User, Package, Send, Ban,
} from 'lucide-react';

const SHOP = {
  name: 'MAHALAXMI ELECTRIC AND ELECTRONICS',
  address: '13,14,Gajjar Chamber, Opp.Taluka panchayat, Detroj Road, Kadi, 381715',
  gstin: '24AGTPP7973N1Z8',
  phone: '+91 97266 39036 / +91 99781 67400',
};

const PAYMENT_MODE_ICON: Record<string, React.ReactNode> = {
  CASH:   <Banknote className="w-4 h-4" />,
  UPI:    <Smartphone className="w-4 h-4" />,
  CARD:   <CreditCard className="w-4 h-4" />,
  CREDIT: <Receipt className="w-4 h-4" />,
};

const STATUS_CONFIG: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  PAID:    { label: 'Paid', icon: <CheckCircle className="w-4 h-4" />, color: 'text-emerald-700 bg-emerald-100 border-emerald-200' },
  UNPAID:  { label: 'Unpaid', icon: <Clock className="w-4 h-4" />, color: 'text-red-700 bg-red-100 border-red-200' },
  PARTIAL: { label: 'Partial', icon: <AlertTriangle className="w-4 h-4" />, color: 'text-amber-700 bg-amber-100 border-amber-200' },
};

export default function InvoiceDetailPage() {
  const router = useRouter();
  const params = useParams();
  const invoiceId = params.id as string;

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!invoiceId) return;
    getInvoice(invoiceId)
      .then((res) => setInvoice(res.invoice))
      .catch((err) => setError(err?.response?.data?.message || 'Failed to load invoice'))
      .finally(() => setLoading(false));
  }, [invoiceId]);

  const handleSendWhatsApp = async () => {
    if (!invoice) return;

    let phone = invoice.customerPhone;
    if (!phone || !phone.trim()) {
      const inputPhone = prompt('Enter customer WhatsApp mobile number (10 digits):', '');
      if (!inputPhone) return;
      phone = inputPhone;
    }

    const cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length < 10) {
      setActionMsg({ type: 'error', text: 'Please enter a valid 10-digit mobile number' });
      return;
    }

    setActionLoading(true);
    setActionMsg(null);

    try {
      const whatsappUrl = getWhatsAppShareUrl({
        ...invoice,
        customerPhone: cleanPhone,
      });

      if (whatsappUrl) {
        window.open(whatsappUrl, '_blank');
      }

      // Record delivery status on backend
      sendWhatsAppInvoice(invoiceId).catch(() => {});

      const displayPhone = cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
      setActionMsg({
        type: 'success',
        text: `WhatsApp opened for ${invoice.invoiceNo} → +${displayPhone}`,
      });
    } catch (err: any) {
      setActionMsg({
        type: 'error',
        text: err?.response?.data?.message || 'Failed to send WhatsApp',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelInvoice = async () => {
    if (!confirm('Are you sure you want to cancel this invoice and revert stock?')) return;
    const reason = prompt('Reason for cancellation:', 'Customer Return');
    if (reason === null) return;

    setActionLoading(true);
    setActionMsg(null);
    try {
      const res = await cancelInvoice(invoiceId, reason);
      setActionMsg({ type: 'success', text: 'Invoice cancelled and stock reverted successfully!' });
      setInvoice(res.invoice);
    } catch (err: any) {
      setActionMsg({ type: 'error', text: err?.response?.data?.message || 'Failed to cancel invoice' });
    } finally {
      setActionLoading(false);
    }
  };

  const isInterState = invoice?.customerGstin
    ? invoice.customerGstin.substring(0, 2) !== '27'
    : false;

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="flex items-center justify-center py-32 text-slate-500">
          <Loader2 className="w-8 h-8 animate-spin mr-3 text-brand-600" />
          Loading invoice…
        </div>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="flex flex-col items-center justify-center py-32 text-red-600 gap-3">
          <XCircle className="w-12 h-12" />
          <p className="font-semibold">{error || 'Invoice not found'}</p>
          <button onClick={() => router.back()} className="text-sm text-brand-600 underline cursor-pointer">
            Go back
          </button>
        </div>
      </div>
    );
  }

  const formattedDate = new Date(invoice.date).toLocaleDateString('en-IN', {
    day: '2-digit', month: 'long', year: 'numeric',
  });
  const formattedTime = new Date(invoice.date).toLocaleTimeString('en-IN', {
    hour: '2-digit', minute: '2-digit', hour12: true,
  });

  return (
    <div className="min-h-screen bg-slate-50 pb-10">
      <Navbar />

      <div className="max-w-4xl mx-auto px-6 pt-8">
        {/* Action bar */}
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => router.push('/dashboard/billing/invoices')}
            className="flex items-center gap-2 text-slate-600 hover:text-slate-900 transition text-sm font-medium cursor-pointer"
          >
            <ChevronLeft className="w-5 h-5" />
            Back to Invoices
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={getThermalReceiptPdfUrl(invoiceId)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 rounded-xl bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer shadow-sm"
            >
              <Printer className="w-3.5 h-3.5 text-amber-600" />
              Thermal (80mm)
            </a>
            <WhatsAppSendButton
              invoiceId={invoiceId}
              currentStatus={invoice.whatsappStatus}
              phoneAvailable={Boolean(invoice.customerPhone)}
              onStatusChange={(newStatus) => {
                setInvoice((prev) => (prev ? { ...prev, whatsappStatus: newStatus } : null));
              }}
            />
            {!invoice.notes?.includes('[CANCELLED]') && (
              <button
                onClick={handleCancelInvoice}
                disabled={actionLoading}
                className="flex items-center gap-1.5 px-3.5 py-2 border border-red-200 rounded-xl bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 transition cursor-pointer disabled:opacity-50"
              >
                <Ban className="w-3.5 h-3.5 text-red-600" />
                Cancel Sale
              </button>
            )}
            <a
              href={getInvoicePdfUrl(invoiceId)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2 bg-brand-700 hover:bg-brand-800 text-white rounded-xl text-xs font-bold transition shadow-md shadow-brand-700/20"
            >
              <Download className="w-4 h-4" />
              Download PDF
            </a>
          </div>
        </div>

        {actionMsg && (
          <div className={`mb-4 p-3.5 rounded-xl text-xs font-semibold flex items-center justify-between border ${actionMsg.type === 'success' ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-red-50 text-red-800 border-red-200'}`}>
            <span>{actionMsg.text}</span>
            <button onClick={() => setActionMsg(null)} className="text-slate-400 hover:text-slate-600">
              <XCircle className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Invoice card */}
        <div id="invoice-print-area" className="glass-card rounded-2xl border border-slate-200 shadow-lg overflow-hidden print:shadow-none print:border-0">

          {/* Header */}
          <div className="bg-gradient-to-r from-blue-900 to-blue-800 text-white px-8 py-6">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                    <Building2 className="w-5 h-5 text-white" />
                  </div>
                  <h1 className="text-xl font-extrabold">{SHOP.name}</h1>
                </div>
                <p className="text-blue-200 text-xs leading-relaxed">{SHOP.address}</p>
                <p className="text-blue-200 text-xs mt-1">GSTIN: {SHOP.gstin} | Ph: {SHOP.phone}</p>
              </div>
              <div className="text-right">
                <div className="flex items-center gap-2 justify-end mb-3">
                  <div className="inline-block bg-yellow-400 text-blue-900 font-extrabold text-sm px-4 py-1 rounded-full">
                    {invoice.customerGstin ? 'TAX INVOICE (B2B)' : 'RETAIL INVOICE (B2C)'}
                  </div>
                </div>
                <p className="font-mono text-2xl font-extrabold text-white">{invoice.invoiceNo}</p>
                <p className="text-blue-200 text-xs mt-1">{formattedDate} • {formattedTime}</p>
              </div>
            </div>
          </div>

          {/* Meta row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-0 border-b border-slate-200">
            {/* Customer */}
            <div className="px-6 py-4 border-r border-slate-200">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5" /> Bill To
              </p>
              <p className="font-bold text-slate-900">{invoice.customerName}</p>
              {invoice.customerPhone && <p className="text-xs text-slate-500 mt-0.5">Ph: {invoice.customerPhone}</p>}
              {invoice.customerGstin && (
                <p className="text-xs text-slate-500 mt-0.5">GSTIN: {invoice.customerGstin}</p>
              )}
              {isInterState && (
                <span className="inline-block mt-1 px-2 py-0.5 bg-red-100 text-red-700 text-xs font-bold rounded-full">
                  Inter-State (IGST)
                </span>
              )}
            </div>

            {/* Payment info */}
            <div className="px-6 py-4 border-r border-slate-200">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Payment</p>
              <div className="flex items-center gap-2 mb-2">
                <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center text-slate-600">
                  {PAYMENT_MODE_ICON[invoice.paymentMode]}
                </div>
                <span className="font-bold text-slate-900">{invoice.paymentMode}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${STATUS_CONFIG[invoice.paymentStatus]?.color}`}>
                  {STATUS_CONFIG[invoice.paymentStatus]?.icon}
                  {STATUS_CONFIG[invoice.paymentStatus]?.label}
                </div>
                {invoice.whatsappStatus === 'SENT' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                    <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
                    WhatsApp Sent
                  </span>
                )}
                {invoice.whatsappStatus === 'PENDING' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    WhatsApp Pending
                  </span>
                )}
                {invoice.whatsappStatus === 'FAILED' && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-200">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                    WhatsApp Failed
                  </span>
                )}
              </div>
            </div>

            {/* Amount summary */}
            <div className="px-6 py-4">
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">Amount</p>
              <p className="text-3xl font-extrabold text-blue-900">₹{invoice.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</p>
              <p className="text-xs text-slate-400 mt-1">Incl. all taxes</p>
            </div>
          </div>

          {/* Line Items */}
          <div className="px-6 pt-5 pb-2">
            <div className="flex items-center gap-2 mb-3">
              <Package className="w-4 h-4 text-brand-600" />
              <h2 className="font-bold text-slate-900 text-sm">Line Items</h2>
            </div>
            <div className="rounded-xl overflow-hidden border border-slate-200">
              <table className="w-full text-sm">
                <thead className="bg-blue-900 text-white">
                  <tr className="text-xs">
                    <th className="px-4 py-3 text-left font-semibold">#</th>
                    <th className="px-4 py-3 text-left font-semibold">Item Name</th>
                    <th className="px-4 py-3 text-center font-semibold">HSN</th>
                    <th className="px-4 py-3 text-right font-semibold">Qty</th>
                    <th className="px-4 py-3 text-right font-semibold">Rate (₹)</th>
                    <th className="px-4 py-3 text-right font-semibold">GST%</th>
                    <th className="px-4 py-3 text-right font-semibold">Disc (₹)</th>
                    <th className="px-4 py-3 text-right font-semibold">Amount (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoice.items?.map((item, idx) => (
                    <tr key={item.id} className={idx % 2 === 0 ? 'bg-slate-50/50' : 'bg-white'}>
                      <td className="px-4 py-3 text-slate-500 text-xs">{idx + 1}</td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{item.productName}</td>
                      <td className="px-4 py-3 text-center text-xs text-slate-500">{item.hsnCode || '—'}</td>
                      <td className="px-4 py-3 text-right font-medium">{item.qty}</td>
                      <td className="px-4 py-3 text-right">₹{item.rate.toFixed(2)}</td>
                      <td className="px-4 py-3 text-right text-blue-700 font-medium">{item.gstRate}%</td>
                      <td className="px-4 py-3 text-right text-emerald-600">
                        {item.discount > 0 ? `-₹${item.discount.toFixed(2)}` : '—'}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-slate-900">₹{item.amount.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Totals + GST breakdown */}
          <div className="px-6 py-5 grid grid-cols-1 sm:grid-cols-2 gap-6">
            {/* GST Summary */}
            <div>
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">GST Summary</h3>
              <div className="rounded-xl border border-slate-200 overflow-hidden text-xs">
                <table className="w-full">
                  <thead className="bg-slate-100">
                    <tr>
                      <th className="px-3 py-2 text-left text-slate-600">Rate</th>
                      <th className="px-3 py-2 text-right text-slate-600">Taxable</th>
                      {isInterState ? (
                        <th className="px-3 py-2 text-right text-slate-600">IGST</th>
                      ) : (
                        <>
                          <th className="px-3 py-2 text-right text-slate-600">CGST</th>
                          <th className="px-3 py-2 text-right text-slate-600">SGST</th>
                        </>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {/* Group by GST rate */}
                    {Object.entries(
                      (invoice.items || []).reduce<Record<number, { taxable: number; gst: number }>>((acc, item) => {
                        const base = item.amount / (1 + item.gstRate / 100);
                        const gst = item.amount - base;
                        if (!acc[item.gstRate]) acc[item.gstRate] = { taxable: 0, gst: 0 };
                        acc[item.gstRate].taxable += base;
                        acc[item.gstRate].gst += gst;
                        return acc;
                      }, {})
                    ).map(([rate, vals]) => (
                      <tr key={rate} className="border-t border-slate-100">
                        <td className="px-3 py-2">{rate}%</td>
                        <td className="px-3 py-2 text-right">₹{vals.taxable.toFixed(2)}</td>
                        {isInterState ? (
                          <td className="px-3 py-2 text-right">₹{vals.gst.toFixed(2)}</td>
                        ) : (
                          <>
                            <td className="px-3 py-2 text-right">₹{(vals.gst / 2).toFixed(2)}</td>
                            <td className="px-3 py-2 text-right">₹{(vals.gst / 2).toFixed(2)}</td>
                          </>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bill totals */}
            <div>
              <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">Bill Totals</h3>
              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Subtotal</span>
                  <span className="font-semibold">₹{invoice.subtotal.toFixed(2)}</span>
                </div>
                {invoice.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span className="font-semibold">-₹{invoice.discountAmount.toFixed(2)}</span>
                  </div>
                )}
                {isInterState ? (
                  <div className="flex justify-between text-blue-700">
                    <span>IGST</span>
                    <span className="font-semibold">₹{invoice.igst.toFixed(2)}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between text-blue-700">
                      <span>CGST</span>
                      <span className="font-semibold">₹{invoice.cgst.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-blue-700">
                      <span>SGST</span>
                      <span className="font-semibold">₹{invoice.sgst.toFixed(2)}</span>
                    </div>
                  </>
                )}
                <div className="border-t-2 border-blue-900 pt-3 flex justify-between items-center">
                  <span className="font-extrabold text-slate-900">Grand Total</span>
                  <span className="font-extrabold text-2xl text-blue-900">
                    ₹{invoice.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Payment Progress & Payment History Section */}
          {(() => {
            const isPaidInvoice = invoice.paymentStatus === 'PAID' || invoice.paymentMode !== 'CREDIT';
            const effectivePaid = isPaidInvoice ? invoice.total : (invoice.amountPaid || 0);
            const effectiveDue = isPaidInvoice ? 0 : Math.max(0, invoice.total - effectivePaid);

            return (
              <div className="px-6 py-5 border-t border-slate-200 bg-slate-50/50 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">Payment Status & History</h3>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-sm text-slate-600">Total: <strong>₹{invoice.total.toLocaleString('en-IN')}</strong></span>
                      <span className="text-sm text-emerald-600 font-semibold">Paid: <strong>₹{effectivePaid.toLocaleString('en-IN')}</strong></span>
                      <span className="text-sm text-amber-600 font-semibold">Due: <strong>₹{effectiveDue.toLocaleString('en-IN')}</strong></span>
                    </div>
                  </div>

                  {!isPaidInvoice && (
                    <button
                      onClick={() => router.push(`/dashboard/payments/receive`)}
                      className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md transition"
                    >
                      Record Payment Against Invoice
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Notes */}
          {invoice.notes && (
            <div className="px-6 pb-5">
              <p className="text-xs text-slate-500">
                <span className="font-bold">Note:</span> {invoice.notes}
              </p>
            </div>
          )}

          {/* Footer */}
          <div className="bg-slate-50 border-t border-slate-200 px-8 py-4 text-center">
            <p className="text-xs text-slate-500 font-medium">
              Thank you for your business! This is a computer-generated invoice.
            </p>
            <p className="text-xs text-slate-400 mt-1">
              For queries: {SHOP.phone} | {SHOP.address}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
