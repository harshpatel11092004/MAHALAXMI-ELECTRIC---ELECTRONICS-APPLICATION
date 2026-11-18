'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import {
  getProducts,
  deactivateProduct,
  reactivateProduct,
  type Product,
  type Pagination,
} from '@/lib/api/products';
import { getCategories, type Category } from '@/lib/api/categories';
import { useAuthStore } from '@/lib/auth';
import {
  Package,
  Plus,
  Search,
  SlidersHorizontal,
  FileSpreadsheet,
  AlertTriangle,
  Loader2,
  Pencil,
  Barcode as BarcodeIcon,
  History,
  Sliders,
  Power,
  ChevronLeft,
  ChevronRight,
  Filter,
  CheckCircle2,
  Layers,
  ArrowRight,
  X,
} from 'lucide-react';
import { ProductFormModal } from './components/ProductFormModal';
import { StockMovementDrawer } from './components/StockMovementDrawer';
import { StockAdjustmentModal } from './components/StockAdjustmentModal';
import { BarcodeManager } from './components/BarcodeManager';
import { BulkImportModal } from './components/BulkImportModal';

function formatINR(n: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(n);
}

export default function InventoryPage() {
  const router = useRouter();
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';

  // Filters & State
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [activeOnly, setActiveOnly] = useState(true);
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [loading, setLoading] = useState(true);
  const [bannerNotice, setBannerNotice] = useState<{ type: 'success' | 'amber' | 'error'; text: string } | null>(null);

  // Modals & Drawers State
  const [showProductModal, setShowProductModal] = useState(false);
  const [productToEdit, setProductToEdit] = useState<Product | null>(null);

  const [movementDrawerProduct, setMovementDrawerProduct] = useState<Product | null>(null);
  const [showMovementDrawer, setShowMovementDrawer] = useState(false);

  const [adjustmentProduct, setAdjustmentProduct] = useState<Product | null>(null);
  const [showAdjustmentModal, setShowAdjustmentModal] = useState(false);

  const [barcodeManagerProduct, setBarcodeManagerProduct] = useState<Product | null>(null);
  const [showBarcodeManager, setShowBarcodeManager] = useState(false);

  const [showBulkImport, setShowBulkImport] = useState(false);

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, catRes] = await Promise.all([
        getProducts({
          search: search.trim() || undefined,
          categoryId: selectedCategory || undefined,
          page,
          limit: 15,
          activeOnly,
          lowStockOnly,
        }),
        getCategories(),
      ]);

      setProducts(prodRes.products);
      setPagination(prodRes.pagination);
      setCategories(catRes.categories);
    } catch (err) {
      console.error('Failed to load inventory', err);
    } finally {
      setLoading(false);
    }
  }, [search, selectedCategory, page, activeOnly, lowStockOnly]);

  useEffect(() => {
    fetchInventory();
  }, [fetchInventory]);

  // Debounced search trigger
  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleDeactivate = async (product: Product) => {
    if (!confirm(`Are you sure you want to deactivate "${product.name}"?`)) return;
    try {
      const res = await deactivateProduct(product.id);
      if (res.warning) {
        setBannerNotice({ type: 'amber', text: res.warning });
      } else {
        setBannerNotice({ type: 'success', text: `Product "${product.name}" deactivated.` });
      }
      fetchInventory();
    } catch (err: any) {
      setBannerNotice({
        type: 'error',
        text: err.response?.data?.message || 'Failed to deactivate product',
      });
    }
  };

  const handleReactivate = async (product: Product) => {
    try {
      await reactivateProduct(product.id);
      setBannerNotice({ type: 'success', text: `Product "${product.name}" reactivated.` });
      fetchInventory();
    } catch (err: any) {
      setBannerNotice({
        type: 'error',
        text: err.response?.data?.message || 'Failed to reactivate product',
      });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">
        {/* Header Title */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 mb-1">
              <button
                onClick={() => router.push('/dashboard')}
                className="hover:text-indigo-600 transition"
              >
                Dashboard
              </button>
              <span>/</span>
              <span className="text-slate-900 font-bold">Inventory Management</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shadow-sm">
                <Package className="w-5 h-5" />
              </span>
              Inventory & Stock Management
            </h1>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {isAdmin && (
              <button
                onClick={() => setShowBulkImport(true)}
                className="px-4 py-2.5 bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 font-semibold rounded-xl text-xs flex items-center gap-2 transition shadow-sm"
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
                <span>Bulk Import CSV</span>
              </button>
            )}

            <button
              onClick={() => {
                setProductToEdit(null);
                setShowProductModal(true);
              }}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl text-xs flex items-center gap-2 transition shadow-md shadow-indigo-600/20"
            >
              <Plus className="w-4 h-4" />
              <span>Add New Product</span>
            </button>
          </div>
        </div>

        {/* Banner Notice */}
        {bannerNotice && (
          <div
            className={`mb-6 p-4 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 border ${
              bannerNotice.type === 'amber'
                ? 'bg-amber-50 border-amber-200 text-amber-800'
                : bannerNotice.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{bannerNotice.text}</span>
            </div>
            <button
              onClick={() => setBannerNotice(null)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Filter Controls Bar */}
        <div className="glass-card rounded-2xl p-5 mb-6 border border-slate-200 shadow-sm flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4">
          <div className="flex-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            {/* Search */}
            <div className="relative flex-1 min-w-[240px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={handleSearchChange}
                placeholder="Search products by name, brand, HSN, or barcode..."
                className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {/* Category Dropdown */}
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setPage(1);
              }}
              className="px-3.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 min-w-[180px]"
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Toggle Switches */}
          <div className="flex items-center gap-4 text-xs font-semibold text-slate-700 flex-wrap">
            <button
              onClick={() => {
                setLowStockOnly((prev) => !prev);
                setPage(1);
              }}
              className={`px-3 py-2 rounded-xl border flex items-center gap-1.5 transition ${
                lowStockOnly
                  ? 'bg-amber-100 border-amber-300 text-amber-900 font-bold'
                  : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
              <span>Low Stock Only</span>
            </button>

            <button
              onClick={() => {
                setActiveOnly((prev) => !prev);
                setPage(1);
              }}
              className={`px-3 py-2 rounded-xl border flex items-center gap-1.5 transition ${
                activeOnly
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-700 font-bold'
                  : 'bg-slate-100 border-slate-200 text-slate-600'
              }`}
            >
              <Filter className="w-3.5 h-3.5" />
              <span>{activeOnly ? 'Active Products Only' : 'Showing All (Inc. Inactive)'}</span>
            </button>
          </div>
        </div>

        {/* Main Product Table */}
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          {loading ? (
            <div className="py-20 text-center text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mx-auto mb-2" />
              <p className="text-xs font-semibold">Loading product catalog...</p>
            </div>
          ) : products.length === 0 ? (
            <div className="py-20 text-center text-slate-400">
              <Package className="w-12 h-12 mx-auto mb-3 opacity-40" />
              <h3 className="text-base font-bold text-slate-700 mb-1">No products found</h3>
              <p className="text-xs text-slate-500 mb-4">
                Try adjusting your search criteria or add a new product.
              </p>
              <button
                onClick={() => {
                  setProductToEdit(null);
                  setShowProductModal(true);
                }}
                className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-xs font-bold shadow"
              >
                Add First Product
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-100 text-slate-600 font-bold uppercase tracking-wider border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3.5">Product Info</th>
                    <th className="px-4 py-3.5">Category & Brand</th>
                    <th className="px-4 py-3.5">Barcodes</th>
                    <th className="px-4 py-3.5">Units & GST</th>
                    <th className="px-4 py-3.5 text-right">Selling Price</th>
                    <th className="px-4 py-3.5 text-center">Current Stock</th>
                    <th className="px-4 py-3.5 text-center">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((p) => {
                    const isLow = p.currentStock <= p.reorderLevel;
                    const primaryBarcode = p.barcodes?.find((b) => b.isPrimary)?.barcode || p.barcodes?.[0]?.barcode;

                    return (
                      <tr
                        key={p.id}
                        className={`hover:bg-slate-50/80 transition-colors ${
                          !p.isActive ? 'opacity-60 bg-slate-50/50' : ''
                        }`}
                      >
                        {/* Name & HSN */}
                        <td className="px-5 py-4">
                          <p className="font-bold text-slate-900 text-sm leading-tight">{p.name}</p>
                          <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-400">
                            {p.hsnCode && <span>HSN: {p.hsnCode}</span>}
                            {p.warrantyMonths > 0 && (
                              <span>· {p.warrantyMonths}m warranty</span>
                            )}
                          </div>
                        </td>

                        {/* Category & Brand */}
                        <td className="px-4 py-4">
                          <p className="font-semibold text-slate-800">
                            {p.category?.name || <span className="text-slate-400">—</span>}
                          </p>
                          {p.brand && <p className="text-[11px] text-slate-500">{p.brand}</p>}
                        </td>

                        {/* Barcodes */}
                        <td className="px-4 py-4 font-mono">
                          {primaryBarcode ? (
                            <div>
                              <span className="font-bold text-slate-800">{primaryBarcode}</span>
                              {p.barcodes && p.barcodes.length > 1 && (
                                <span className="ml-1 px-1.5 py-0.2 bg-slate-100 rounded text-[10px] text-slate-500">
                                  +{p.barcodes.length - 1} more
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-slate-400 font-sans italic text-[11px]">
                              No barcode
                            </span>
                          )}
                        </td>

                        {/* Units & GST */}
                        <td className="px-4 py-4">
                          <p className="font-semibold text-slate-700">
                            {p.sellingUnit}
                            {p.purchaseUnit !== p.sellingUnit && (
                              <span className="text-[11px] text-slate-400 ml-1">
                                (1 {p.purchaseUnit} = {p.conversionFactor} {p.sellingUnit})
                              </span>
                            )}
                          </p>
                          <span className="inline-block mt-0.5 px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-bold text-[10px]">
                            {p.gstRate.replace('GST_', '')}% GST
                          </span>
                        </td>

                        {/* Selling Price */}
                        <td className="px-4 py-4 text-right">
                          <p className="font-extrabold text-slate-900 text-sm">
                            {formatINR(p.sellingPrice)}
                          </p>
                          {p.purchasePrice > 0 && (
                            <p className="text-[11px] text-slate-400">
                              Cost: {formatINR(p.purchasePrice)}
                            </p>
                          )}
                        </td>

                        {/* Current Stock */}
                        <td className="px-4 py-4 text-center">
                          <div
                            className={`inline-flex flex-col items-center px-3 py-1 rounded-xl border text-xs font-mono font-extrabold ${
                              p.currentStock <= 0
                                ? 'bg-red-50 border-red-200 text-red-700'
                                : isLow
                                ? 'bg-amber-50 border-amber-200 text-amber-800'
                                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            }`}
                          >
                            <span>
                              {p.currentStock} {p.sellingUnit}
                            </span>
                            <span className="text-[9px] font-normal font-sans opacity-75">
                              Alert at ≤ {p.reorderLevel}
                            </span>
                          </div>
                        </td>

                        {/* Status */}
                        <td className="px-4 py-4 text-center">
                          {p.isActive ? (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                              Active
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-200 text-slate-600">
                              Inactive
                            </span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="px-5 py-4 text-right">
                          <div className="flex items-center justify-end gap-1">
                            {/* Barcode Manager */}
                            <button
                              onClick={() => {
                                setBarcodeManagerProduct(p);
                                setShowBarcodeManager(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 transition"
                              title="Manage Barcodes"
                            >
                              <BarcodeIcon className="w-4 h-4" />
                            </button>

                            {/* Stock Movement Drawer */}
                            <button
                              onClick={() => {
                                setMovementDrawerProduct(p);
                                setShowMovementDrawer(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-purple-600 hover:bg-purple-50 transition"
                              title="View Stock Movement Audit Trail"
                            >
                              <History className="w-4 h-4" />
                            </button>

                            {/* Manual Stock Adjustment (Admin only) */}
                            {isAdmin && (
                              <button
                                onClick={() => {
                                  setAdjustmentProduct(p);
                                  setShowAdjustmentModal(true);
                                }}
                                className="p-1.5 rounded-lg text-slate-500 hover:text-amber-600 hover:bg-amber-50 transition"
                                title="Adjust Stock (Admin)"
                              >
                                <Sliders className="w-4 h-4" />
                              </button>
                            )}

                            {/* Edit */}
                            <button
                              onClick={() => {
                                setProductToEdit(p);
                                setShowProductModal(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-50 transition"
                              title="Edit Product"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>

                            {/* Deactivate / Reactivate (Admin only) */}
                            {isAdmin && (
                              <button
                                onClick={() =>
                                  p.isActive ? handleDeactivate(p) : handleReactivate(p)
                                }
                                className={`p-1.5 rounded-lg transition ${
                                  p.isActive
                                    ? 'text-slate-400 hover:text-red-600 hover:bg-red-50'
                                    : 'text-slate-400 hover:text-emerald-600 hover:bg-emerald-50'
                                }`}
                                title={p.isActive ? 'Deactivate Product' : 'Reactivate Product'}
                              >
                                <Power className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Footer */}
          {pagination && pagination.totalPages > 1 && (
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
              <span>
                Showing Page {pagination.page} of {pagination.totalPages} ({pagination.total} Total Products)
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page === 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-white disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  disabled={page === pagination.totalPages}
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  className="p-1.5 rounded-lg border border-slate-200 hover:bg-white disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* Modals & Drawers */}
      <ProductFormModal
        isOpen={showProductModal}
        productToEdit={productToEdit}
        onClose={() => {
          setShowProductModal(false);
          setProductToEdit(null);
        }}
        onSuccess={(prod, warn) => {
          if (warn) {
            setBannerNotice({ type: 'amber', text: warn });
          } else {
            setBannerNotice({ type: 'success', text: `Product "${prod.name}" saved successfully!` });
          }
          fetchInventory();
        }}
      />

      <StockMovementDrawer
        isOpen={showMovementDrawer}
        product={movementDrawerProduct}
        onClose={() => {
          setShowMovementDrawer(false);
          setMovementDrawerProduct(null);
        }}
      />

      <StockAdjustmentModal
        isOpen={showAdjustmentModal}
        product={adjustmentProduct}
        onClose={() => {
          setShowAdjustmentModal(false);
          setAdjustmentProduct(null);
        }}
        onSuccess={(prod, msg) => {
          setBannerNotice({ type: 'success', text: msg });
          fetchInventory();
        }}
      />

      <BarcodeManager
        isOpen={showBarcodeManager}
        product={barcodeManagerProduct}
        onClose={() => {
          setShowBarcodeManager(false);
          setBarcodeManagerProduct(null);
        }}
        onUpdate={fetchInventory}
      />

      <BulkImportModal
        isOpen={showBulkImport}
        onClose={() => setShowBulkImport(false)}
        onSuccess={() => {
          setBannerNotice({ type: 'success', text: 'Bulk CSV import completed successfully!' });
          fetchInventory();
        }}
      />
    </div>
  );
}
