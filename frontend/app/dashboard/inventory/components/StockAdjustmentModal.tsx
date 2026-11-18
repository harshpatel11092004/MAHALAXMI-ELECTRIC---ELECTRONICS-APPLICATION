'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  Sliders,
  AlertTriangle,
  Loader2,
  CheckCircle2,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { adjustStock, type Product } from '@/lib/api/products';

interface StockAdjustmentModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (product: Product, message: string) => void;
}

export const StockAdjustmentModal: React.FC<StockAdjustmentModalProps> = ({
  product,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [qtyStr, setQtyStr] = useState('');
  const [reason, setReason] = useState('');
  const [movementDate, setMovementDate] = useState(new Date().toISOString().split('T')[0]);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showNegativeConfirm, setShowNegativeConfirm] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setQtyStr('');
      setReason('');
      setMovementDate(new Date().toISOString().split('T')[0]);
      setError(null);
      setShowNegativeConfirm(false);
    }
  }, [isOpen]);

  if (!isOpen || !product) return null;

  const current = product.currentStock;
  const change = parseFloat(qtyStr) || 0;
  const newStock = current + change;
  const isNegative = newStock < 0;
  const isLowStock = newStock <= product.reorderLevel;

  const executeSubmit = async () => {
    setSubmitting(true);
    setError(null);

    try {
      const res = await adjustStock(product.id, {
        qty: change,
        reason: reason.trim(),
        movementDate,
      });

      onSuccess(res.product, res.message);
      onClose();
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to adjust stock');
    } finally {
      setSubmitting(false);
      setShowNegativeConfirm(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (change === 0) {
      setError('Adjustment quantity must be non-zero (+ or -)');
      return;
    }
    if (!reason.trim() || reason.trim().length < 5) {
      setError('Mandatory audit reason must be at least 5 characters long');
      return;
    }

    if (isNegative && !showNegativeConfirm) {
      setShowNegativeConfirm(true);
      return;
    }

    executeSubmit();
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden border border-slate-200">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center">
              <Sliders className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">Manual Stock Adjustment</h2>
              <p className="text-xs text-slate-400">{product.name} (Admin Only)</p>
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
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Live Preview Card */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                Current
              </span>
              <span className="font-mono text-base font-extrabold text-slate-800">
                {current} {product.sellingUnit}
              </span>
            </div>

            <ArrowRight className="w-4 h-4 text-slate-400" />

            <div className="text-right">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                New Stock
              </span>
              <span
                className={`font-mono text-base font-extrabold ${
                  isNegative
                    ? 'text-red-600'
                    : isLowStock
                    ? 'text-amber-700'
                    : 'text-emerald-700'
                }`}
              >
                {newStock} {product.sellingUnit}
              </span>
            </div>
          </div>

          {isLowStock && !isNegative && change !== 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span>New stock level will trigger a low-stock alert (reorder level: {product.reorderLevel}).</span>
            </div>
          )}

          {/* Negative Stock Warning Dialog */}
          {showNegativeConfirm && (
            <div className="p-4 rounded-xl bg-red-50 border border-red-300 text-red-900 space-y-3">
              <div className="flex items-center gap-2 font-bold text-xs text-red-700">
                <ShieldAlert className="w-4 h-4 text-red-600" />
                <span>CONFIRM NEGATIVE STOCK RESULT</span>
              </div>
              <p className="text-xs text-red-800 leading-relaxed">
                This adjustment will result in negative stock (<strong>{newStock} {product.sellingUnit}</strong>). Are you sure you want to proceed?
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowNegativeConfirm(false)}
                  className="flex-1 py-1.5 bg-white border border-red-200 text-slate-700 rounded-lg text-xs font-bold hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={executeSubmit}
                  disabled={submitting}
                  className="flex-1 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-bold flex items-center justify-center gap-1"
                >
                  {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Confirm Negative
                </button>
              </div>
            </div>
          )}

          {/* Adjustment Inputs */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Quantity Adjustment (+ or -) <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              step="any"
              required
              value={qtyStr}
              onChange={(e) => {
                setQtyStr(e.target.value);
                setShowNegativeConfirm(false);
              }}
              placeholder="e.g. +10 or -3.5"
              className="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Use positive numbers (e.g. 10) to add stock, or negative (e.g. -5) to reduce stock.
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Audit Reason (Min 5 chars) <span className="text-red-500">*</span>
            </label>
            <textarea
              required
              rows={2}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Damaged stock written off during audit"
              className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-500 resize-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Movement Date
            </label>
            <input
              type="date"
              value={movementDate}
              onChange={(e) => setMovementDate(e.target.value)}
              className="w-full px-3.5 py-2 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
          </div>

          {/* Buttons */}
          <div className="flex gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-sm rounded-xl transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || showNegativeConfirm}
              className="flex-1 py-2.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white font-bold text-sm rounded-xl flex items-center justify-center gap-2 transition shadow-md shadow-purple-600/20"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4" />
              )}
              <span>Apply Adjustment</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
