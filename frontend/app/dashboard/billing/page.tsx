'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { CustomerSearchCombobox } from '@/components/CustomerSearchCombobox';
import { confirmSale, getInvoicePdfUrl, getThermalReceiptPdfUrl, sendWhatsAppInvoice, getWhatsAppShareUrl, type PaymentMode, type CartItem, type WhatsappStatus } from '@/lib/api/billing';
import { WhatsAppSendButton } from '@/components/WhatsAppSendButton';
import { getProductByBarcode, searchProducts, createProduct, type Product } from '@/lib/api/products';
import { getCategories } from '@/lib/api/categories';
import {
  Barcode, Search, ShoppingCart, Trash2, Plus, Minus,
  CheckCircle, Receipt, FileText, Loader2, X, AlertTriangle,
  User, CreditCard, Banknote, Smartphone, ChevronRight,
  Package, Tag, RefreshCw, History, Printer, Send,
} from 'lucide-react';

// ─── Types ────────────────────────────────────────────────────────────────────

interface CartLine {
  productId: string;
  productName: string;
  hsnCode?: string;
  sellingUnit: string;
  qty: number;
  rate: number;
  gstRate: number;
  discount: number; // per-item discount in ₹
  serialNumber?: string;
}

interface SearchResult {
  id: string;
  name: string;
  brand?: string;
  sellingPrice: number;
  currentStock: number;
  sellingUnit: string;
  gstRate: string;
  hsnCode?: string;
  barcodes?: { barcode: string }[];
}

type InputMode = 'idle' | 'scanning' | 'typing';

const PAYMENT_MODES: { mode: PaymentMode; label: string; icon: React.ReactNode; color: string }[] = [
  { mode: 'CASH', label: 'Cash', icon: <Banknote className="w-4 h-4" />, color: 'bg-emerald-600 hover:bg-emerald-700' },
  { mode: 'UPI', label: 'UPI', icon: <Smartphone className="w-4 h-4" />, color: 'bg-violet-600 hover:bg-violet-700' },
  { mode: 'CARD', label: 'Card', icon: <CreditCard className="w-4 h-4" />, color: 'bg-blue-600 hover:bg-blue-700' },
  { mode: 'CREDIT', label: 'Credit', icon: <Receipt className="w-4 h-4" />, color: 'bg-amber-600 hover:bg-amber-700' },
];

const GST_RATE_MAP: Record<string, number> = {
  GST_0: 0, GST_5: 5, GST_12: 12, GST_18: 18, GST_28: 28,
};

function gstNumeric(gstRate: string): number {
  return GST_RATE_MAP[gstRate] ?? 0;
}

function lineTotal(line: CartLine): number {
  const gross = line.rate * line.qty;
  return Math.max(0, gross - line.discount);
}

// ─── Quick-Add Form ────────────────────────────────────────────────────────────

interface QuickAddFormProps {
  initialName?: string;
  initialBarcode?: string;
  onAdded: (product: Product) => void;
  onCancel: () => void;
}

