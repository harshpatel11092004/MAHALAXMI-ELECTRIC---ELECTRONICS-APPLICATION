'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { useAuthStore } from '@/lib/auth';
import api from '@/lib/axios';
import {
  checkReturnability,
  createSaleReturn,
  getCreditNotes,
  deleteSaleReturn,
  CreditNote,
  ReturnableData,
} from '@/lib/api/returns';
import {
  RotateCcw,
  Truck,
  Search,
  CheckCircle,
  AlertCircle,
  Loader2,
  Calendar,
  User,
  DollarSign,
  FileText,
  ArrowLeft,
  RefreshCw,
  Package,
  ShieldAlert,
  CreditCard,
  Eye,
  X,
  Printer,
  Trash2,
} from 'lucide-react';

interface PurchaseItem {
  id: string;
  productId: string;
  product: { name: string; brand?: string };
  qty: number;
  rate: number;
  amount: number;
}

interface Purchase {
  id: string;
  purchaseNo: string;
  supplier: { name: string; phone: string };
  date: string;
  total: number;
  items: PurchaseItem[];
}

interface StockMovement {
  id: string;
  type: string;
  qty: number;
  referenceId?: string;
  note?: string;
  createdAt: string;
  product: {
    id: string;
    name: string;
    brand?: string;
    sellingUnit?: string;
    purchaseUnit?: string;
  };
}

