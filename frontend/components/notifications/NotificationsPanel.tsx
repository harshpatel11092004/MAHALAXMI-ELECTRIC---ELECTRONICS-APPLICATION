'use client';

import React, { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useNotificationStore } from '@/lib/notificationStore';
import { useAuthStore } from '@/lib/auth';
import {
  AlertTriangle,
  Clock,
  MessageSquareX,
  ChevronRight,
  CheckCircle2,
  X,
  Loader2,
} from 'lucide-react';

function formatINR(amount: number) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export const NotificationsPanel: React.FC = () => {
  const router = useRouter();
  const { user } = useAuthStore();
  const { summary, isOpen, closePanel, loading } = useNotificationStore();
  const panelRef = useRef<HTMLDivElement>(null);

  const isFinancialRole = user?.role === 'ADMIN' || user?.role === 'ACCOUNTANT';

  // Outside click & Escape key listeners
  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        closePanel();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closePanel();
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, closePanel]);

  if (!isOpen) return null;

  const lowStock = summary?.lowStock || [];
  const overdueCustomers = summary?.overdueCustomers || [];
  const whatsappFailed = summary?.whatsappFailed || [];
  const totalCount = summary?.totalCount || 0;

  const handleNavigate = (path: string) => {
    closePanel();
    router.push(path);
  };

  return (
    <div
      ref={panelRef}
      className="absolute right-0 top-full mt-2 w-80 sm:w-96 rounded-2xl bg-white border border-slate-200/90 shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200"
    >
      {/* Panel Header */}
      <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white">
        <div className="flex items-center gap-2">
          <h3 className="font-bold text-sm">In-App Alerts</h3>
          {totalCount > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white text-[11px] font-extrabold">
              {totalCount}
            </span>
          )}
        </div>
        <button
          onClick={closePanel}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Content Container */}
      <div className="max-h-[28rem] overflow-y-auto divide-y divide-slate-100 text-xs">
        {loading && !summary ? (
          <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-brand-600" />
            <p className="font-medium text-xs">Checking alerts...</p>
          </div>
        ) : totalCount === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center text-center px-6">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <p className="font-bold text-slate-800 text-sm">All Clear!</p>
            <p className="text-slate-500 text-xs mt-1">
              {isFinancialRole
                ? 'No low stock items, overdue payments, or WhatsApp delivery failures.'
                : 'No low stock items or WhatsApp delivery failures.'}
            </p>
          </div>
        ) : (
          <>
            {/* SECTION 1: Low Stock Alerts */}
            <div className="p-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5 font-bold text-rose-700">
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-600" />
                  <span>Low Stock Alerts ({lowStock.length})</span>
                </div>
                {lowStock.length > 0 && (
                  <button
                    onClick={() => handleNavigate('/dashboard/inventory')}
                    className="text-[11px] font-semibold text-brand-600 hover:text-brand-800 flex items-center gap-0.5"
                  >
                    View All <ChevronRight className="w-3 h-3" />
                  </button>
                )}
              </div>

              {lowStock.length === 0 ? (
                <p className="text-slate-400 italic text-[11px] py-1">Stock levels healthy ✓</p>
              ) : (
                <div className="space-y-1.5">
                  {lowStock.slice(0, 5).map((item) => (
                    <div
                      key={item.id}
                      onClick={() => handleNavigate('/dashboard/inventory')}
                      className="flex items-center justify-between p-2 rounded-xl bg-rose-50/50 hover:bg-rose-50 border border-rose-100 cursor-pointer transition"
                    >
                      <span className="font-semibold text-slate-800 truncate pr-2">
                        {item.name}
                      </span>
                      <span className="font-mono font-extrabold text-rose-700 whitespace-nowrap bg-white px-2 py-0.5 rounded-md border border-rose-200">
                        {item.currentStock} / {item.reorderLevel} {item.unit}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* SECTION 2: Payment Due Reminders (ADMIN & ACCOUNTANT only) */}
            {isFinancialRole && (
              <div className="p-3">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-1.5 font-bold text-amber-700">
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                    <span>Payment Due &gt; 30 Days ({overdueCustomers.length})</span>
                  </div>
                  {overdueCustomers.length > 0 && (
                    <button
                      onClick={() => handleNavigate('/dashboard/customers')}
                      className="text-[11px] font-semibold text-brand-600 hover:text-brand-800 flex items-center gap-0.5"
                    >
                      View All <ChevronRight className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {overdueCustomers.length === 0 ? (
                  <p className="text-slate-400 italic text-[11px] py-1">No overdue balances ✓</p>
                ) : (
                  <div className="space-y-1.5">
                    {overdueCustomers.slice(0, 5).map((cust) => (
                      <div
                        key={cust.id}
                        onClick={() => handleNavigate(`/dashboard/customers/${cust.id}`)}
                        className="flex items-center justify-between p-2 rounded-xl bg-amber-50/50 hover:bg-amber-50 border border-amber-100 cursor-pointer transition"
                      >
                        <div>
                          <p className="font-semibold text-slate-800 truncate">{cust.name}</p>
                          <p className="text-[10px] text-slate-500 font-mono">
                            {cust.overdueInvoiceCount} overdue invoice(s)
                          </p>
                        </div>
                        <span className="font-mono font-extrabold text-amber-700 whitespace-nowrap bg-white px-2 py-0.5 rounded-md border border-amber-200">
                          {formatINR(cust.outstandingBalance)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* SECTION 3: WhatsApp Failures */}
            <div className="p-3">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-1.5 font-bold text-blue-700">
                  <MessageSquareX className="w-3.5 h-3.5 text-blue-600" />
                  <span>WhatsApp Failures ({whatsappFailed.length})</span>
                </div>
                {whatsappFailed.length > 0 && (
                  <button
                    onClick={() => handleNavigate('/dashboard/billing/invoices')}
                    className="text-[11px] font-semibold text-brand-600 hover:text-brand-800 flex items-center gap-0.5"
                  >
                    View Invoices <ChevronRight className="w-3 h-3" />
                  </button>
                )}
              </div>

              {whatsappFailed.length === 0 ? (
                <p className="text-slate-400 italic text-[11px] py-1">No WhatsApp failures ✓</p>
              ) : (
                <div className="space-y-1.5">
                  {whatsappFailed.slice(0, 5).map((inv) => (
                    <div
                      key={inv.id}
                      onClick={() => handleNavigate('/dashboard/billing/invoices')}
                      className="flex items-center justify-between p-2 rounded-xl bg-blue-50/50 hover:bg-blue-50 border border-blue-100 cursor-pointer transition"
                    >
                      <div>
                        <span className="font-mono font-bold text-blue-800">
                          {inv.invoiceNo}
                        </span>
                        <span className="text-slate-600 text-[11px] ml-1.5">
                          ({inv.customerName || 'Walk-in'})
                        </span>
                      </div>
                      <span className="text-[10px] font-semibold text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                        FAILED
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
