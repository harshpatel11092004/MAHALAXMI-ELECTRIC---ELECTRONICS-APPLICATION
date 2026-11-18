'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  History,
  TrendingUp,
  TrendingDown,
  Loader2,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import {
  getStockMovements,
  type StockMovement,
  type Product,
  type Pagination,
} from '@/lib/api/products';

interface StockMovementDrawerProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const TYPE_STYLES: Record<string, { label: string; style: string }> = {
  OPENING_STOCK: { label: 'Opening Stock', style: 'bg-blue-100 text-blue-800' },
  PURCHASE_IN: { label: 'Purchase Restock', style: 'bg-emerald-100 text-emerald-800' },
  SALE_OUT: { label: 'Sale (POS)', style: 'bg-indigo-100 text-indigo-800' },
  SALE_RETURN: { label: 'Customer Return', style: 'bg-teal-100 text-teal-800' },
  PURCHASE_RETURN: { label: 'Supplier Return', style: 'bg-amber-100 text-amber-800' },
  ADJUSTMENT: { label: 'Manual Adjustment', style: 'bg-purple-100 text-purple-800' },
};

export const StockMovementDrawer: React.FC<StockMovementDrawerProps> = ({
  product,
  isOpen,
  onClose,
}) => {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!isOpen || !product) return;
    fetchMovements(page);
  }, [isOpen, product, page]);

  const fetchMovements = async (p: number) => {
    if (!product) return;
    setLoading(true);
    try {
      const data = await getStockMovements(product.id, { page: p, limit: 15 });
      setMovements(data.movements);
      setPagination(data.pagination);
    } catch (err) {
      console.error('Failed to load stock movements', err);
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !product) return null;

  return (
    <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex justify-end">
      <div className="bg-white w-full max-w-2xl h-full shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-200">
        {/* Drawer Header */}
        <div className="px-6 py-5 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 text-indigo-400 flex items-center justify-center">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">{product.name}</h2>
              <p className="text-xs text-slate-400">
                Stock Audit Trail & Ledger · Current Stock: {product.currentStock}{' '}
                {product.sellingUnit}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Product Stock Metric Banner */}
        <div className="bg-slate-50 px-6 py-3 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
          <div className="flex items-center gap-4">
            <div>
              <span className="text-slate-400 uppercase font-bold text-[10px] tracking-wider block">
                Current Stock
              </span>
              <span className="font-extrabold text-sm text-slate-900">
                {product.currentStock} {product.sellingUnit}
              </span>
            </div>
            <div className="border-l border-slate-200 pl-4">
              <span className="text-slate-400 uppercase font-bold text-[10px] tracking-wider block">
                Reorder Threshold
              </span>
              <span className="font-bold text-sm text-amber-700">
                {product.reorderLevel} {product.sellingUnit}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-1.5 bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1.5 rounded-lg text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>Server Audit Synchronized</span>
          </div>
        </div>

        {/* Movement Table Content */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-20 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mb-2" />
              <p className="text-xs font-semibold">Calculating stock running balance...</p>
            </div>
          ) : movements.length === 0 ? (
            <div className="text-center py-20 text-slate-400">
              <AlertCircle className="w-10 h-10 mx-auto mb-2 opacity-50" />
              <p className="text-sm font-semibold text-slate-600">No stock movements recorded yet</p>
            </div>
          ) : (
            <div className="space-y-3">
              {movements.map((m) => {
                const isPositive = m.qty > 0;
                const typeInfo = TYPE_STYLES[m.type] || {
                  label: m.type,
                  style: 'bg-slate-100 text-slate-800',
                };
                const balance = m.runningBalance ?? 0;
                const isBelowReorder = balance <= product.reorderLevel;

                return (
                  <div
                    key={m.id}
                    className={`p-4 rounded-xl border transition-all ${
                      isBelowReorder
                        ? 'border-amber-200 bg-amber-50/30'
                        : 'border-slate-200 bg-white hover:border-indigo-200'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${typeInfo.style}`}
                        >
                          {typeInfo.label}
                        </span>
                        <span className="text-xs text-slate-400">{formatDate(m.movementDate)}</span>
                      </div>
                      <div className="flex items-center gap-1 font-mono font-extrabold text-sm">
                        {isPositive ? (
                          <span className="text-emerald-600 flex items-center gap-0.5">
                            <TrendingUp className="w-4 h-4" />+{m.qty}
                          </span>
                        ) : (
                          <span className="text-red-600 flex items-center gap-0.5">
                            <TrendingDown className="w-4 h-4" />
                            {m.qty}
                          </span>
                        )}
                        <span className="text-xs text-slate-400 font-normal">
                          {product.sellingUnit}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs pt-2 border-t border-slate-100">
                      <div className="text-slate-600">
                        {m.note && <p className="italic text-slate-700">{m.note}</p>}
                        {m.referenceId && (
                          <p className="text-[11px] font-mono text-slate-400">
                            Ref: {m.referenceId}
                          </p>
                        )}
                      </div>

                      <div className="text-right">
                        <span className="text-[10px] text-slate-400 uppercase font-bold block">
                          Running Balance
                        </span>
                        <span
                          className={`font-mono font-bold text-xs ${
                            balance <= 0
                              ? 'text-red-600 font-extrabold'
                              : balance <= product.reorderLevel
                              ? 'text-amber-700'
                              : 'text-slate-900'
                          }`}
                        >
                          {balance} {product.sellingUnit}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Drawer Footer / Pagination */}
        {pagination && pagination.totalPages > 1 && (
          <div className="px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} entries)
            </span>
            <div className="flex gap-2">
              <button
                disabled={page === 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="p-1 rounded border border-slate-200 hover:bg-white disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                disabled={page === pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="p-1 rounded border border-slate-200 hover:bg-white disabled:opacity-40"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
