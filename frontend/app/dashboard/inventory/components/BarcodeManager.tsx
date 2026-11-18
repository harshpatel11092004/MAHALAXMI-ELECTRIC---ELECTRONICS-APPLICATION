'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Barcode as BarcodeIcon,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Star,
} from 'lucide-react';
import {
  getBarcodes,
  addBarcode,
  removeBarcode,
  type ProductBarcode,
  type Product,
} from '@/lib/api/products';
import { useAuthStore } from '@/lib/auth';

interface BarcodeManagerProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdate?: () => void;
}

export const BarcodeManager: React.FC<BarcodeManagerProps> = ({
  product,
  isOpen,
  onClose,
  onUpdate,
}) => {
  const { user } = useAuthStore();
  const isAdmin = user?.role === 'ADMIN';

  const [barcodes, setBarcodes] = useState<ProductBarcode[]>([]);
  const [loading, setLoading] = useState(false);
  const [newBarcode, setNewBarcode] = useState('');
  const [isPrimary, setIsPrimary] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && product) {
      fetchBarcodes();
      setNewBarcode('');
      setIsPrimary(false);
      setError(null);
    }
  }, [isOpen, product]);

  const fetchBarcodes = async () => {
    if (!product) return;
    setLoading(true);
    try {
      const res = await getBarcodes(product.id);
      setBarcodes(res.barcodes);
    } catch (err) {
      console.error('Failed to load barcodes', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddBarcode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!product || !newBarcode.trim()) return;

    setSubmitting(true);
    setError(null);

    try {
      await addBarcode(product.id, {
        barcode: newBarcode.trim(),
        isPrimary,
      });

      setNewBarcode('');
      setIsPrimary(false);
      fetchBarcodes();
      if (onUpdate) onUpdate();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to add barcode');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveBarcode = async (barcodeId: string) => {
    if (!product) return;
    try {
      await removeBarcode(product.id, barcodeId);
      fetchBarcodes();
      if (onUpdate) onUpdate();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to remove barcode');
    }
  };

  if (!isOpen || !product) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
              <BarcodeIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Barcode Manager</h2>
              <p className="text-xs text-slate-400">{product.name}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Add Barcode Form */}
          <form onSubmit={handleAddBarcode} className="space-y-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Add New Barcode
            </h3>

            <div className="relative">
              <BarcodeIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={newBarcode}
                onChange={(e) => setNewBarcode(e.target.value)}
                placeholder="Scan or type barcode string"
                className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
              />
            </div>

            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isPrimary}
                  onChange={(e) => setIsPrimary(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <span>Set as Primary Barcode</span>
              </label>

              <button
                type="submit"
                disabled={submitting || !newBarcode.trim()}
                className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 transition shadow-sm"
              >
                {submitting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>Add Barcode</span>
              </button>
            </div>
          </form>

          {/* Barcodes List */}
          <div>
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">
              Assigned Barcodes ({barcodes.length})
            </h3>

            {loading ? (
              <div className="py-8 text-center">
                <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mx-auto" />
              </div>
            ) : barcodes.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 text-center text-xs text-slate-400">
                No barcodes assigned to this product yet.
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {barcodes.map((b) => (
                  <div
                    key={b.id}
                    className="p-3 rounded-xl border border-slate-200 bg-white flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-slate-900">
                        {b.barcode}
                      </span>
                      {b.isPrimary && (
                        <span className="bg-amber-100 text-amber-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Star className="w-3 h-3 fill-amber-500 text-amber-500" /> Primary
                        </span>
                      )}
                    </div>

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleRemoveBarcode(b.id)}
                        className="p-1 text-slate-400 hover:text-red-600 transition"
                        title="Remove Barcode"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold text-sm rounded-xl transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
