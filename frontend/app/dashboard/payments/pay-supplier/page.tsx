'use me';
'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowUpRight,
  Truck,
  Search,
  CheckCircle2,
  Plus,
  Trash2,
  AlertCircle,
  ShoppingBag,
} from 'lucide-react';
import { searchSuppliers, Supplier } from '@/lib/api/suppliers';
import { getPurchases, Purchase } from '@/lib/api/purchases';
import { recordSupplierPaymentMulti, PaymentSplit } from '@/lib/api/payments';

export default function PaySupplierPage() {
  const router = useRouter();

  const [supplierSearch, setSupplierSearch] = useState('');
  const [supplierResults, setSupplierResults] = useState<Supplier[]>([]);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);
  const [searching, setSearching] = useState(false);

  const [openPurchases, setOpenPurchases] = useState<Purchase[]>([]);
  const [selectedPurchaseId, setSelectedPurchaseId] = useState<string>('');
  const [loadingPurchases, setLoadingPurchases] = useState(false);

  const [totalAmount, setTotalAmount] = useState<number | ''>('');
  const [splits, setSplits] = useState<PaymentSplit[]>([
    { mode: 'UPI', amount: 0 },
  ]);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Handle Supplier Search
  useEffect(() => {
    if (!supplierSearch || supplierSearch.trim().length < 1) {
      setSupplierResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      try {
        setSearching(true);
        const res = await searchSuppliers(supplierSearch);
        setSupplierResults(res.suppliers || []);
      } catch (err) {
        console.error(err);
      } finally {
        setSearching(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [supplierSearch]);

  // When supplier selected, fetch open purchases
  useEffect(() => {
    if (!selectedSupplier) {
      setOpenPurchases([]);
      setSelectedPurchaseId('');
      return;
    }

    const fetchPurchases = async () => {
      try {
        setLoadingPurchases(true);
        const res = await getPurchases({
          supplierId: selectedSupplier.id,
          limit: 50,
        });
        const unpaid = (res.purchases || []).filter(
          (p) => p.paymentStatus !== 'PAID',
        );
        setOpenPurchases(unpaid);
        if (unpaid.length > 0) {
          setSelectedPurchaseId(unpaid[0].id);
          const remaining = unpaid[0].total - (unpaid[0].amountPaid || 0);
          const val = remaining > 0 ? Math.round(remaining * 100) / 100 : 0;
          setTotalAmount(val);
          setSplits([{ mode: 'UPI', amount: val }]);
        } else {
          setSelectedPurchaseId('');
          const payable = selectedSupplier.outstandingPayable || 0;
          setTotalAmount(payable > 0 ? payable : '');
          setSplits([{ mode: 'UPI', amount: payable > 0 ? payable : 0 }]);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingPurchases(false);
      }
    };

    fetchPurchases();
  }, [selectedSupplier]);

  const handlePurchaseChange = (purchaseId: string) => {
    setSelectedPurchaseId(purchaseId);
    if (!purchaseId) {
      const payable = selectedSupplier?.outstandingPayable || 0;
      setTotalAmount(payable > 0 ? payable : '');
      setSplits([{ mode: 'UPI', amount: payable > 0 ? payable : 0 }]);
      return;
    }
    const pur = openPurchases.find((p) => p.id === purchaseId);
    if (pur) {
      const remaining = pur.total - (pur.amountPaid || 0);
      const val = remaining > 0 ? Math.round(remaining * 100) / 100 : 0;
      setTotalAmount(val);
      setSplits([{ mode: 'UPI', amount: val }]);
    }
  };

  const addSplitRow = () => {
    setSplits([...splits, { mode: 'CASH', amount: 0 }]);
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

    if (!selectedSupplier) {
      setError('Please search and select a supplier');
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
      const res = await recordSupplierPaymentMulti(selectedSupplier.id, {
        amount: numericTotal,
        splits: splits.map((s) => ({ mode: s.mode, amount: Number(s.amount) })),
        purchaseId: selectedPurchaseId || undefined,
        note,
      });

      setSuccessMsg(res.message || 'Supplier payment recorded successfully!');
      setTimeout(() => {
        router.push(`/dashboard/suppliers/${selectedSupplier.id}`);
      }, 1500);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to record supplier payment');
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
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
                Supplier Payout
              </span>
            </div>
            <h1 className="text-2xl font-bold text-white tracking-tight mt-1">
              Pay Supplier / Vendor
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
        {/* Step 1: Supplier Selection */}
        <div className="p-6 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-4">
          <label className="block text-sm font-semibold text-zinc-300">
            1. Select Supplier
          </label>

          {!selectedSupplier ? (
            <div className="relative">
              <div className="relative">
                <Search className="w-5 h-5 absolute left-3.5 top-3.5 text-zinc-400" />
                <input
                  type="text"
                  placeholder="Search supplier by vendor name or phone..."
                  value={supplierSearch}
                  onChange={(e) => setSupplierSearch(e.target.value)}
                  className="w-full pl-11 pr-4 py-3 rounded-xl bg-zinc-950 border border-zinc-800 text-white placeholder-zinc-500 focus:outline-none focus:border-rose-500 transition"
                />
              </div>

              {searching && (
                <div className="mt-2 text-xs text-zinc-400">Searching...</div>
              )}

              {supplierResults.length > 0 && (
                <div className="absolute z-10 w-full mt-2 rounded-xl bg-zinc-900 border border-zinc-800 shadow-2xl overflow-hidden divide-y divide-zinc-800">
                  {supplierResults.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        setSelectedSupplier(s);
                        setSupplierSearch('');
                        setSupplierResults([]);
                      }}
                      className="w-full p-4 text-left hover:bg-zinc-800/80 transition flex items-center justify-between"
                    >
                      <div>
                        <div className="font-semibold text-white">{s.name}</div>
                        <div className="text-xs text-zinc-400">{s.phone}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs text-zinc-400">Outstanding Payable</div>
                        <div className="text-sm font-bold text-rose-400">
                          ₹{(s.outstandingPayable || 0).toLocaleString('en-IN')}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-zinc-950 border border-rose-500/30 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-rose-500/10 text-rose-400">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-white text-base">
                    {selectedSupplier.name}
                  </div>
                  <div className="text-xs text-zinc-400">
                    Phone: {selectedSupplier.phone} | GSTIN: {selectedSupplier.gstin || 'N/A'}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <div className="text-xs text-zinc-400">Outstanding Payable</div>
                  <div className="text-lg font-extrabold text-rose-400">
                    ₹{(selectedSupplier.outstandingPayable || 0).toLocaleString('en-IN')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSupplier(null)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-zinc-800 text-zinc-300 hover:bg-zinc-700 transition"
                >
                  Change
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Step 2: Select Purchase (Optional) */}
        {selectedSupplier && (
          <div className="p-6 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-4">
            <label className="block text-sm font-semibold text-zinc-300">
              2. Link to Purchase Order (Optional)
            </label>

            {loadingPurchases ? (
              <div className="p-6 text-center text-zinc-400 animate-pulse">
                Loading purchase orders...
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3">
                {/* General Payment Option */}
                <div
                  onClick={() => handlePurchaseChange('')}
                  className={`cursor-pointer p-4 rounded-xl border transition flex items-center justify-between ${
                    !selectedPurchaseId
                      ? 'bg-rose-500/10 border-rose-500/50 shadow-md'
                      : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="purchaseId"
                      checked={!selectedPurchaseId}
                      onChange={() => handlePurchaseChange('')}
                      className="accent-rose-500 w-4 h-4"
                    />
                    <div>
                      <div className="font-bold text-white">General Account Payment</div>
                      <div className="text-xs text-zinc-400">
                        Applies directly to supplier's overall account balance
                      </div>
                    </div>
                  </div>
                </div>

                {/* Specific Purchases */}
                {openPurchases.map((pur) => {
                  const remaining = pur.total - (pur.amountPaid || 0);
                  const isSelected = pur.id === selectedPurchaseId;
                  return (
                    <div
                      key={pur.id}
                      onClick={() => handlePurchaseChange(pur.id)}
                      className={`cursor-pointer p-4 rounded-xl border transition flex items-center justify-between ${
                        isSelected
                          ? 'bg-rose-500/10 border-rose-500/50 shadow-md'
                          : 'bg-zinc-950 border-zinc-800 hover:border-zinc-700'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="purchaseId"
                          checked={isSelected}
                          onChange={() => handlePurchaseChange(pur.id)}
                          className="accent-rose-500 w-4 h-4"
                        />
                        <div>
                          <div className="font-bold text-white flex items-center gap-2">
                            Purchase #{pur.purchaseNo}
                            <span className="text-xs px-2 py-0.5 rounded bg-zinc-800 text-zinc-400 font-mono">
                              {new Date(pur.date || pur.createdAt).toLocaleDateString('en-IN')}
                            </span>
                          </div>
                          <div className="text-xs text-zinc-400 mt-0.5">
                            Total Purchase: ₹{pur.total.toLocaleString('en-IN')} | Paid: ₹
                            {(pur.amountPaid || 0).toLocaleString('en-IN')}
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-xs text-zinc-400">Pending Amount</div>
                        <div className="text-base font-extrabold text-rose-400">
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
        {selectedSupplier && (
          <div className="p-6 rounded-2xl bg-zinc-900/80 border border-zinc-800 space-y-6">
            <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
              <div>
                <label className="block text-sm font-semibold text-zinc-300">
                  3. Payment Amount & Mode Breakdown
                </label>
                <p className="text-xs text-zinc-400">
                  Specify payout modes (UPI, Cash, Bank Transfer)
                </p>
              </div>
              <div className="text-right">
                <span className="text-xs text-zinc-400 block">Total Payout</span>
                <input
                  type="number"
                  step="0.01"
                  value={totalAmount}
                  onChange={(e) =>
                    setTotalAmount(e.target.value ? Number(e.target.value) : '')
                  }
                  className="w-36 text-right px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-700 text-white font-extrabold text-lg focus:outline-none focus:border-rose-500"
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
                    className="px-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-white text-sm focus:outline-none focus:border-rose-500"
                  >
                    <option value="UPI">UPI / GPay / PhonePe</option>
                    <option value="CASH">Cash</option>
                    <option value="BANK_TRANSFER">Bank Transfer / NEFT</option>
                    <option value="CHEQUE">Cheque</option>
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
                      className="w-full pl-7 pr-3 py-2 rounded-lg bg-zinc-900 border border-zinc-700 text-white text-sm focus:outline-none focus:border-rose-500"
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
                Payment Reference / Notes (Optional)
              </label>
              <input
                type="text"
                placeholder="e.g. UTR #987654321 bank transfer"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-white text-sm placeholder-zinc-600 focus:outline-none focus:border-rose-500"
              />
            </div>
          </div>
        )}

        {/* Submit */}
        {selectedSupplier && (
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
              className="inline-flex items-center gap-2 px-8 py-3 rounded-xl bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-white text-sm font-bold transition shadow-xl shadow-rose-900/30 disabled:opacity-50 border border-rose-500/30"
            >
              <ArrowUpRight className="w-4 h-4" />
              {submitting ? 'Recording Payout...' : 'Disburse Payment'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}