function QuickAddForm({ initialName, initialBarcode, onAdded, onCancel }: QuickAddFormProps) {
  const [form, setForm] = useState({
    name: initialName || '',
    barcode: initialBarcode || '',
    sellingPrice: '',
    purchasePrice: '',
    gstRate: 'GST_0',
    sellingUnit: 'pcs',
    categoryId: '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    getCategories().then((r) => setCategories(r.categories)).catch(() => {});
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await createProduct({
        name: form.name,
        sellingPrice: parseFloat(form.sellingPrice) || 0,
        purchasePrice: parseFloat(form.purchasePrice) || 0,
        gstRate: form.gstRate as any,
        sellingUnit: form.sellingUnit,
        categoryId: form.categoryId || undefined,
        // @ts-ignore - extended field
        barcode: form.barcode || undefined,
        openingStock: 0,
      });
      onAdded(res.product);
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Failed to create product');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-5 mb-4 shadow-lg">
      <div className="flex items-center gap-2 mb-4">
        <div className="w-8 h-8 bg-amber-400 rounded-lg flex items-center justify-center">
          <Package className="w-4 h-4 text-white" />
        </div>
        <div>
          <h3 className="font-bold text-slate-900 text-sm">Quick Add New Product</h3>
          <p className="text-xs text-slate-500">Product not found — add it instantly to continue billing</p>
        </div>
        <button onClick={onCancel} className="ml-auto text-slate-400 hover:text-slate-700 cursor-pointer">
          <X className="w-5 h-5" />
        </button>
      </div>

      {error && (
        <div className="mb-3 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 flex-shrink-0" />
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-3">
        <div className="col-span-2">
          <label className="block text-xs font-semibold text-slate-700 mb-1">Product Name *</label>
          <input
            required
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400"
            placeholder="e.g. Anchor Switch 6A"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Selling Price (₹) *</label>
          <input
            required
            type="number"
            min="0"
            step="0.01"
            value={form.sellingPrice}
            onChange={(e) => setForm((f) => ({ ...f, sellingPrice: e.target.value }))}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Purchase Price (₹)</label>
          <input
            type="number"
            min="0"
            step="0.01"
            value={form.purchasePrice}
            onChange={(e) => setForm((f) => ({ ...f, purchasePrice: e.target.value }))}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">GST Rate</label>
          <select
            value={form.gstRate}
            onChange={(e) => setForm((f) => ({ ...f, gstRate: e.target.value }))}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            <option value="GST_0">0%</option>
            <option value="GST_5">5%</option>
            <option value="GST_12">12%</option>
            <option value="GST_18">18%</option>
            <option value="GST_28">28%</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Unit</label>
          <input
            value={form.sellingUnit}
            onChange={(e) => setForm((f) => ({ ...f, sellingUnit: e.target.value }))}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400"
            placeholder="pcs / mtr / kg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Barcode</label>
          <input
            value={form.barcode}
            onChange={(e) => setForm((f) => ({ ...f, barcode: e.target.value }))}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
          <select
            value={form.categoryId}
            onChange={(e) => setForm((f) => ({ ...f, categoryId: e.target.value }))}
            className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-400"
          >
            <option value="">None</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
        <div className="col-span-2 flex gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 border border-slate-300 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            Add & Bill
          </button>
        </div>
      </form>
    </div>
  );
}

// ─── Main POS Page ─────────────────────────────────────────────────────────────

export default function BillingPage() {
  const router = useRouter();

  // Cart state
  const [cart, setCart] = useState<CartLine[]>([]);
  const [invoiceType, setInvoiceType] = useState<'TAX_INVOICE' | 'BILL_OF_SUPPLY'>('TAX_INVOICE');
  const [billDiscount, setBillDiscount] = useState(0);
  const [paymentMode, setPaymentMode] = useState<PaymentMode>('CASH');
  const [selectedCustomer, setSelectedCustomer] = useState<{ id: string; name: string; phone: string; gstin?: string } | null>(null);
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [notes, setNotes] = useState('');

  // Input / scan state
  const [inputValue, setInputValue] = useState('');
  const [inputMode, setInputMode] = useState<InputMode>('idle');
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);
  const [isSearching, setIsSearching] = useState(false);

  // Quick-add form
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [quickAddBarcode, setQuickAddBarcode] = useState('');
  const [quickAddName, setQuickAddName] = useState('');

  // Confirmation state
  const [confirming, setConfirming] = useState(false);
  const [confirmed, setConfirmed] = useState<{
    invoiceId: string;
    invoiceNo: string;
    whatsappStatus?: WhatsappStatus;
    phone?: string | null;
  } | null>(null);
  const [confirmError, setConfirmError] = useState('');

  // Keystroke timing for barcode vs search detection
  const lastKeyTimeRef = useRef<number>(0);
  const keyIntervalBuffer = useRef<number[]>([]);
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Auto-focus input on mount
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Re-focus after confirm dialog closed
  useEffect(() => {
    if (!confirmed && !showQuickAdd) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [confirmed, showQuickAdd]);

  // ── Smart scan/search detection ──────────────────────────────────────────────

  const addProductToCart = useCallback((product: SearchResult, qty = 1) => {
    setCart((prev) => {
      const existing = prev.findIndex((l) => l.productId === product.id);
      if (existing >= 0) {
        return prev.map((l, i) =>
          i === existing ? { ...l, qty: l.qty + qty } : l,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name + (product.brand ? ` (${product.brand})` : ''),
          hsnCode: product.hsnCode,
          sellingUnit: product.sellingUnit,
          qty,
          rate: product.sellingPrice,
          gstRate: gstNumeric(product.gstRate),
          discount: 0,
        },
      ];
    });
    setInputValue('');
    setSearchResults([]);
    setShowDropdown(false);
    setInputMode('idle');
    keyIntervalBuffer.current = [];
  }, []);

  const handleBarcodeScanned = useCallback(async (barcode: string) => {
    try {
      const res = await getProductByBarcode(barcode);
      if (res.product) {
        addProductToCart(res.product as unknown as SearchResult);
      } else {
        // Unknown barcode → open quick-add
        setQuickAddBarcode(barcode);
        setQuickAddName('');
        setShowQuickAdd(true);
        setInputValue('');
      }
    } catch {
      setQuickAddBarcode(barcode);
      setShowQuickAdd(true);
      setInputValue('');
    }
  }, [addProductToCart]);

  const handleKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    const now = Date.now();
    const gap = now - lastKeyTimeRef.current;
    lastKeyTimeRef.current = now;

    if (e.key === 'Enter') {
      const val = inputValue.trim();
      if (!val) return;

      // Determine if barcode scan: majority of intervals < 50ms
      const isScan = keyIntervalBuffer.current.length > 2 &&
        keyIntervalBuffer.current.filter((g) => g < 55).length / keyIntervalBuffer.current.length > 0.7;

      keyIntervalBuffer.current = [];

      if (isScan) {
        handleBarcodeScanned(val);
      } else {
        // Manual Enter on search result — if single result, add it
        if (searchResults.length === 1) {
          addProductToCart(searchResults[0]);
        } else if (searchResults.length === 0 && val) {
          setQuickAddName(val);
          setQuickAddBarcode('');
          setShowQuickAdd(true);
          setInputValue('');
        }
      }
      return;
    }

    keyIntervalBuffer.current.push(gap);
    if (keyIntervalBuffer.current.length > 20) keyIntervalBuffer.current.shift();
  }, [inputValue, searchResults, handleBarcodeScanned, addProductToCart]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInputValue(val);
    setShowDropdown(false);

    if (!val.trim()) {
      setSearchResults([]);
      return;
    }

    // Debounce search for human typing
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(async () => {
      setIsSearching(true);
      try {
        const res = await searchProducts(val);
        setSearchResults(res.products as unknown as SearchResult[]);
        setShowDropdown(true);
      } catch {
        setSearchResults([]);
      } finally {
        setIsSearching(false);
      }
    }, 250);
  }, []);

  // ── Cart operations ──────────────────────────────────────────────────────────

  const updateQty = (idx: number, delta: number) => {
    setCart((prev) =>
      prev.map((l, i) => {
        if (i !== idx) return l;
        const newQty = Math.max(0.5, parseFloat((l.qty + delta).toFixed(2)));
        return { ...l, qty: newQty };
      }),
    );
  };

  const setQty = (idx: number, value: string) => {
    const n = parseFloat(value);
    if (!isNaN(n) && n > 0) {
      setCart((prev) => prev.map((l, i) => (i === idx ? { ...l, qty: n } : l)));
    }
  };

  const setRate = (idx: number, value: string) => {
    const n = parseFloat(value);
    if (!isNaN(n) && n >= 0) {
      setCart((prev) => prev.map((l, i) => (i === idx ? { ...l, rate: n } : l)));
    }
  };

  const setItemDiscount = (idx: number, value: string) => {
    const n = parseFloat(value) || 0;
    setCart((prev) => prev.map((l, i) => (i === idx ? { ...l, discount: n } : l)));
  };

  const setGstRate = (idx: number, rate: number) => {
    setCart((prev) => prev.map((l, i) => (i === idx ? { ...l, gstRate: rate } : l)));
  };

  const setSerialNumber = (idx: number, serial: string) => {
    setCart((prev) => prev.map((l, i) => (i === idx ? { ...l, serialNumber: serial } : l)));
  };

  const removeItem = (idx: number) => setCart((prev) => prev.filter((_, i) => i !== idx));

  // ── Totals ───────────────────────────────────────────────────────────────────

  const subtotal = cart.reduce((s, l) => s + lineTotal(l), 0);
  const totalItemDiscount = cart.reduce((s, l) => s + l.discount, 0);
  const afterDiscount = Math.max(0, subtotal - billDiscount);

  // Compute GST breakdown on top of taxable subtotal
  const cgstTotal = cart.reduce((s, l) => {
    const taxable = lineTotal(l);
    return s + (taxable * (l.gstRate / 200));
  }, 0);
  const sgstTotal = cgstTotal;
  const totalGst = cgstTotal + sgstTotal;
  const grandTotal = Math.round(afterDiscount + totalGst);

  // ── Confirm sale ─────────────────────────────────────────────────────────────

  const handleConfirm = async () => {
    if (cart.length === 0) return;
    setConfirming(true);
    setConfirmError('');
    try {
      const res = await confirmSale({
        invoiceType,
        items: cart.map((l) => ({
          productId: l.productId,
          qty: l.qty,
          rate: l.rate,
          discount: l.discount,
          gstRate: invoiceType === 'BILL_OF_SUPPLY' ? 0 : l.gstRate,
          serialNumber: l.serialNumber || undefined,
        })),
        customerId: selectedCustomer?.id,
        customerName: walkInName || undefined,
        customerPhone: walkInPhone || undefined,
        paymentMode,
        billDiscount: billDiscount || undefined,
        notes: notes || undefined,
      });
      setConfirmed({
        invoiceId: res.invoice.id,
        invoiceNo: res.invoiceNo,
        whatsappStatus: res.invoice.whatsappStatus,
        phone: res.invoice.customerPhone || selectedCustomer?.phone || walkInPhone || null,
      });
    } catch (err: any) {
      setConfirmError(err?.response?.data?.message || 'Failed to confirm sale');
    } finally {
      setConfirming(false);
    }
  };

  const handleNewSale = () => {
    setCart([]);
    setBillDiscount(0);
    setPaymentMode('CASH');
    setSelectedCustomer(null);
    setWalkInName('');
    setWalkInPhone('');
    setNotes('');
    setConfirmed(null);
    setConfirmError('');
    setInputValue('');
    setTimeout(() => inputRef.current?.focus(), 100);
  };

  // ─── Success Screen ──────────────────────────────────────────────────────────
  if (confirmed) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="flex items-center justify-center min-h-[calc(100vh-80px)] px-6">
          <div className="glass-card rounded-3xl p-10 max-w-md w-full text-center shadow-2xl border border-emerald-200 bg-gradient-to-b from-emerald-50 to-white">
            <div className="w-20 h-20 bg-emerald-500 rounded-full flex items-center justify-center mx-auto mb-6 shadow-lg shadow-emerald-500/30">
              <CheckCircle className="w-10 h-10 text-white" />
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900 mb-2">Sale Confirmed!</h2>
            <p className="text-slate-500 text-sm mb-4">Invoice has been generated and stock deducted.</p>

            <div className="bg-slate-900 text-white rounded-2xl px-6 py-4 mb-6">
              <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">Invoice Number</p>
              <p className="text-2xl font-mono font-bold text-emerald-400">{confirmed.invoiceNo}</p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-4">
              <a
                href={getInvoicePdfUrl(confirmed.invoiceId)}
                target="_blank"
                rel="noopener noreferrer"
                className="py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition"
              >
                <FileText className="w-4 h-4" />
                A4 PDF
              </a>
              <a
                href={getThermalReceiptPdfUrl(confirmed.invoiceId)}
                target="_blank"
                rel="noopener noreferrer"
                className="py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition"
              >
                <Printer className="w-4 h-4" />
                Thermal
              </a>
              <WhatsAppSendButton
                invoiceId={confirmed.invoiceId}
                currentStatus={confirmed.whatsappStatus || 'NOT_SENT'}
                phoneAvailable={Boolean(confirmed.phone || selectedCustomer?.phone || walkInPhone)}
                onStatusChange={(newStatus) => {
                  setConfirmed((prev) => (prev ? { ...prev, whatsappStatus: newStatus } : null));
                }}
              />
              <button
                onClick={() => router.push(`/dashboard/billing/invoices/${confirmed.invoiceId}`)}
                className="py-3 bg-slate-700 hover:bg-slate-800 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
              >
                <Receipt className="w-4 h-4" />
                Details
              </button>
            </div>

            <button
              onClick={handleNewSale}
              className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl text-sm flex items-center justify-center gap-2 transition cursor-pointer shadow-lg shadow-emerald-600/20"
            >
              <RefreshCw className="w-4 h-4" />
              New Sale
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── Main POS UI ──────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-slate-50 pb-6">
      <Navbar />

      <div className="max-w-[1400px] mx-auto px-4 pt-6">
        {/* Page header */}
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-brand-700 rounded-xl flex items-center justify-center shadow-md shadow-brand-700/20">
              <ShoppingCart className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold text-slate-900">POS Billing Desk</h1>
                
                {/* Invoice Type Selector Toggle */}
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200 ml-2">
                  <button
                    type="button"
                    onClick={() => setInvoiceType('TAX_INVOICE')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                      invoiceType === 'TAX_INVOICE'
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Tax Invoice (GST)
                  </button>
                  <button
                    type="button"
                    onClick={() => setInvoiceType('BILL_OF_SUPPLY')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                      invoiceType === 'BILL_OF_SUPPLY'
                        ? 'bg-amber-600 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Bill of Supply (Exempt)
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-500">Scan barcode or type to search products</p>
            </div>
          </div>
          <button
            onClick={() => router.push('/dashboard/billing/invoices')}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-medium text-slate-700 transition cursor-pointer shadow-sm"
          >
            <History className="w-4 h-4" />
            Invoice History
          </button>
        </div>

        {/* Two-column layout */}
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-5">

          {/* LEFT: Scan/Search + Cart */}
          <div className="space-y-4">

            {/* Smart input box */}
            <div className="glass-card rounded-2xl p-4 border border-slate-200 shadow-sm">
              <div className="relative">
                <div className="absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                  {isSearching ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : inputValue ? (
                    <Search className="w-5 h-5" />
                  ) : (
                    <Barcode className="w-5 h-5" />
                  )}
                </div>
                <input
                  ref={inputRef}
                  id="pos-search-input"
                  type="text"
                  value={inputValue}
                  onChange={handleInputChange}
                  onKeyDown={handleKeyDown}
                  onFocus={() => inputValue && setShowDropdown(true)}
                  onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
                  placeholder="Scan barcode or type product name…"
                  autoComplete="off"
                  className="w-full pl-12 pr-4 py-4 text-base rounded-xl border-2 border-brand-300 focus:outline-none focus:border-brand-600 bg-white text-slate-900 font-medium placeholder-slate-400 shadow-sm transition"
                />
                {inputValue && (
                  <button
                    onClick={() => { setInputValue(''); setShowDropdown(false); setSearchResults([]); }}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Dropdown results */}
              {showDropdown && searchResults.length > 0 && (
                <div className="mt-2 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden max-h-72 overflow-y-auto z-50">
                  {searchResults.map((product) => (
                    <button
                      key={product.id}
                      onMouseDown={() => addProductToCart(product)}
                      className="w-full flex items-center gap-3 px-4 py-3 hover:bg-brand-50 transition text-left border-b border-slate-100 last:border-0 cursor-pointer"
                    >
                      <div className="w-8 h-8 bg-slate-100 rounded-lg flex items-center justify-center flex-shrink-0">
                        <Package className="w-4 h-4 text-slate-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-slate-900 text-sm truncate">{product.name}</p>
                        {product.brand && <p className="text-xs text-slate-500">{product.brand}</p>}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="font-bold text-slate-900 text-sm">₹{product.sellingPrice.toFixed(2)}</p>
                        <p className={`text-xs font-medium ${product.currentStock <= 0 ? 'text-red-500' : 'text-emerald-600'}`}>
                          {product.currentStock} {product.sellingUnit}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-slate-300 flex-shrink-0" />
                    </button>
                  ))}
                  {/* "Not found" quick-add */}
                  <button
                    onMouseDown={() => { setQuickAddName(inputValue); setQuickAddBarcode(''); setShowQuickAdd(true); setInputValue(''); setShowDropdown(false); }}
                    className="w-full flex items-center gap-2 px-4 py-3 hover:bg-amber-50 transition text-left text-sm font-medium text-amber-700 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    Add "{inputValue}" as new product
                  </button>
                </div>
              )}

              {showDropdown && !isSearching && searchResults.length === 0 && inputValue.trim().length > 1 && (
                <div className="mt-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 text-sm text-amber-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4" />
                  No products found.
                  <button
                    onClick={() => { setQuickAddName(inputValue); setShowQuickAdd(true); setInputValue(''); setShowDropdown(false); }}
                    className="underline font-semibold cursor-pointer"
                  >
                    Add new product
                  </button>
                </div>
              )}
            </div>

            {/* Quick-add form */}
            {showQuickAdd && (
              <QuickAddForm
                initialName={quickAddName}
                initialBarcode={quickAddBarcode}
                onAdded={(product) => {
                  addProductToCart(product as unknown as SearchResult);
                  setShowQuickAdd(false);
                }}
                onCancel={() => setShowQuickAdd(false)}
              />
            )}

            {/* Cart Table */}
            <div className="glass-card rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
                <div className="flex items-center gap-2">
                  <ShoppingCart className="w-4 h-4 text-brand-600" />
                  <span className="font-bold text-slate-900 text-sm">Cart</span>
                  {cart.length > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-brand-100 text-brand-700">
                      {cart.length} {cart.length === 1 ? 'item' : 'items'}
                    </span>
                  )}
                </div>
                {cart.length > 0 && (
                  <button
                    onClick={() => setCart([])}
                    className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1 transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Clear all
                  </button>
                )}
              </div>

              {cart.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-slate-400">
                  <ShoppingCart className="w-12 h-12 mb-3 opacity-30" />
                  <p className="font-medium text-sm">Cart is empty</p>
                  <p className="text-xs mt-1">Scan a barcode or search a product to begin</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-slate-50 border-b border-slate-100">
                      <tr className="text-xs font-bold text-slate-600 uppercase">
                        <th className="px-4 py-3 text-left">Product</th>
                        <th className="px-3 py-3 text-center w-32">Qty</th>
                        <th className="px-3 py-3 text-right w-28">Rate (₹)</th>
                        <th className="px-3 py-3 text-center w-24">GST %</th>
                        <th className="px-3 py-3 text-right w-24">Disc (₹)</th>
                        <th className="px-3 py-3 text-right w-28">Amount</th>
                        <th className="px-3 py-3 w-10"></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {cart.map((line, idx) => (
                        <tr key={`${line.productId}-${idx}`} className="hover:bg-slate-50/50 transition group">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900 text-sm leading-tight">{line.productName}</p>
                            {line.hsnCode && (
                              <p className="text-xs text-slate-400 mt-0.5">HSN: {line.hsnCode}</p>
                            )}
                            <div className="mt-1">
                              <input
                                type="text"
                                placeholder="Serial No. / S/N (Optional)"
                                value={line.serialNumber || ''}
                                onChange={(e) => setSerialNumber(idx, e.target.value)}
                                className="w-full text-xs px-2 py-0.5 bg-slate-50 border border-slate-200 rounded focus:outline-none focus:ring-1 focus:ring-brand-500 font-mono text-slate-700"
                              />
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-1 justify-center">
                              <button
                                onClick={() => updateQty(idx, -1)}
                                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition cursor-pointer"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <input
                                type="number"
                                min="0.5"
                                step="0.5"
                                value={line.qty}
                                onChange={(e) => setQty(idx, e.target.value)}
                                className="w-14 text-center border border-slate-200 rounded-lg py-1 text-sm font-bold focus:outline-none focus:ring-1 focus:ring-brand-400"
                              />
                              <button
                                onClick={() => updateQty(idx, 1)}
                                className="w-7 h-7 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <input
                              type="number"
                              min="0"
                              step="0.01"
                              value={line.rate}
                              onChange={(e) => setRate(idx, e.target.value)}
                              className="w-24 text-right border border-slate-200 rounded-lg py-1.5 px-2 text-sm font-semibold focus:outline-none focus:ring-1 focus:ring-brand-400 ml-auto block"
                            />
                          </td>
                          <td className="px-3 py-3 text-center">
                            <select
                              value={line.gstRate}
                              onChange={(e) => setGstRate(idx, parseFloat(e.target.value))}
                              className="border border-slate-200 rounded-lg py-1 px-2 text-xs font-semibold bg-white focus:outline-none focus:ring-1 focus:ring-brand-400 cursor-pointer"
                            >
                              <option value={0}>0%</option>
                              <option value={5}>5%</option>
                              <option value={12}>12%</option>
                              <option value={18}>18%</option>
                              <option value={28}>28%</option>
                            </select>
                          </td>
                          <td className="px-3 py-3">
                            <input
                              type="number"
                              min="0"
                              step="0.5"
                              value={line.discount || ''}
                              placeholder="0"
                              onChange={(e) => setItemDiscount(idx, e.target.value)}
                              className="w-20 text-right border border-slate-200 rounded-lg py-1.5 px-2 text-sm focus:outline-none focus:ring-1 focus:ring-amber-400 ml-auto block"
                            />
                          </td>
                          <td className="px-3 py-3 text-right">
                            <span className="font-bold text-slate-900">₹{lineTotal(line).toFixed(2)}</span>
                          </td>
                          <td className="px-3 py-3">
                            <button
                              onClick={() => removeItem(idx)}
                              className="w-7 h-7 rounded-lg text-slate-300 hover:bg-red-50 hover:text-red-500 flex items-center justify-center transition cursor-pointer opacity-0 group-hover:opacity-100"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Bill Summary + Customer + Payment */}
          <div className="space-y-4">

            {/* Customer Panel */}
            <div className="glass-card rounded-2xl p-5 border border-slate-200 shadow-sm">
              <h3 className="font-bold text-slate-900 text-sm mb-4 flex items-center gap-2">
                <User className="w-4 h-4 text-brand-600" />
                Customer (Optional)
              </h3>

              <CustomerSearchCombobox
                selected={selectedCustomer as any}
                onSelect={(c) => {
                  if (c) {
                    setSelectedCustomer({ id: c.id, name: c.name, phone: c.phone, gstin: c.gstin });
                    setWalkInName('');
                    setWalkInPhone('');
                  } else {
                    setSelectedCustomer(null);
                  }
                }}
                placeholder="Search by name or phone…"
              />

              {!selectedCustomer && (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <input
                    value={walkInName}
                    onChange={(e) => setWalkInName(e.target.value)}
                    placeholder="Walk-in name"
                    className="px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-brand-400 bg-white"
                  />
                  <input
                    value={walkInPhone}
                    onChange={(e) => setWalkInPhone(e.target.value)}
                    placeholder="Phone (for WA)"
                    className="px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-brand-400 bg-white"
                  />
                </div>
              )}

              {selectedCustomer && (
                <div className="mt-3 flex items-center justify-between bg-brand-50 border border-brand-200 rounded-xl px-3 py-2.5">
                  <div>
                    <p className="font-semibold text-slate-900 text-sm">{selectedCustomer.name}</p>
                    <p className="text-xs text-slate-500">{selectedCustomer.phone}</p>
                  </div>
                  <button
                    onClick={() => setSelectedCustomer(null)}
                    className="text-slate-400 hover:text-red-500 transition cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Payment Mode */}
            <div className="glass-card rounded-2xl p-5 border border-slate-200 shadow-sm">
              <h3 className="font-bold text-slate-900 text-sm mb-3 flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-brand-600" />
                Payment Mode
              </h3>
              <div className="grid grid-cols-2 gap-2">
                {PAYMENT_MODES.map(({ mode, label, icon, color }) => (
                  <button
                    key={mode}
                    onClick={() => setPaymentMode(mode)}
                    className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-bold transition cursor-pointer border-2 ${
                      paymentMode === mode
                        ? `${color} text-white border-transparent shadow-md`
                        : 'bg-white text-slate-700 border-slate-200 hover:border-brand-300'
                    }`}
                  >
                    {icon}
                    {label}
                  </button>
                ))}
              </div>
              {paymentMode === 'CREDIT' && !selectedCustomer && (
                <p className="mt-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0" />
                  Please select a customer for credit sales
                </p>
              )}
            </div>

            {/* Bill Summary */}
            <div className="glass-card rounded-2xl p-5 border border-slate-200 shadow-sm">
              <h3 className="font-bold text-slate-900 text-sm mb-4 flex items-center gap-2">
                <Tag className="w-4 h-4 text-brand-600" />
                Bill Summary
              </h3>

              <div className="space-y-2.5 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal ({cart.length} items)</span>
                  <span className="font-semibold text-slate-900">₹{subtotal.toFixed(2)}</span>
                </div>
                {totalItemDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Item Discounts</span>
                    <span className="font-semibold">-₹{totalItemDiscount.toFixed(2)}</span>
                  </div>
                )}

                {/* Bill-level discount */}
                <div className="flex items-center justify-between">
                  <span className="text-slate-600">Bill Discount (₹)</span>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={billDiscount || ''}
                    placeholder="0"
                    onChange={(e) => setBillDiscount(parseFloat(e.target.value) || 0)}
                    className="w-24 text-right border border-slate-200 rounded-lg py-1 px-2 text-sm focus:outline-none focus:ring-1 focus:ring-emerald-400"
                  />
                </div>

                <div className="border-t border-slate-100 pt-2 space-y-1.5">
                  <div className="flex justify-between text-slate-500 text-xs">
                    <span>CGST</span>
                    <span>₹{cgstTotal.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-slate-500 text-xs">
                    <span>SGST</span>
                    <span>₹{sgstTotal.toFixed(2)}</span>
                  </div>
                </div>

                <div className="border-t-2 border-slate-200 pt-3 flex justify-between items-center">
                  <span className="font-extrabold text-slate-900 text-base">Grand Total</span>
                  <span className="font-extrabold text-2xl text-brand-700">₹{grandTotal.toFixed(2)}</span>
                </div>
              </div>

              {/* Notes */}
              <div className="mt-4">
                <input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Notes (optional)"
                  className="w-full px-3 py-2 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-brand-400 bg-white"
                />
              </div>

              {/* Error */}
              {confirmError && (
                <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 flex-shrink-0" />
                  {confirmError}
                </div>
              )}

              {/* Confirm button */}
              <button
                onClick={handleConfirm}
                disabled={cart.length === 0 || confirming || (paymentMode === 'CREDIT' && !selectedCustomer)}
                className="mt-4 w-full py-4 bg-brand-700 hover:bg-brand-800 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-extrabold text-base rounded-2xl flex items-center justify-center gap-3 transition-all shadow-lg shadow-brand-700/30 active:scale-95 cursor-pointer"
              >
                {confirming ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Confirming…
                  </>
                ) : (
                  <>
                    <CheckCircle className="w-5 h-5" />
                    Confirm Sale — ₹{grandTotal.toFixed(2)}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
