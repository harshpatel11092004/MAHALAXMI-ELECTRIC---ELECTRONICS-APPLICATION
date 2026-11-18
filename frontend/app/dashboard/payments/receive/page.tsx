'use me';
'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowDownLeft,
  User,
  Search,
  CheckCircle2,
  Plus,
  Trash2,
  AlertCircle,
  Receipt,
  Sparkles,
  Wallet,
} from 'lucide-react';
import { searchCustomers, Customer } from '@/lib/api/customers';
import { getInvoices, Invoice } from '@/lib/api/billing';
import { recordCustomerPaymentMulti, PaymentSplit } from '@/lib/api/payments';

export default function ReceiveCustomerPaymentPage() {
  const router = useRouter();

  const [customerSearch, setCustomerSearch] = useState('');
  const [customerResults, setCustomerResults] = useState<Customer[]>([]);
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [searching, setSearching] = useState(false);

  const [openInvoices, setOpenInvoices] = useState<Invoice[]>([]);
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<string>('');
  const [loadingInvoices, setLoadingInvoices] = useState(false);

  const [totalAmount, setTotalAmount] = useState<number | ''>('');
  const [splits, setSplits] = useState<PaymentSplit[]>([
    { mode: 'CASH', amount: 0 },
  ]);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Handle Customer Search
  useEffect(() => {
    if (!customerSearch || customerSearch.trim().length < 1) {
      setCustomerResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSearching(true);
        const res = await searchCustomers(customerSearch);
        setCustomerResults(res.customers || []);
      } catch (err) {
        console.error(err);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [customerSearch]);

  // When customer selected, fetch open invoices
  useEffect(() => {
    if (!selectedCustomer) {
      setOpenInvoices([]);
      setSelectedInvoiceId('');
      return;
    }

    const fetchInvoices = async () => {
      try {
        setLoadingInvoices(true);
        const res = await getInvoices({
          customerId: selectedCustomer.id,
          limit: 50,
        });
        // Filter invoices that are not fully paid
        const unpaid = (res.invoices || []).filter(
          (inv) => inv.paymentStatus !== 'PAID',
        );
        setOpenInvoices(unpaid);
        if (unpaid.length > 0) {
          setSelectedInvoiceId(unpaid[0].id);
          const remaining = unpaid[0].total - (unpaid[0].amountPaid || 0);
          const val = remaining > 0 ? Math.round(remaining * 100) / 100 : 0;
          setTotalAmount(val);
          setSplits([{ mode: 'CASH', amount: val }]);
        } else {
          setSelectedInvoiceId('');
          const balance = selectedCustomer.outstandingBalance || 0;
          setTotalAmount(balance > 0 ? balance : '');
          setSplits([{ mode: 'CASH', amount: balance > 0 ? balance : 0 }]);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingInvoices(false);
      }
    };

    fetchInvoices();
  }, [selectedCustomer]);

  // When invoice selection changes
  const handleInvoiceChange = (invId: string) => {
    setSelectedInvoiceId(invId);
    if (!invId) {
      const balance = selectedCustomer?.outstandingBalance || 0;
      setTotalAmount(balance > 0 ? balance : '');
      setSplits([{ mode: 'CASH', amount: balance > 0 ? balance : 0 }]);
      return;
    }
    const inv = openInvoices.find((i) => i.id === invId);
    if (inv) {
      const remaining = inv.total - (inv.amountPaid || 0);
      const val = remaining > 0 ? Math.round(remaining * 100) / 100 : 0;
      setTotalAmount(val);
      setSplits([{ mode: 'CASH', amount: val }]);
    }
  };

  // Multi-mode split controls
  const addSplitRow = () => {
    setSplits([...splits, { mode: 'UPI', amount: 0 }]);
  };

  const removeSplitRow = (index: number) => {
    if (splits.length === 1) return;
    setSplits(splits.filter((_, i) => i !== index));
  };

  const updateSplit = (index: number, field: keyof PaymentSplit, val: any) => {
    const updated = [...splits];
    updated[index] = { ...updated[index], [field]: val };
    setSplits(updated);
  };

  const splitSum = splits.reduce((acc, curr) => acc + (Number(curr.amount) || 0), 0);
  const numericTotal = Number(totalAmount) || 0;
  const isSumValid = Math.abs(splitSum - numericTotal) < 0.01 && numericTotal > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (!selectedCustomer) {
      setError('Please search and select a customer');
      return;
    }

    if (!numericTotal || numericTotal <= 0) {
      setError('Please enter a valid payment amount');
      return;
    }

    if (!isSumValid) {
      setError(`Split breakdown total (₹${splitSum}) must match payment amount (₹${numericTotal})`);
      return;
    }

    try {
      setSubmitting(true);
      const res = await recordCustomerPaymentMulti(selectedCustomer.id, {
        amount: numericTotal,
        splits: splits.map((s) => ({ mode: s.mode, amount: Number(s.amount) })),
        invoiceId: selectedInvoiceId || undefined,
        note,
      });

      setSuccessMsg(res.message || 'Payment recorded successfully!');
      setTimeout(() => {
        router.push(`/dashboard/customers/${selectedCustomer.id}`);
      }, 1500);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to record payment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-zinc-800 pb-6">
        <div className="flex items-center gap-4">
          <Link
            href="/dashboard/payments"
            className="p-2.5 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
          >
            <ArrowLeft className="w-5 h-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                Customer Receipt
              </span>
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight mt-1">
              Receive Customer Payment
            </h1>
          </div>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm flex items-center gap-3">
          <AlertCircle className="w-5 h-5 shrink-0" />
          {error}
        </div>
      )}

      {successMsg && (
        <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 shrink-0" />
          {successMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-8">
        {/* Step 1: Customer Selection */}
        <div className="p-6 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-4">
          <label className="block text-sm font-semibold text-zinc-300">
            1. Select Customer
          </label>

          {!selectedCustomer ? (
            <div className="relative">
              <div className="relative">
                <Search className="w-5 h-5 absolute left-3.5 top-3.5 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Search customer by name or phone number..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 rounded-xl bg-zinc-950 border border-zinc-800 text-white placeholder-zinc-500 focus:outline-none focus:border-emerald-500 transition"
                />
              </div>

              {searching && (
                <div className="mt-2 text-xs text-zinc-400">Searching...</div>
              )}

              {customerResults.length > 0 && (
                <div className="absolute z-10 w-full mt-2 rounded-xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden divide-y divide-zinc-800">
                  {customerResults.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setSelectedCustomer(c);
                        setCustomerSearch('');
                        setCustomerResults([]);
                      }}
                      className="w-full p-4 text-left hover:bg-zinc-800/80 transition flex items-center justify-between"
                    >
                      <div>
                        <div className="font-semibold text-white">{c.name}</div>
                        <div className="text-xs text-zinc-400">{c.phone}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-zinc-400">Outstanding</div>
                        <div className="text-sm font-bold text-amber-400">
                          ₹{(c.outstandingBalance || 0).toLocaleString('en-IN')}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-zinc-950 border border-emerald-500/30 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-400">
                  <User className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-white text-base">
                    {selectedCustomer.name}
                  </div>
                  <div className="text-xs text-zinc-400">
                    Phone: {selectedCustomer.phone}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="text-xs text-zinc-400">Outstanding Balance</div>
                  <div className="text-lg font-extrabold text-amber-400">
                    ₹{(selectedCustomer.outstandingBalance || 0).toLocaleString('en-IN')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCustomer(null)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition"
                >
                  Change
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Step 2: Select Invoice */}
        {selectedCustomer && (
          <div className="p-6 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-4">
            <label className="block text-sm font-semibold text-zinc-300">
              2. Link to Invoice (Optional)
            </label>

            {loadingInvoices ? (
              <div className="p-6 text-center text-zinc-400 animate-pulse">
                Loading open invoices for {selectedCustomer.name}...
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {/* General Account Payment Option */}
                <div
                  onClick={() => handleInvoiceChange('')}
                  className={`cursor-pointer p-4 rounded-xl border transition flex items-center justify-between ${
                    !selectedInvoiceId
                      ? 'bg-emerald-500/10 border-emerald-500/50 shadow-md'
                      : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="invoiceId"
                      checked={!selectedInvoiceId}
                      onChange={() => handleInvoiceChange('')}
                      className="accent-emerald-500 w-4 h-4"
                    />
                    <div>
                      <div className="font-bold text-white">General Account Payment</div>
                      <div className="text-xs text-zinc-400">
                        Applies directly to customer's overall credit balance
                      </div>
                    </div>
                  </div>
                </div>

                {/* Open Invoices List */}
                {openInvoices.map((inv) => {
                  const remaining = inv.total - (inv.amountPaid || 0);
                  const isSelected = inv.id === selectedInvoiceId;
                  return (
                    <div
                      key={inv.id}
                      onClick={() => handleInvoiceChange(inv.id)}
                      className={`cursor-pointer p-4 rounded-xl border transition flex items-center justify-between ${
                        isSelected
                          ? 'bg-emerald-500/10 border-emerald-500/50 shadow-md'
                          : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="invoiceId"
                          checked={isSelected}
                          onChange={() => handleInvoiceChange(inv.id)}
                          className="accent-emerald-500 w-4 h-4"
                        />
                        <div>
                          <div className="font-bold text-white flex items-center gap-2">
                            Invoice #{inv.invoiceNo}
                            <span className="text-xs px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
                              {new Date(inv.date || inv.createdAt).toLocaleDateString('en-IN')}
                            </span>
                          </div>
                          <div className="text-xs text-zinc-400 mt-0.5">
                            Total Invoice: ₹{inv.total.toLocaleString('en-IN')} | Paid: ₹
                            {(inv.amountPaid || 0).toLocaleString('en-IN')}
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-xs text-zinc-400">Remaining Due</div>
                        <div className="text-base font-extrabold text-emerald-400">
                          ₹{remaining.toLocaleString('en-IN')}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Step 3: Multi-Mode Split Payment Builder */}
        {selectedCustomer && (
          <div className="p-6 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-6">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div>
                <label className="block text-sm font-semibold text-zinc-300">
                  3. Total Amount & Multi-Mode Payment Splits
                </label>
                <p className="text-xs text-zinc-400">
                  Split payments across Cash, UPI, and Card as needed
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs text-zinc-400 block">Required Total</span>
                <input
                  type="number"
                  step="0.01"
                  value={totalAmount}
                  onChange={(e) =>
                    setTotalAmount(e.target.value ? Number(e.target.value) : '')
                  }
                  className="w-36 text-right px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-700 text-white font-extrabold text-lg focus:outline-none focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Split Rows */}
            <div className="space-y-3">
              {splits.map((split, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-3 p-3 rounded-xl bg-zinc-950 border border-zinc-800"
                >
                  <span className="text-xs font-mono text-zinc-500 w-6">
                    #{idx + 1}
                  </span>

                  <select
                    value={split.mode}
                    onChange={(e) => updateSplit(idx, 'mode', e.target.value)}
                    className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-white text-sm focus:outline-none focus:border-emerald-500"
                  >
                    <option value="CASH">Cash</option>
                    <option value="UPI">UPI / GPay / PhonePe</option>
                    <option value="CARD">Debit / Credit Card</option>
                  </select>

                  <div className="flex-1 relative">
                    <span className="absolute left-3 top-2.5 text-zinc-500 text-sm">
                      ₹
                    </span>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="Amount"
                      value={split.amount || ''}
                      onChange={(e) =>
                        updateSplit(
                          idx,
                          'amount',
                          e.target.value ? Number(e.target.value) : 0,
                        )
                      }
                      className="w-full pl-7 pr-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-white text-sm focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  {splits.length > 1 && (
                    <button
                      type="button"
                      onClick={() => removeSplitRow(idx)}
                      className="p-2 text-zinc-500 hover:text-rose-400 transition"
                      title="Remove Split"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={addSplitRow}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-800 text-zinc-300 hover:text-white hover:bg-zinc-700 text-xs font-semibold transition"
              >
                <Plus className="w-4 h-4" />
                Add Split Mode
              </button>

              <div className="text-right">
                <span className="text-xs text-zinc-400">Total Breakdown: </span>
                <span
                  className={`text-sm font-bold ml-1 ${
                    isSumValid ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  ₹{splitSum.toLocaleString('en-IN')} / ₹{numericTotal.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {/* Note Input */}
            <div>
              <label className="block text-xs font-semibold text-zinc-400 mb-1">
                Payment Note / Remarks (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. Received via UPI reference #123456"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-sm placeholder-zinc-600 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        )}

        {/* Submit */}
        {selectedCustomer && (
          <div className="flex justify-end gap-4 pt-4">
            <Link
              href="/dashboard/payments"
              className="px-6 py-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-300 hover:text-white text-sm font-semibold transition"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={submitting || !isSumValid}
              className="inline-flex items-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-sm font-bold transition shadow-xl shadow-emerald-900/30 disabled:opacity-50 border border-emerald-500/30"
            >
              <ArrowDownLeft className="w-4 h-4" />
              {submitting ? 'Recording Payment...' : 'Record Payment'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
