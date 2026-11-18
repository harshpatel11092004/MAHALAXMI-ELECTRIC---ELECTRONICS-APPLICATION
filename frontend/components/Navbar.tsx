'use client';

import React from 'react';
import { useAuthStore } from '@/lib/auth';
import { RoleBadge } from './RoleBadge';
import { LogOut, Store, User as UserIcon, ShoppingCart, Wallet, RotateCcw, ShieldCheck, BarChart3, Receipt } from 'lucide-react';
import api from '@/lib/axios';
import { useRouter } from 'next/navigation';

import { NotificationBell } from './notifications/NotificationBell';
import { NotificationsPanel } from './notifications/NotificationsPanel';
import { useNotificationPoller } from '@/hooks/useNotificationPoller';

export const Navbar: React.FC = () => {
  const { user, logout } = useAuthStore();
  const router = useRouter();

  // Mount automatic 60s notification polling
  useNotificationPoller();

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      logout();
      router.push('/login');
    }
  };

  return (
    <header className="sticky top-0 z-50 glass-header px-6 py-4 transition-all">
      <div className="max-w-7xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => router.push('/dashboard')}>
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-brand-700 to-brand-500 flex items-center justify-center text-white shadow-md shadow-brand-500/20">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <h1 className="font-bold text-lg text-slate-900 tracking-tight leading-tight">Mahalaxmi Billing</h1>
            <p className="text-xs font-medium text-brand-600">Enterprise ERP &amp; Inventory</p>
          </div>
        </div>

        <div className="flex items-center gap-2 sm:gap-3">
          {user && (user.role === 'ADMIN' || user.role === 'STAFF') && (
            <button
              onClick={() => router.push('/dashboard/billing')}
              className="hidden sm:flex items-center gap-2 px-3 py-2 rounded-xl bg-brand-700 hover:bg-brand-800 text-white text-xs font-bold shadow-md shadow-brand-700/20 transition-all active:scale-95 cursor-pointer"
            >
              <ShoppingCart className="w-4 h-4" />
              POS
            </button>
          )}

          {user && (
            <button
              onClick={() => router.push('/dashboard/returns')}
              className="hidden lg:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold shadow-md transition-all active:scale-95 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-brand-300" />
              Returns
            </button>
          )}

          {user && (
            <button
              onClick={() => router.push('/dashboard/warranty')}
              className="hidden lg:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold shadow-md transition-all active:scale-95 cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-200" />
              Warranty
            </button>
          )}

          {user && (
            <button
              onClick={() => router.push('/dashboard/payments')}
              className="hidden md:flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold shadow-md shadow-emerald-700/20 transition-all active:scale-95 cursor-pointer"
            >
              <Wallet className="w-4 h-4" />
              Payments
            </button>
          )}

          {user && (user.role === 'ADMIN' || user.role === 'ACCOUNTANT') && (
            <button
              onClick={() => router.push('/dashboard/expenses')}
              className="hidden lg:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-md shadow-rose-600/20 transition-all active:scale-95 cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5" />
              Expenses
            </button>
          )}

          {user && (user.role === 'ADMIN' || user.role === 'ACCOUNTANT') && (
            <button
              onClick={() => router.push('/dashboard/reports')}
              className="hidden lg:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shadow-md shadow-amber-600/20 transition-all active:scale-95 cursor-pointer"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              Reports
            </button>
          )}

          {user && (
            <div className="flex items-center gap-3">
              {/* Notification Bell & Dropdown */}
              <div className="relative">
                <NotificationBell />
                <NotificationsPanel />
              </div>

              <div className="hidden sm:flex items-center gap-3 px-3 py-1.5 rounded-full bg-slate-100/80 border border-slate-200/80">
                <div className="w-7 h-7 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-semibold text-xs">
                  <UserIcon className="w-4 h-4" />
                </div>
                <span className="text-sm font-semibold text-slate-800">{user.name}</span>
                <RoleBadge role={user.role} size="sm" />
              </div>

              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-medium text-slate-700 hover:text-red-600 hover:bg-red-50 border border-slate-200 transition-all duration-150 active:scale-95 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