export default function ReturnsPage() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuthStore();
  const [activeTab, setActiveTab] = useState<'sale' | 'credit-notes' | 'purchase'>('sale');

  // Customer Return state
  const [saleSearch, setSaleSearch] = useState('');
  const [searchingSale, setSearchingSale] = useState(false);
  const [returnableData, setReturnableData] = useState<ReturnableData | null>(null);
  const [saleReturnItems, setSaleReturnItems] = useState<{ [itemId: string]: { qty: number; reason: string } }>({});
  const [refundMode, setRefundMode] = useState<'CASH' | 'CREDIT'>('CASH');
  const [submittingSale, setSubmittingSale] = useState(false);
  const [createdCreditNote, setCreatedCreditNote] = useState<CreditNote | null>(null);
  const [saleError, setSaleError] = useState<string | null>(null);
  const [saleHistory, setSaleHistory] = useState<StockMovement[]>([]);
  const [loadingSaleHistory, setLoadingSaleHistory] = useState(false);

  // Credit Notes tab state
  const [creditNotesList, setCreditNotesList] = useState<CreditNote[]>([]);
  const [loadingCreditNotes, setLoadingCreditNotes] = useState(false);
  const [selectedCreditNote, setSelectedCreditNote] = useState<CreditNote | null>(null);

  // Supplier Return state
  const [purchaseSearch, setPurchaseSearch] = useState('');
  const [searchingPurchase, setSearchingPurchase] = useState(false);
  const [purchaseRecord, setPurchaseRecord] = useState<Purchase | null>(null);
  const [purchaseReturnItems, setPurchaseReturnItems] = useState<{ [itemId: string]: { qty: number; reason: string } }>({});
  const [submittingPurchase, setSubmittingPurchase] = useState(false);
  const [purchaseSuccess, setPurchaseSuccess] = useState<string | null>(null);
  const [purchaseError, setPurchaseError] = useState<string | null>(null);
  const [purchaseHistory, setPurchaseHistory] = useState<StockMovement[]>([]);
  const [loadingPurchaseHistory, setLoadingPurchaseHistory] = useState(false);

  useEffect(() => {
    fetchSaleHistory();
    fetchPurchaseHistory();
    fetchCreditNotesList();
  }, []);

  const [deletingSaleMovementId, setDeletingSaleMovementId] = useState<string | null>(null);

  const handleDeleteSaleMovement = async (movId: string, productName?: string, qty?: number) => {
    const confirmMsg = `Are you sure you want to delete this stock return entry for "${productName || 'product'}" (+${qty || 1} pcs)?\n\nThis will remove the return entry and revert ${qty || 1} pcs from inventory.`;
    if (!window.confirm(confirmMsg)) return;

    setDeletingSaleMovementId(movId);
    try {
      await deleteSaleReturn(movId);
      await fetchSaleHistory();
      await fetchCreditNotesList();
    } catch (err: any) {
      alert(err.response?.data?.message || 'Failed to delete return entry');
    } finally {
      setDeletingSaleMovementId(null);
    }
  };

  const fetchSaleHistory = async () => {
    setLoadingSaleHistory(true);
    try {
      const res = await api.get('/returns/sale');
      setSaleHistory(res.data || []);
    } catch (err) {
      console.error('Failed to fetch sale return history', err);
    } finally {
      setLoadingSaleHistory(false);
    }
  };

  const fetchPurchaseHistory = async () => {
    setLoadingPurchaseHistory(true);
    try {
      const res = await api.get('/returns/purchase');
      setPurchaseHistory(res.data || []);
    } catch (err) {
      console.error('Failed to fetch purchase return history', err);
    } finally {
      setLoadingPurchaseHistory(false);
    }
  };

  const fetchCreditNotesList = async () => {
    setLoadingCreditNotes(true);
    try {
      const data = await getCreditNotes();
      setCreditNotesList(data || []);
    } catch (err) {
      console.error('Failed to fetch credit notes', err);
    } finally {
      setLoadingCreditNotes(false);
    }
  };

  // Search invoice for Customer Return
  const handleSearchInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!saleSearch.trim()) return;
    setSearchingSale(true);
    setSaleError(null);
    setCreatedCreditNote(null);
    setReturnableData(null);
    setSaleReturnItems({});

    try {
      const res = await api.get('/billing', { params: { search: saleSearch.trim() } });
      const invoices = res.data.invoices || res.data || [];
      const exactMatch = invoices.find(
        (inv: any) => inv.invoiceNo.toLowerCase() === saleSearch.trim().toLowerCase(),
      );

      const targetSummary = exactMatch || (invoices.length > 0 ? invoices[0] : null);

      if (targetSummary) {
        const retData = await checkReturnability(targetSummary.id);
        setReturnableData(retData);
        // Pre-fill initial return state
        const initialItems: { [key: string]: { qty: number; reason: string } } = {};
        retData.items.forEach((item) => {
          initialItems[item.invoiceItemId] = { qty: 0, reason: '' };
        });
        setSaleReturnItems(initialItems);
      } else {
        setSaleError(`No invoice found for search query "${saleSearch}"`);
      }
    } catch (err: any) {
      setSaleError(err.response?.data?.message || 'Failed to search invoice');
    } finally {
      setSearchingSale(false);
    }
  };

  // Calculate GST-adjusted live refund summary
  const calculateLiveRefund = () => {
    if (!returnableData) return { subtotal: 0, gstTotal: 0, grandTotal: 0 };
    let subtotal = 0;
    let gstTotal = 0;

    returnableData.items.forEach((item) => {
      const retQty = saleReturnItems[item.invoiceItemId]?.qty || 0;
      if (retQty > 0) {
        const lineGross = item.rate * retQty;
        const discountProp = item.originalQty > 0 ? (item.discount / item.originalQty) * retQty : 0;
        const lineBase = lineGross - discountProp;
        const gstOnLine = lineBase * (item.gstRate / 100);

        subtotal += lineBase;
        gstTotal += gstOnLine;
      }
    });

    return {
      subtotal,
      gstTotal,
      grandTotal: subtotal + gstTotal,
    };
  };

  // Submit Customer Return
  const handleSubmitSaleReturn = async () => {
    if (!returnableData) return;
    setSaleError(null);
    setCreatedCreditNote(null);

    const itemsToReturn = Object.entries(saleReturnItems)
      .filter(([_, data]) => data.qty > 0)
      .map(([invoiceItemId, data]) => ({
        invoiceItemId,
        qty: data.qty,
        reason: data.reason,
      }));

    if (itemsToReturn.length === 0) {
      setSaleError('Please specify at least 1 item with return quantity > 0.');
      return;
    }

    setSubmittingSale(true);
    try {
      const payload = {
        invoiceId: returnableData.invoiceId,
        items: itemsToReturn,
        refundMode,
      };
      const res = await createSaleReturn(payload);
      setCreatedCreditNote(res.creditNote);
      setReturnableData(null);
      setSaleReturnItems({});
      fetchSaleHistory();
      fetchCreditNotesList();
    } catch (err: any) {
      setSaleError(err.response?.data?.message || 'Failed to process sale return');
    } finally {
      setSubmittingSale(false);
    }
  };

  // Search purchase for Supplier Return
  const handleSearchPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!purchaseSearch.trim()) return;
    setSearchingPurchase(true);
    setPurchaseError(null);
    setPurchaseSuccess(null);
    setPurchaseRecord(null);
    setPurchaseReturnItems({});

    try {
      const res = await api.get('/purchases', { params: { search: purchaseSearch.trim() } });
      const purchases: Purchase[] = res.data.purchases || res.data || [];
      const exactMatch = purchases.find(
        (p) => p.purchaseNo.toLowerCase() === purchaseSearch.trim().toLowerCase(),
      );

      const targetSummary = exactMatch || (purchases.length > 0 ? purchases[0] : null);

      if (targetSummary) {
        const fullRes = await api.get(`/purchases/${targetSummary.id}`);
        setPurchaseRecord(fullRes.data.purchase || fullRes.data);
      } else {
        setPurchaseError(`No purchase found for query "${purchaseSearch}"`);
      }
    } catch (err: any) {
      setPurchaseError(err.response?.data?.message || 'Failed to search purchase');
    } finally {
      setSearchingPurchase(false);
    }
  };

  // Submit Supplier Return
  const handleSubmitPurchaseReturn = async () => {
    if (!purchaseRecord) return;
    setPurchaseError(null);
    setPurchaseSuccess(null);

    const itemsToReturn = Object.entries(purchaseReturnItems)
      .filter(([_, data]) => data.qty > 0)
      .map(([purchaseItemId, data]) => ({
        purchaseItemId,
        qty: data.qty,
        reason: data.reason,
      }));

    if (itemsToReturn.length === 0) {
      setPurchaseError('Please specify at least 1 item with quantity > 0 to return.');
      return;
    }

    setSubmittingPurchase(true);
    try {
      const payload = {
        purchaseId: purchaseRecord.id,
        items: itemsToReturn,
      };
      const res = await api.post('/returns/purchase', payload);
      setPurchaseSuccess(
        `Purchase Return Processed! Return Credit: ₹${res.data.returnCredit.toLocaleString('en-IN')}`,
      );
      setPurchaseRecord(null);
      setPurchaseReturnItems({});
      fetchPurchaseHistory();
    } catch (err: any) {
      setPurchaseError(err.response?.data?.message || 'Failed to process purchase return');
    } finally {
      setSubmittingPurchase(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
      </div>
    );
  }

  const liveRefund = calculateLiveRefund();

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <Navbar />

      <main className="max-w-7xl mx-auto px-6 pt-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
              <button
                onClick={() => router.push('/dashboard')}
                className="hover:text-brand-600 flex items-center gap-1 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" /> Dashboard
              </button>
              <span>/</span>
              <span className="text-slate-900 font-semibold">Returns &amp; Credit Notes</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-3">
              <RotateCcw className="w-8 h-8 text-brand-600" /> Returns &amp; Credit Notes Management
            </h1>
            <p className="text-slate-600 text-sm mt-1">
              Manage sale returns, issue formal Credit Notes (GST compliant), track remaining returnable quantities &amp; supplier returns.
            </p>
          </div>

          {/* Navigation Tabs */}
          <div className="flex bg-slate-200/70 p-1 rounded-xl gap-1 self-start sm:self-auto">
            <button
              onClick={() => setActiveTab('sale')}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                activeTab === 'sale'
                  ? 'bg-white text-brand-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <RotateCcw className="w-4 h-4" /> Sale Returns
            </button>
            <button
              onClick={() => setActiveTab('credit-notes')}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                activeTab === 'credit-notes'
                  ? 'bg-white text-indigo-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <FileText className="w-4 h-4" /> Credit Notes List
            </button>
            <button
              onClick={() => setActiveTab('purchase')}
              className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                activeTab === 'purchase'
                  ? 'bg-white text-teal-700 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Truck className="w-4 h-4" /> Purchase Returns
            </button>
          </div>
        </div>

        {/* CUSTOMER SALE RETURNS TAB */}
        {activeTab === 'sale' && (
          <div className="space-y-8">
            {/* Search Bar */}
            <div className="glass-card rounded-2xl p-6 border border-slate-200 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 mb-2 flex items-center gap-2">
                <Search className="w-5 h-5 text-brand-600" /> Search Sales Invoice for Return
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Enter Invoice Number (e.g., MEE/2026-27/00001) or Customer Phone to select returnable items.
              </p>

              <form onSubmit={handleSearchInvoice} className="flex gap-3 max-w-xl">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={saleSearch}
                    onChange={(e) => setSaleSearch(e.target.value)}
                    placeholder="Search by Invoice No. or Phone..."
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-brand-500 focus:border-brand-500 font-medium"
                  />
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                </div>
                <button
                  type="submit"
                  disabled={searchingSale || !saleSearch.trim()}
                  className="px-5 py-2.5 bg-brand-700 hover:bg-brand-800 disabled:bg-slate-300 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center gap-2 cursor-pointer"
                >
                  {searchingSale ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Fetch Returnable Items'}
                </button>
              </form>

              {saleError && (
                <div className="mt-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                  <span>{saleError}</span>
                </div>
              )}
            </div>

            {/* Generated Credit Note Success Display */}
            {createdCreditNote && (
              <div className="glass-card rounded-2xl p-6 border-2 border-emerald-500 bg-emerald-50/40 shadow-lg">
                <div className="flex items-center justify-between border-b border-emerald-200 pb-4 mb-4">
                  <div className="flex items-center gap-3">
                    <CheckCircle className="w-8 h-8 text-emerald-600" />
                    <div>
                      <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-700">
                        Credit Note Generated Successfully!
                      </span>
                      <h3 className="text-2xl font-black text-slate-900">
                        {createdCreditNote.creditNoteNo}
                      </h3>
                    </div>
                  </div>
                  <button
                    onClick={() => window.print()}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center gap-2 cursor-pointer"
                  >
                    <Printer className="w-4 h-4" /> Print Credit Note
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-4 text-xs">
                  <div className="bg-white p-3 rounded-xl border border-emerald-100">
                    <span className="text-slate-500 font-medium">Refund Mode</span>
                    <p className="font-extrabold text-slate-900 text-sm">{createdCreditNote.refundMode}</p>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-emerald-100">
                    <span className="text-slate-500 font-medium">Pre-GST Return Value</span>
                    <p className="font-extrabold text-slate-900 text-sm">₹{createdCreditNote.subtotal.toFixed(2)}</p>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-emerald-100">
                    <span className="text-slate-500 font-medium">GST Refunded</span>
                    <p className="font-extrabold text-slate-900 text-sm">₹{createdCreditNote.gstAmount.toFixed(2)}</p>
                  </div>
                  <div className="bg-white p-3 rounded-xl border border-emerald-200 bg-emerald-50">
                    <span className="text-emerald-700 font-bold">Total Credit Refund</span>
                    <p className="font-black text-emerald-700 text-base">₹{createdCreditNote.total.toFixed(2)}</p>
                  </div>
                </div>

                <div className="text-xs text-slate-600 bg-white p-3 rounded-xl border border-emerald-100">
                  <span className="font-bold text-slate-800">Items Returned: </span>
                  {createdCreditNote.items.map((it) => `${it.productName} (${it.qty} qty)`).join(', ')}
                </div>
              </div>
            )}

            {/* Found Invoice Return Form */}
            {returnableData && (
              <div className="glass-card rounded-2xl p-6 border border-brand-200 bg-brand-50/10 shadow-md">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 border-b border-slate-200 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 bg-brand-100 text-brand-800 font-extrabold text-xs rounded-lg uppercase tracking-wider">
                        Invoice Verified
                      </span>
                      <span className={`px-2.5 py-1 font-extrabold text-xs rounded-lg uppercase tracking-wider ${
                        returnableData.invoiceStatus === 'FULLY_RETURNED'
                          ? 'bg-rose-100 text-rose-800'
                          : returnableData.invoiceStatus === 'PARTIALLY_RETURNED'
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                      }`}>
                        Status: {returnableData.invoiceStatus}
                      </span>
                    </div>
                    <h3 className="text-xl font-extrabold text-slate-900 mt-1">
                      {returnableData.invoiceNo}
                    </h3>
                    <div className="flex items-center gap-4 text-xs text-slate-600 mt-1">
                      <span className="flex items-center gap-1 font-semibold text-slate-800">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        Customer: {returnableData.customer?.name || 'Walk-in Customer'} ({returnableData.customer?.phone || 'N/A'})
                      </span>
                    </div>
                  </div>
                </div>

                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                  Returnable Items (Over-Return Guard Active)
                </h4>

                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white mb-6">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 uppercase font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Product Name</th>
                        <th className="py-3 px-4 text-center">Original Qty</th>
                        <th className="py-3 px-4 text-center">Already Returned</th>
                        <th className="py-3 px-4 text-center">Remaining Returnable</th>
                        <th className="py-3 px-4 text-right">Unit Rate (₹)</th>
                        <th className="py-3 px-4 text-right">GST Rate</th>
                        <th className="py-3 px-4 text-center w-28">Return Qty</th>
                        <th className="py-3 px-4 w-44">Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                      {returnableData.items.map((item) => {
                        const currentData = saleReturnItems[item.invoiceItemId] || { qty: 0, reason: '' };
                        const isFullyReturned = item.returnableQty <= 0;

                        return (
                          <tr key={item.invoiceItemId} className={isFullyReturned ? 'bg-slate-50 opacity-60' : 'hover:bg-slate-50'}>
                            <td className="py-3 px-4">
                              <div className="font-bold text-slate-900">{item.productName}</div>
                              {isFullyReturned ? (
                                <span className="text-[10px] bg-rose-100 text-rose-700 font-bold px-1.5 py-0.5 rounded">
                                  Fully Returned
                                </span>
                              ) : item.returnedQty > 0 ? (
                                <span className="text-[10px] bg-amber-100 text-amber-700 font-bold px-1.5 py-0.5 rounded">
                                  Partially Returned ({item.returnedQty}/{item.originalQty})
                                </span>
                              ) : null}
                            </td>
                            <td className="py-3 px-4 text-center font-bold text-slate-700">{item.originalQty}</td>
                            <td className="py-3 px-4 text-center font-bold text-amber-700">{item.returnedQty}</td>
                            <td className="py-3 px-4 text-center font-extrabold text-emerald-700">{item.returnableQty}</td>
                            <td className="py-3 px-4 text-right">₹{item.rate.toLocaleString('en-IN')}</td>
                            <td className="py-3 px-4 text-right">{item.gstRate}%</td>
                            <td className="py-3 px-4 text-center">
                              <input
                                type="number"
                                min="0"
                                max={item.returnableQty}
                                disabled={isFullyReturned}
                                value={currentData.qty}
                                onChange={(e) => {
                                  const val = Math.max(0, Math.min(item.returnableQty, Number(e.target.value)));
                                  setSaleReturnItems((prev) => ({
                                    ...prev,
                                    [item.invoiceItemId]: { ...currentData, qty: val },
                                  }));
                                }}
                                className="w-20 px-2 py-1 text-center font-bold bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-brand-500 disabled:bg-slate-200"
                              />
                            </td>
                            <td className="py-3 px-4">
                              <input
                                type="text"
                                disabled={isFullyReturned}
                                placeholder="Reason..."
                                value={currentData.reason}
                                onChange={(e) => {
                                  setSaleReturnItems((prev) => ({
                                    ...prev,
                                    [item.invoiceItemId]: { ...currentData, reason: e.target.value },
                                  }));
                                }}
                                className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded-lg text-xs disabled:bg-slate-200"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Refund Live Preview & Action bar */}
                <div className="flex flex-col md:flex-row justify-between items-center gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
                  <div className="space-y-1">
                    <div className="flex items-center gap-3 text-xs">
                      <label className="font-bold text-slate-700">Refund Settlement Mode:</label>
                      <select
                        value={refundMode}
                        onChange={(e) => setRefundMode(e.target.value as any)}
                        className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-bold text-slate-800 focus:ring-2 focus:ring-brand-500"
                      >
                        <option value="CASH">CASH Refund (Immediate cash payment)</option>
                        <option value="CREDIT">CREDIT (Deduct from customer balance)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center gap-6">
                    <div className="text-right text-xs">
                      <span className="text-slate-500">GST-Adjusted Refund Preview:</span>
                      <div className="flex items-baseline justify-end gap-2">
                        <span className="font-bold text-slate-700">Base: ₹{liveRefund.subtotal.toFixed(2)}</span>
                        <span className="text-slate-400">+</span>
                        <span className="font-bold text-slate-700">GST: ₹{liveRefund.gstTotal.toFixed(2)}</span>
                        <span className="text-slate-400">=</span>
                        <span className="text-lg font-black text-emerald-600">₹{liveRefund.grandTotal.toFixed(2)}</span>
                      </div>
                    </div>

                    <button
                      onClick={handleSubmitSaleReturn}
                      disabled={submittingSale || liveRefund.grandTotal <= 0}
                      className="px-6 py-3 bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-300 text-white text-xs font-extrabold rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
                    >
                      {submittingSale ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <>
                          <CheckCircle className="w-4 h-4" /> Issue Credit Note &amp; Process Return
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Past Sale Returns History */}
            <div className="glass-card rounded-2xl p-6 border border-slate-200 shadow-sm">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-brand-600" /> Restock Stock Movements (SALE_RETURN)
                </h3>
                <button
                  onClick={fetchSaleHistory}
                  className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-600 cursor-pointer"
                  title="Refresh history"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingSaleHistory ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {loadingSaleHistory ? (
                <div className="py-8 text-center text-xs text-slate-500">Loading returns ledger...</div>
              ) : saleHistory.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 border border-dashed rounded-xl">
                  No customer returns recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 uppercase font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4 text-center w-16">Action</th>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Product Name</th>
                        <th className="py-3 px-4 text-center">Restocked Qty</th>
                        <th className="py-3 px-4">Reference &amp; Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-800">
                      {saleHistory.map((mov) => (
                        <tr key={mov.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4 text-center">
                            <button
                              onClick={() => handleDeleteSaleMovement(mov.id, mov.product?.name, mov.qty)}
                              disabled={deletingSaleMovementId === mov.id}
                              className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 hover:text-rose-800 rounded-lg transition-all cursor-pointer inline-flex items-center justify-center disabled:opacity-50"
                              title="Delete return entry & revert restock"
                            >
                              {deletingSaleMovementId === mov.id ? (
                                <Loader2 className="w-4 h-4 animate-spin text-rose-500" />
                              ) : (
                                <Trash2 className="w-4 h-4 text-rose-600" />
                              )}
                            </button>
                          </td>
                          <td className="py-3 px-4 text-slate-500 font-mono">
                            {new Date(mov.createdAt).toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-900">{mov.product?.name || 'N/A'}</td>
                          <td className="py-3 px-4 text-center font-black text-emerald-700 bg-emerald-50">
                            +{mov.qty} {mov.product?.sellingUnit || 'pcs'}
                          </td>
                          <td className="py-3 px-4 text-slate-600">{mov.note || 'N/A'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* CREDIT NOTES LIST TAB */}
        {activeTab === 'credit-notes' && (
          <div className="space-y-6">
            <div className="glass-card rounded-2xl p-6 border border-slate-200 shadow-sm flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-indigo-600" /> Formal Credit Notes Register
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  List of all issued Credit Notes with pre-GST refund value, GST component, and customer ledger adjustments.
                </p>
              </div>
              <button
                onClick={fetchCreditNotesList}
                className="px-4 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 text-xs font-bold rounded-xl flex items-center gap-2 transition-all cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${loadingCreditNotes ? 'animate-spin' : ''}`} /> Refresh
              </button>
            </div>

            {loadingCreditNotes ? (
              <div className="py-12 text-center text-xs text-slate-500">Loading credit notes...</div>
            ) : creditNotesList.length === 0 ? (
              <div className="glass-card rounded-2xl p-12 text-center text-slate-500 border border-dashed">
                <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
                <p className="font-bold text-sm">No credit notes found</p>
                <p className="text-xs text-slate-400 mt-1">
                  Credit notes are generated automatically when customer sale returns are processed.
                </p>
              </div>
            ) : (
              <div className="glass-card rounded-2xl border border-slate-200 overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 uppercase font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Credit Note No.</th>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Invoice Ref</th>
                        <th className="py-3 px-4">Customer</th>
                        <th className="py-3 px-4 text-right">Subtotal</th>
                        <th className="py-3 px-4 text-right">GST</th>
                        <th className="py-3 px-4 text-right">Total Credit</th>
                        <th className="py-3 px-4 text-center">Refund Mode</th>
                        <th className="py-3 px-4 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                      {creditNotesList.map((cn) => (
                        <tr key={cn.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4 font-black text-indigo-700">{cn.creditNoteNo}</td>
                          <td className="py-3 px-4 text-slate-500 font-mono">
                            {new Date(cn.date).toLocaleDateString('en-IN')}
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            {cn.invoice?.invoiceNo || '—'}
                          </td>
                          <td className="py-3 px-4">
                            {cn.customer?.name || 'Walk-in Customer'}
                          </td>
                          <td className="py-3 px-4 text-right font-medium">₹{cn.subtotal.toFixed(2)}</td>
                          <td className="py-3 px-4 text-right font-medium text-slate-600">₹{cn.gstAmount.toFixed(2)}</td>
                          <td className="py-3 px-4 text-right font-black text-slate-900">₹{cn.total.toFixed(2)}</td>
                          <td className="py-3 px-4 text-center">
                            <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                              cn.refundMode === 'CREDIT' ? 'bg-purple-100 text-purple-800' : 'bg-emerald-100 text-emerald-800'
                            }`}>
                              {cn.refundMode}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
                            <button
                              onClick={() => setSelectedCreditNote(cn)}
                              className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg text-[11px] inline-flex items-center gap-1 transition-all cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" /> View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}

        {/* SUPPLIER PURCHASE RETURNS TAB */}
        {activeTab === 'purchase' && (
          <div className="space-y-8">
            {/* Search Bar */}
            <div className="glass-card rounded-2xl p-6 border border-slate-200 shadow-sm">
              <h2 className="text-lg font-bold text-slate-900 mb-2 flex items-center gap-2">
                <Search className="w-5 h-5 text-teal-600" /> Search Purchase Entry
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Enter Purchase Number (e.g., PUR-0001) or Supplier Name to select stock to return to vendor.
              </p>

              <form onSubmit={handleSearchPurchase} className="flex gap-3 max-w-xl">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={purchaseSearch}
                    onChange={(e) => setPurchaseSearch(e.target.value)}
                    placeholder="Search by Purchase No. or Supplier..."
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-slate-300 rounded-xl focus:ring-2 focus:ring-teal-500 focus:border-teal-500 font-medium"
                  />
                  <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
                </div>
                <button
                  type="submit"
                  disabled={searchingPurchase || !purchaseSearch.trim()}
                  className="px-5 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white font-bold text-xs rounded-xl shadow-sm transition-all flex items-center gap-2 cursor-pointer"
                >
                  {searchingPurchase ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Search Purchase'}
                </button>
              </form>

              {purchaseError && (
                <div className="mt-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-xl flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0" />
                  <span>{purchaseError}</span>
                </div>
              )}

              {purchaseSuccess && (
                <div className="mt-4 p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-bold rounded-xl flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-emerald-600 flex-shrink-0" />
                  <span>{purchaseSuccess}</span>
                </div>
              )}
            </div>

            {/* Found Purchase Form */}
            {purchaseRecord && (
              <div className="glass-card rounded-2xl p-6 border border-teal-200 bg-teal-50/20 shadow-md">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 border-b border-slate-200 pb-4">
                  <div>
                    <span className="px-2.5 py-1 bg-teal-100 text-teal-800 font-extrabold text-xs rounded-lg uppercase tracking-wider">
                      Purchase Record Found
                    </span>
                    <h3 className="text-xl font-extrabold text-slate-900 mt-1">
                      {purchaseRecord.purchaseNo}
                    </h3>
                    <div className="flex items-center gap-4 text-xs text-slate-600 mt-1">
                      <span className="flex items-center gap-1 font-semibold text-slate-800">
                        <Truck className="w-3.5 h-3.5 text-slate-400" />
                        Supplier: {purchaseRecord.supplier?.name} ({purchaseRecord.supplier?.phone})
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {new Date(purchaseRecord.date).toLocaleDateString('en-IN')}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Purchase Amount</p>
                    <p className="text-xl font-black text-slate-900">
                      ₹{purchaseRecord.total.toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>

                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">
                  Select Items to Return to Supplier
                </h4>

                <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white mb-6">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 uppercase font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Product Name</th>
                        <th className="py-3 px-4 text-center">Purchased Qty</th>
                        <th className="py-3 px-4 text-right">Cost Rate (₹)</th>
                        <th className="py-3 px-4 text-right">Amount (₹)</th>
                        <th className="py-3 px-4 text-center w-32">Return Qty</th>
                        <th className="py-3 px-4 w-48">Return Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                      {(purchaseRecord.items || []).map((item) => {
                        const currentData = purchaseReturnItems[item.id] || { qty: 0, reason: '' };
                        return (
                          <tr key={item.id} className="hover:bg-slate-50">
                            <td className="py-3 px-4 font-bold text-slate-900">
                              {item.product?.name || 'Item'}
                            </td>
                            <td className="py-3 px-4 text-center font-bold text-slate-700">{item.qty}</td>
                            <td className="py-3 px-4 text-right">₹{item.rate.toLocaleString('en-IN')}</td>
                            <td className="py-3 px-4 text-right font-semibold">₹{item.amount.toLocaleString('en-IN')}</td>
                            <td className="py-3 px-4 text-center">
                              <input
                                type="number"
                                min="0"
                                max={item.qty}
                                value={currentData.qty}
                                onChange={(e) => {
                                  const val = Math.max(0, Math.min(item.qty, Number(e.target.value)));
                                  setPurchaseReturnItems((prev) => ({
                                    ...prev,
                                    [item.id]: { ...currentData, qty: val },
                                  }));
                                }}
                                className="w-20 px-2 py-1 text-center font-bold bg-slate-50 border border-slate-300 rounded-lg focus:ring-2 focus:ring-teal-500"
                              />
                            </td>
                            <td className="py-3 px-4">
                              <input
                                type="text"
                                placeholder="Damaged shipment, transit issue..."
                                value={currentData.reason}
                                onChange={(e) => {
                                  setPurchaseReturnItems((prev) => ({
                                    ...prev,
                                    [item.id]: { ...currentData, reason: e.target.value },
                                  }));
                                }}
                                className="w-full px-2 py-1 bg-slate-50 border border-slate-300 rounded-lg text-xs"
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end bg-white p-4 rounded-xl border border-slate-200">
                  <button
                    onClick={handleSubmitPurchaseReturn}
                    disabled={submittingPurchase}
                    className="px-6 py-2.5 bg-teal-700 hover:bg-teal-800 disabled:bg-slate-300 text-white text-xs font-extrabold rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
                  >
                    {submittingPurchase ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <>
                        <CheckCircle className="w-4 h-4" /> Confirm Supplier Return
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Supplier Returns History */}
            <div className="glass-card rounded-2xl p-6 border border-slate-200 shadow-sm">
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-teal-600" /> Supplier Returns History (PURCHASE_RETURN Ledger)
                </h3>
                <button
                  onClick={fetchPurchaseHistory}
                  className="p-1.5 hover:bg-slate-100 rounded-lg text-slate-600 cursor-pointer"
                  title="Refresh history"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingPurchaseHistory ? 'animate-spin' : ''}`} />
                </button>
              </div>

              {loadingPurchaseHistory ? (
                <div className="py-8 text-center text-xs text-slate-500">Loading purchase returns...</div>
              ) : purchaseHistory.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500 border border-dashed rounded-xl">
                  No supplier returns recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 uppercase font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-3 px-4">Date</th>
                        <th className="py-3 px-4">Product Name</th>
                        <th className="py-3 px-4 text-center">Returned Qty</th>
                        <th className="py-3 px-4">Reference &amp; Reason</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-800">
                      {purchaseHistory.map((mov) => (
                        <tr key={mov.id} className="hover:bg-slate-50">
                          <td className="py-3 px-4 text-slate-500 font-mono">
                            {new Date(mov.createdAt).toLocaleString('en-IN')}
                          </td>
                          <td className="py-3 px-4 font-bold text-slate-900">{mov.product?.name || 'N/A'}</td>
                          <td className="py-3 px-4 text-center font-black text-rose-700 bg-rose-50">
                            -{mov.qty} {mov.product?.purchaseUnit || 'pcs'}
                          </td>
                          <td className="py-3 px-4 text-slate-600">{mov.note || 'N/A'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* CREDIT NOTE DETAIL MODAL */}
        {selectedCreditNote && (
          <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl border border-slate-200 animate-in fade-in zoom-in-95">
              <div className="flex justify-between items-start border-b border-slate-200 pb-4 mb-4">
                <div>
                  <span className="text-[10px] font-extrabold uppercase bg-indigo-100 text-indigo-800 px-2 py-0.5 rounded">
                    Credit Note Details
                  </span>
                  <h3 className="text-xl font-black text-slate-900 mt-1">
                    {selectedCreditNote.creditNoteNo}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Issued on {new Date(selectedCreditNote.date).toLocaleString('en-IN')}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedCreditNote(null)}
                  className="p-1 hover:bg-slate-100 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-2 gap-4 bg-slate-50 p-3 rounded-xl">
                  <div>
                    <span className="text-slate-500 font-medium">Customer:</span>
                    <p className="font-bold text-slate-900">
                      {selectedCreditNote.customer?.name || 'Walk-in Customer'}
                    </p>
                  </div>
                  <div>
                    <span className="text-slate-500 font-medium">Invoice Reference:</span>
                    <p className="font-bold text-slate-900">
                      {selectedCreditNote.invoice?.invoiceNo || 'N/A'}
                    </p>
                  </div>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-slate-100 font-bold text-slate-700 uppercase">
                      <tr>
                        <th className="p-2.5">Product</th>
                        <th className="p-2.5 text-center">Qty</th>
                        <th className="p-2.5 text-right">Rate</th>
                        <th className="p-2.5 text-right">GST %</th>
                        <th className="p-2.5 text-right">Refund Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedCreditNote.items.map((it) => (
                        <tr key={it.id}>
                          <td className="p-2.5 font-bold text-slate-900">{it.productName}</td>
                          <td className="p-2.5 text-center">{it.qty}</td>
                          <td className="p-2.5 text-right">₹{it.rate.toFixed(2)}</td>
                          <td className="p-2.5 text-right">{it.gstRate}%</td>
                          <td className="p-2.5 text-right font-bold text-slate-900">₹{it.amount.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-between items-center bg-slate-900 text-white p-4 rounded-xl">
                  <div>
                    <p className="text-[10px] text-slate-400 uppercase">Refund Mode</p>
                    <p className="font-bold text-emerald-400">{selectedCreditNote.refundMode}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] text-slate-400 uppercase">Total Credit</p>
                    <p className="text-xl font-black">₹{selectedCreditNote.total.toFixed(2)}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
