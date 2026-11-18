'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Package,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  Plus,
  Tag,
  DollarSign,
  Layers,
  Barcode as BarcodeIcon,
} from 'lucide-react';
import {
  createProduct,
  updateProduct,
  type Product,
  type GstRate,
} from '@/lib/api/products';
import { getCategories, createCategory, type Category } from '@/lib/api/categories';
import { useAuthStore } from '@/lib/auth';

interface ProductFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (product: Product, warning?: string) => void;
  productToEdit?: Product | null;
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  productToEdit,
}) => {
  const { user } = useAuthStore();
  const isStaffOnEdit = user?.role === 'STAFF' && !!productToEdit;

  const [categories, setCategories] = useState<Category[]>([]);
  const [loadingCats, setLoadingCats] = useState(false);
  const [showNewCatInput, setShowNewCatInput] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [addingCat, setAddingCat] = useState(false);

  // Form fields
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [brand, setBrand] = useState('');
  const [hsnCode, setHsnCode] = useState('');
  const [purchaseUnit, setPurchaseUnit] = useState('pcs');
  const [sellingUnit, setSellingUnit] = useState('pcs');
  const [conversionFactor, setConversionFactor] = useState('1');
  const [purchasePrice, setPurchasePrice] = useState('0');
  const [sellingPrice, setSellingPrice] = useState('');
  const [gstRate, setGstRate] = useState<GstRate>('GST_0');
  const [reorderLevel, setReorderLevel] = useState('0');
  const [warrantyMonths, setWarrantyMonths] = useState('0');
  const [barcode, setBarcode] = useState('');
  const [openingStock, setOpeningStock] = useState('0');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [priceWarning, setPriceWarning] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    fetchCategories();

    if (productToEdit) {
      setName(productToEdit.name);
      setCategoryId(productToEdit.categoryId || '');
      setBrand(productToEdit.brand || '');
      setHsnCode(productToEdit.hsnCode || '');
      setPurchaseUnit(productToEdit.purchaseUnit);
      setSellingUnit(productToEdit.sellingUnit);
      setConversionFactor(String(productToEdit.conversionFactor));
      setPurchasePrice(String(productToEdit.purchasePrice));
      setSellingPrice(String(productToEdit.sellingPrice));
      setGstRate(productToEdit.gstRate);
      setReorderLevel(String(productToEdit.reorderLevel));
      setWarrantyMonths(String(productToEdit.warrantyMonths));
      setBarcode('');
      setOpeningStock('0');
    } else {
      setName('');
      setCategoryId('');
      setBrand('');
      setHsnCode('');
      setPurchaseUnit('pcs');
      setSellingUnit('pcs');
      setConversionFactor('1');
      setPurchasePrice('0');
      setSellingPrice('');
      setGstRate('GST_0');
      setReorderLevel('0');
      setWarrantyMonths('0');
      setBarcode('');
      setOpeningStock('0');
    }

    setError(null);
    setPriceWarning(null);
  }, [isOpen, productToEdit]);

  const fetchCategories = async () => {
    setLoadingCats(true);
    try {
      const data = await getCategories();
      setCategories(data.categories);
    } catch (err) {
      console.error('Failed to load categories', err);
    } finally {
      setLoadingCats(false);
    }
  };

  const handleAddCategory = async () => {
    if (!newCatName.trim()) return;
    setAddingCat(true);
    try {
      const data = await createCategory(newCatName.trim());
      setCategories((prev) => [...prev, data.category]);
      setCategoryId(data.category.id);
      setNewCatName('');
      setShowNewCatInput(false);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create category');
    } finally {
      setAddingCat(false);
    }
  };

  // Check inline price warning
  useEffect(() => {
    const sPrice = parseFloat(sellingPrice) || 0;
    const pPrice = parseFloat(purchasePrice) || 0;
    if (sPrice > 0 && pPrice > 0 && sPrice < pPrice) {
      setPriceWarning(`Selling price (₹${sPrice}) is lower than purchase price (₹${pPrice})`);
    } else {
      setPriceWarning(null);
    }
  }, [sellingPrice, purchasePrice]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Product name is required');
      return;
    }
    if (!sellingPrice || parseFloat(sellingPrice) < 0) {
      setError('Valid selling price is required');
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      if (productToEdit) {
        const payload: any = {
          name: name.trim(),
          categoryId: categoryId || undefined,
          brand: brand.trim() || undefined,
          hsnCode: hsnCode.trim() || undefined,
          purchaseUnit,
          sellingUnit,
          conversionFactor: parseFloat(conversionFactor) || 1,
          reorderLevel: parseFloat(reorderLevel) || 0,
          warrantyMonths: parseInt(warrantyMonths, 10) || 0,
        };

        if (user?.role !== 'STAFF') {
          payload.purchasePrice = parseFloat(purchasePrice) || 0;
          payload.sellingPrice = parseFloat(sellingPrice) || 0;
          payload.gstRate = gstRate;
        }

        const res = await updateProduct(productToEdit.id, payload);
        onSuccess(res.product, res.warning);
      } else {
        const res = await createProduct({
          name: name.trim(),
          categoryId: categoryId || undefined,
          brand: brand.trim() || undefined,
          hsnCode: hsnCode.trim() || undefined,
          purchaseUnit,
          sellingUnit,
          conversionFactor: parseFloat(conversionFactor) || 1,
          purchasePrice: parseFloat(purchasePrice) || 0,
          sellingPrice: parseFloat(sellingPrice) || 0,
          gstRate,
          reorderLevel: parseFloat(reorderLevel) || 0,
          warrantyMonths: parseInt(warrantyMonths, 10) || 0,
          barcode: barcode.trim() || undefined,
          openingStock: parseFloat(openingStock) || 0,
        });

        onSuccess(res.product, res.warning);
      }
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to save product');
    } finally {
      setSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden my-8 border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                {productToEdit ? 'Edit Product' : 'Add New Product'}
              </h2>
              <p className="text-xs text-slate-400">
                {productToEdit ? `ID: ${productToEdit.id}` : 'Fill product details and initial stock'}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {priceWarning && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>{priceWarning}</span>
            </div>
          )}

          {/* Section 1: Basic Information */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-2">
              <Tag className="w-3.5 h-3.5 text-indigo-600" /> Basic Details
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Product Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Surf Excel Washing Powder 1kg"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                {showNewCatInput ? (
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="Category name"
                      className="flex-1 px-3 py-1.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddCategory}
                      disabled={addingCat}
                      className="px-3 py-1.5 bg-indigo-600 text-white rounded-xl text-xs font-bold hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {addingCat ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Save'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowNewCatInput(false)}
                      className="px-2 py-1.5 text-slate-400 hover:text-slate-600 text-xs"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <div className="flex gap-2">
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="flex-1 px-3 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="">-- Select Category --</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                    {user?.role === 'ADMIN' && (
                      <button
                        type="button"
                        onClick={() => setShowNewCatInput(true)}
                        className="px-2.5 py-2 bg-slate-100 hover:bg-slate-200 rounded-xl text-slate-700 text-xs font-semibold flex items-center gap-1 transition"
                        title="Add Category"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Brand</label>
                <input
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g. Havells, Unilever"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">HSN Code</label>
                <input
                  type="text"
                  value={hsnCode}
                  onChange={(e) => setHsnCode(e.target.value)}
                  placeholder="e.g. 3402, 8544"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {!productToEdit && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Primary Barcode (Optional)
                  </label>
                  <div className="relative">
                    <BarcodeIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={barcode}
                      onChange={(e) => setBarcode(e.target.value)}
                      placeholder="Scan or type barcode"
                      className="w-full pl-9 pr-3.5 py-2 border border-slate-200 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Section 2: Units & Conversion */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-2">
              <Layers className="w-3.5 h-3.5 text-indigo-600" /> Units & Packaging
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Purchase Unit
                </label>
                <input
                  type="text"
                  value={purchaseUnit}
                  onChange={(e) => setPurchaseUnit(e.target.value)}
                  placeholder="e.g. pcs, coil, box"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Selling Unit
                </label>
                <input
                  type="text"
                  value={sellingUnit}
                  onChange={(e) => setSellingUnit(e.target.value)}
                  placeholder="e.g. pcs, meter, g"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Conversion Factor
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.0001"
                  value={conversionFactor}
                  onChange={(e) => setConversionFactor(e.target.value)}
                  placeholder="1 (e.g. 1 coil = 90 meters)"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Pricing & GST */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-2">
              <DollarSign className="w-3.5 h-3.5 text-indigo-600" /> Pricing & GST Tax Slabs
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Purchase Price (₹)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  disabled={isStaffOnEdit}
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Selling Price (₹) <span className="text-red-500">*</span>
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  required
                  disabled={isStaffOnEdit}
                  value={sellingPrice}
                  onChange={(e) => setSellingPrice(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100 font-bold text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  GST Rate Slabs
                </label>
                <select
                  disabled={isStaffOnEdit}
                  value={gstRate}
                  onChange={(e) => setGstRate(e.target.value as GstRate)}
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:bg-slate-100 font-semibold"
                >
                  <option value="GST_0">0% (Exempt)</option>
                  <option value="GST_5">5% GST</option>
                  <option value="GST_12">12% GST</option>
                  <option value="GST_18">18% GST</option>
                  <option value="GST_28">28% GST</option>
                </select>
              </div>
            </div>

            {isStaffOnEdit && (
              <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 p-2 rounded-lg">
                🔒 Price and GST fields are read-only for Staff role. Admin approval required for modifications.
              </p>
            )}
          </div>

          {/* Section 4: Stock & Alerts */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5 border-b border-slate-100 pb-2">
              <Package className="w-3.5 h-3.5 text-indigo-600" /> Stock Controls & Reorder Alert
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reorder Alert Threshold
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={reorderLevel}
                  onChange={(e) => setReorderLevel(e.target.value)}
                  placeholder="0 (Alert triggers when stock <= this)"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Warranty (Months)
                </label>
                <input
                  type="number"
                  min="0"
                  value={warrantyMonths}
                  onChange={(e) => setWarrantyMonths(e.target.value)}
                  placeholder="0"
                  className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {!productToEdit && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Initial Opening Stock ({sellingUnit})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={openingStock}
                    onChange={(e) => setOpeningStock(e.target.value)}
                    placeholder="0"
                    className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-emerald-50/50 font-bold"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Footer Buttons */}
          <div className="flex gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-sm rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition shadow-md shadow-indigo-600/20"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>{productToEdit ? 'Save Changes' : 'Create Product'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
