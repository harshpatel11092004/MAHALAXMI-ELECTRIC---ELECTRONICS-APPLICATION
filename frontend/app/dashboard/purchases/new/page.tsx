'use client';

import React, { useCallback, useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { searchSuppliers, type Supplier } from '@/lib/api/suppliers';
import { searchProducts, getProductByBarcode, createProduct, type Product } from '@/lib/api/products';
import { createPurchase } from '@/lib/api/purchases';
import {
  ChevronLeft, Barcode, Search, Plus, Trash2, Loader2, AlertTriangle,
  CheckCircle2, Truck, Package, IndianRupee, ShoppingCart, X, Scan,
} from 'lucide-react';

function formatINR(n: number) {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);
}

interface CartItem {
  product: Product;
  qty: number;
  rate: number;
}

interface NewProductForm {
  name: string;
  barcode: string;
  unit: string;
  sellingPrice: string;
  gstRate: string;
}

export default function NewPurchasePage() {
  const router = useRouter();

  // ── Supplier selection ────────────────────────────────────────────────────────
  const [supplierQuery, setSupplierQuery] = useState('');
  const [supplierResults, setSupplierResults] = useState<Supplier[]>([]);
  const [supplierLoading, setSupplierLoading] = useState(false);
  const [supplierOpen, setSupplierOpen] = useState(false);
  const [selectedSupplier, setSelectedSupplier] = useState<Supplier | null>(null);

  // ── Product lookup (barcode / name search) ────────────────────────────────────
  const [productQuery, setProductQuery] = useState('');
  const [productResults, setProductResults] = useState<Product[]>([]);
  const [productLoading, setProductLoading] = useState(false);
  const [productOpen, setProductOpen] = useState(false);
  const [barcodeMode, setBarcodeMode] = useState(false); // true = scan mode
  const barcodeInputRef = useRef<HTMLInputElement>(null);

  // ── Cart ──────────────────────────────────────────────────────────────────────
  const [cart, setCart] = useState<CartItem[]>([]);

  // ── Inline "Add new product" form ─────────────────────────────────────────────
  const [showNewProduct, setShowNewProduct] = useState(false);
  const [newProduct, setNewProduct] = useState<NewProductForm>({ name: '', barcode: '', unit: 'pcs', sellingPrice: '', gstRate: '0' });
  const [addingProduct, setAddingProduct] = useState(false);
  const [addProductError, setAddProductError] = useState<string | null>(null);

  // ── Purchase form ─────────────────────────────────────────────────────────────
  const [invoiceRef, setInvoiceRef] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  // ── Supplier debounce ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (!supplierQuery.trim()) { setSupplierResults([]); setSupplierOpen(false); return; }
    const t = setTimeout(async () => {
      setSupplierLoading(true);
      try { const d = await searchSuppliers(supplierQuery); setSupplierResults(d.suppliers); setSupplierOpen(true); }
      finally { setSupplierLoading(false); }
    }, 280);
    return () => clearTimeout(t);
  }, [supplierQuery]);

  // ── Product debounce (name search mode) ───────────────────────────────────────
  useEffect(() => {
    if (barcodeMode || !productQuery.trim()) { setProductResults([]); setProductOpen(false); return; }
    const t = setTimeout(async () => {
      setProductLoading(true);
      try { const d = await searchProducts(productQuery); setProductResults(d.products); setProductOpen(true); }
      finally { setProductLoading(false); }
    }, 280);
    return () => clearTimeout(t);
  }, [productQuery, barcodeMode]);

  // ── Add product to cart ───────────────────────────────────────────────────────
  const addToCart = useCallback((product: Product) => {
    setCart(prev => {
      const idx = prev.findIndex(c => c.product.id === product.id);
      if (idx !== -1) {
        const updated = [...prev];
        updated[idx] = { ...updated[idx], qty: updated[idx].qty + 1 };
        return updated;
      }
      return [...prev, { product, qty: 1, rate: product.purchasePrice || 0 }];
    });
    setProductQuery('');
    setProductOpen(false);
  }, []);

  // ── Barcode scan handler ──────────────────────────────────────────────────────
  const handleBarcodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const barcode = productQuery.trim();
    if (!barcode) return;
    setProductLoading(true);
    try {
      const { product } = await getProductByBarcode(barcode);
      if (product) {
        addToCart(product);
      } else {
        // Unknown barcode — prefill the new-product quick-form
        setNewProduct(p => ({ ...p, barcode }));
        setShowNewProduct(true);
      }
    } finally {
      setProductLoading(false);
      setProductQuery('');
      if (barcodeInputRef.current) barcodeInputRef.current.focus();
    }
  };

  // ── Save new product inline ───────────────────────────────────────────────────
  const handleAddNewProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingProduct(true); setAddProductError(null);
    try {
      const gstMap: Record<string, any> = {
        '0': 'GST_0',
        '5': 'GST_5',
        '12': 'GST_12',
        '18': 'GST_18',
        '28': 'GST_28',
      };
      const { product } = await createProduct({
        name: newProduct.name.trim(),
        barcode: newProduct.barcode.trim() || undefined,
        purchaseUnit: newProduct.unit || 'pcs',
        sellingUnit: newProduct.unit || 'pcs',
        sellingPrice: parseFloat(newProduct.sellingPrice) || 0,
        gstRate: gstMap[newProduct.gstRate] || 'GST_0',
      });
      addToCart(product);
      setShowNewProduct(false);
      setNewProduct({ name: '', barcode: '', unit: 'pcs', sellingPrice: '', gstRate: '0' });
    } catch (err: any) { setAddProductError(err?.response?.data?.message || 'Failed to add product'); }
    finally { setAddingProduct(false); }
  };

  // ── Cart helpers ──────────────────────────────────────────────────────────────
  const updateCartItem = (id: string, field: 'qty' | 'rate', value: number) => {
    setCart(prev => prev.map(c => c.product.id === id ? { ...c, [field]: value } : c));
  };
  const removeFromCart = (id: string) => setCart(prev => prev.filter(c => c.product.id !== id));
  const total = cart.reduce((sum, c) => sum + c.qty * c.rate, 0);

  // ── Submit purchase ───────────────────────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplier) { setSubmitError('Please select a supplier.'); return; }
    if (cart.length === 0) { setSubmitError('Add at least one product.'); return; }
    setSubmitting(true); setSubmitError(null);
    try {
      const res = await createPurchase({
        supplierId: selectedSupplier.id,
        invoiceRef: invoiceRef.trim() || undefined,
        date,
        notes: notes.trim() || undefined,
        items: cart.map(c => ({ productId: c.product.id, qty: c.qty, rate: c.rate })),
      });
      router.push(`/dashboard/purchases/${res.purchase.id}`);
    } catch (err: any) { setSubmitError(err?.response?.data?.message || 'Failed to save purchase.'); }
    finally { setSubmitting(false); }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-8">
        <button onClick={() => router.push('/dashboard/purchases')} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-brand-700 mb-6 transition-colors">
          <ChevronLeft className="w-4 h-4" /> Back to Purchases
        </button>

        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-3 mb-8">
          <span className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center"><ShoppingCart className="w-5 h-5" /></span>
          New Purchase Entry
        </h1>

        {submitError && (
          <div className="mb-6 flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
            <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />{submitError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Supplier + Products + Cart */}
          <div className="lg:col-span-2 space-y-6">
            {/* Supplier selection */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
              <h2 className="text-sm font-bold text-slate-700 mb-3 flex items-center gap-2"><Truck className="w-4 h-4 text-orange-500" /> Supplier</h2>
              {selectedSupplier ? (
                <div className="flex items-center gap-3 bg-orange-50 border border-orange-200 rounded-xl px-4 py-3">
                  <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center font-bold text-sm">{selectedSupplier.name.charAt(0)}</div>
                  <div className="flex-1">
                    <p className="text-sm font-semibold text-slate-900">{selectedSupplier.name}</p>
                    <p className="text-xs text-slate-500">{selectedSupplier.phone}</p>
                  </div>
                  <button type="button" onClick={() => setSelectedSupplier(null)} className="text-slate-400 hover:text-red-500 transition"><X className="w-4 h-4" /></button>
                </div>
              ) : (
                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                  <input type="text" value={supplierQuery} onChange={e => setSupplierQuery(e.target.value)}
                    onFocus={() => supplierResults.length > 0 && setSupplierOpen(true)}
                    placeholder="Search supplier by name or phone…"
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white" />
                  {supplierOpen && supplierResults.length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-30 overflow-hidden max-h-48 overflow-y-auto">
                      {supplierResults.map(s => (
                        <button key={s.id} type="button" onClick={() => { setSelectedSupplier(s); setSupplierQuery(''); setSupplierOpen(false); }}
                          className="w-full flex items-center gap-3 px-4 py-3 hover:bg-orange-50 text-left transition-colors">
                          <div className="w-7 h-7 rounded-lg bg-orange-100 text-orange-700 flex items-center justify-center font-bold text-xs">{s.name.charAt(0)}</div>
                          <div><p className="text-sm font-semibold text-slate-900">{s.name}</p><p className="text-xs text-slate-500">{s.phone}</p></div>
                        </button>
                      ))}
                    </div>
                  )}
                  {!selectedSupplier && (
                    <button type="button" onClick={() => router.push('/dashboard/suppliers/new')}
                      className="mt-2 flex items-center gap-1.5 text-xs text-orange-600 hover:text-orange-800 font-semibold transition">
                      <Plus className="w-3.5 h-3.5" /> Add new supplier
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Product add — barcode / name search */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-slate-700 flex items-center gap-2"><Package className="w-4 h-4 text-indigo-500" /> Add Products</h2>
                <button type="button" onClick={() => { setBarcodeMode(m => !m); setProductQuery(''); setProductOpen(false); }}
                  className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg transition ${barcodeMode ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>
                  {barcodeMode ? <><Scan className="w-3.5 h-3.5" /> Barcode Mode ON</> : <><Barcode className="w-3.5 h-3.5" /> Barcode Mode</>}
                </button>
              </div>

              {barcodeMode ? (
                <form onSubmit={handleBarcodeSubmit}>
                  <div className="relative">
                    <Barcode className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-indigo-400 pointer-events-none" />
                    {productLoading && <Loader2 className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-indigo-500" />}
                    <input ref={barcodeInputRef} autoFocus type="text" value={productQuery} onChange={e => setProductQuery(e.target.value)} placeholder="Scan or type barcode and press Enter…"
                      className="w-full pl-10 pr-10 py-2.5 border-2 border-indigo-300 rounded-xl text-sm font-mono placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-indigo-50" />
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400">Press <kbd className="font-mono bg-slate-100 px-1 rounded">Enter</kbd> after scanning. Unknown barcodes will open the Add Product form.</p>
                </form>
              ) : (
                <div className="relative">
                  {productLoading ? <Loader2 className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-indigo-500" /> : <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />}
                  <input type="text" value={productQuery} onChange={e => setProductQuery(e.target.value)}
                    onFocus={() => productResults.length > 0 && setProductOpen(true)}
                    placeholder="Search product by name…"
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white" />
                  {productOpen && productResults.length > 0 && (
                    <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-slate-200 rounded-xl shadow-xl z-30 overflow-hidden max-h-56 overflow-y-auto">
                      {productResults.map(p => (
                        <button key={p.id} type="button" onClick={() => addToCart(p)}
                          className="w-full flex items-center gap-3 px-4 py-3 hover:bg-indigo-50 text-left transition-colors">
                          <div className="w-7 h-7 rounded-lg bg-indigo-100 text-indigo-700 flex items-center justify-center"><Package className="w-4 h-4" /></div>
                          <div className="flex-1">
                            <p className="text-sm font-semibold text-slate-900">{p.name}</p>
                            <p className="text-xs text-slate-500">
                              {p.barcodes && p.barcodes.length > 0 ? `📦 ${p.barcodes[0].barcode}` : 'No barcode'} · Stock: {p.currentStock} {p.purchaseUnit || p.sellingUnit}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-xs font-semibold text-indigo-700">{formatINR(p.purchasePrice)} <span className="text-slate-400 font-normal">purchase</span></p>
                            <p className="text-xs text-slate-400">Sell: {formatINR(p.sellingPrice)}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                  {!barcodeMode && (
                    <button type="button" onClick={() => { setShowNewProduct(true); setNewProduct(p => ({ ...p, name: productQuery })); }}
                      className="mt-2 flex items-center gap-1.5 text-xs text-indigo-600 hover:text-indigo-800 font-semibold transition">
                      <Plus className="w-3.5 h-3.5" /> Add new product inline
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Inline Add New Product form */}
            {showNewProduct && (
              <div className="bg-indigo-50 border-2 border-indigo-200 rounded-2xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-indigo-800 flex items-center gap-2"><Plus className="w-4 h-4" /> Quick Add New Product</h3>
                  <button type="button" onClick={() => { setShowNewProduct(false); setAddProductError(null); }} className="text-slate-400 hover:text-red-500 transition"><X className="w-4 h-4" /></button>
                </div>
                {addProductError && <div className="mb-3 flex items-center gap-2 bg-red-50 border border-red-200 text-red-700 text-xs px-3 py-2 rounded-xl"><AlertTriangle className="w-3.5 h-3.5" />{addProductError}</div>}
                <form onSubmit={handleAddNewProduct} className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Product Name <span className="text-red-500">*</span></label>
                    <input type="text" required value={newProduct.name} onChange={e => setNewProduct(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Surf Excel 1kg"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Barcode (optional)</label>
                    <input type="text" value={newProduct.barcode} onChange={e => setNewProduct(p => ({ ...p, barcode: e.target.value }))} placeholder="Leave blank if none"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Unit</label>
                    <select value={newProduct.unit} onChange={e => setNewProduct(p => ({ ...p, unit: e.target.value }))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white">
                      {['pcs', 'kg', 'g', 'ltr', 'ml', 'box', 'bag', 'dozen', 'pack'].map(u => <option key={u}>{u}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">Selling Price (₹)</label>
                    <input type="number" min="0" step="0.01" value={newProduct.sellingPrice} onChange={e => setNewProduct(p => ({ ...p, sellingPrice: e.target.value }))} placeholder="0.00"
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1">GST Rate (%)</label>
                    <select value={newProduct.gstRate} onChange={e => setNewProduct(p => ({ ...p, gstRate: e.target.value }))}
                      className="w-full px-3 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white">
                      {['0', '5', '12', '18', '28'].map(r => <option key={r} value={r}>{r}%</option>)}
                    </select>
                  </div>
                  <div className="col-span-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-700">
                    💡 Purchase price will be set from the item rate you enter in the cart below.
                  </div>
                  <div className="col-span-2 flex gap-2">
                    <button type="button" onClick={() => { setShowNewProduct(false); setAddProductError(null); }} className="flex-1 py-2 rounded-xl border border-slate-200 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition">Cancel</button>
                    <button type="submit" disabled={addingProduct} className="flex-1 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 text-white font-semibold text-sm flex items-center justify-center gap-2 transition">
                      {addingProduct ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />} Add & Continue
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Cart */}
            {cart.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
                  <h2 className="text-sm font-bold text-slate-700">Purchase Items ({cart.length})</h2>
                  <span className="text-xs text-slate-400">Selling price shown for reference — not overwritten</span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200">
                        {['Product', 'Sell Price', 'Qty', 'Purchase Rate (₹)', 'Amount', ''].map(h => (
                          <th key={h} className="px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wide text-left">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {cart.map(c => (
                        <tr key={c.product.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900 text-sm">{c.product.name}</p>
                            <p className="text-xs text-slate-400">
                              {c.product.barcodes && c.product.barcodes.length > 0 ? c.product.barcodes[0].barcode : 'No barcode'} · {c.product.purchaseUnit || c.product.sellingUnit || 'pcs'}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-slate-400 text-xs">{formatINR(c.product.sellingPrice)}</td>
                          <td className="px-4 py-3">
                            <input type="number" min="0.01" step="0.001" value={c.qty}
                              onChange={e => updateCartItem(c.product.id, 'qty', parseFloat(e.target.value) || 0)}
                              className="w-20 px-2 py-1.5 border border-slate-200 rounded-lg text-sm text-center focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                          </td>
                          <td className="px-4 py-3">
                            <div className="relative">
                              <span className="absolute left-2 top-1/2 -translate-y-1/2 text-slate-400 text-xs">₹</span>
                              <input type="number" min="0" step="0.01" value={c.rate}
                                onChange={e => updateCartItem(c.product.id, 'rate', parseFloat(e.target.value) || 0)}
                                className="w-28 pl-5 pr-2 py-1.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400" />
                            </div>
                          </td>
                          <td className="px-4 py-3 font-semibold text-slate-900">{formatINR(c.qty * c.rate)}</td>
                          <td className="px-4 py-3">
                            <button type="button" onClick={() => removeFromCart(c.product.id)} className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-600 transition">
                              <Trash2 className="w-4 h-4" />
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

          {/* Right: Purchase details + submit */}
          <div className="space-y-6">
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5 space-y-4">
              <h2 className="text-sm font-bold text-slate-700">Purchase Details</h2>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Date</label>
                <input type="date" value={date} onChange={e => setDate(e.target.value)}
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Supplier Invoice Ref</label>
                <input type="text" value={invoiceRef} onChange={e => setInvoiceRef(e.target.value)} placeholder="INV-2024-001"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white" />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Notes</label>
                <textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} placeholder="Optional notes…"
                  className="w-full px-3 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white resize-none" />
              </div>
            </div>

            {/* Order summary */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm p-5">
              <h2 className="text-sm font-bold text-slate-700 mb-4">Summary</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-slate-600"><span>Items</span><span>{cart.length}</span></div>
                <div className="flex justify-between text-slate-600"><span>Total Qty</span><span>{cart.reduce((s, c) => s + c.qty, 0).toFixed(2)}</span></div>
                <div className="flex justify-between font-extrabold text-slate-900 text-lg pt-2 border-t border-slate-100 mt-2">
                  <span>Total</span><span>{formatINR(total)}</span>
                </div>
                <p className="text-xs text-slate-400 mt-1">Amount will be added to supplier's outstanding payable.</p>
              </div>

              <button type="button" onClick={handleSubmit} disabled={submitting || !selectedSupplier || cart.length === 0}
                className="mt-5 w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white font-bold text-sm flex items-center justify-center gap-2 transition shadow-sm">
                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                {submitting ? 'Saving Purchase…' : 'Save Purchase Entry'}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
