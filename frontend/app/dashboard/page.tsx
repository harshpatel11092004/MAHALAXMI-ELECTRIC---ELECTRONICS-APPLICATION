'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { RoleBadge } from '@/components/RoleBadge';
import { useAuthStore } from '@/lib/auth';
import api from '@/lib/axios';
import { getLowStockProducts, type Product } from '@/lib/api/products';
import {
  ShieldCheck,
  ShoppingCart,
  Settings,
  Users,
  Key,
  Lock,
  AlertTriangle,
  Loader2,
  FileSpreadsheet,
  Truck,
  ShoppingBag,
  Package,
  ArrowRight,
  TrendingDown,
  Wallet,
  RotateCcw,
  Receipt,
} from 'lucide-react';

import { Alert } from '@/components/ui/Alert';

export default function DashboardPage() {
  const router = useRouter();
  const { user, setUser, isLoading, setLoading } = useAuthStore();
  const [adminResetEmail, setAdminResetEmail] = useState('');
  const [adminResetLoading, setAdminResetLoading] = useState(false);
  const [adminResetMsg, setAdminResetMsg] = useState<{ type: 'success' | 'error'; text: string; link?: string } | null>(null);

  const [lowStockProducts, setLowStockProducts] = useState<Product[]>([]);
  const [lowStockCount, setLowStockCount] = useState(0);

  useEffect(() => {
    let isMounted = true;
    const fetchUser = async () => {
      try {
        const response = await api.get('/auth/me');
        if (isMounted) {
          useAuthStore.getState().setUser(response.data.user);
        }
      } catch (err) {
        console.error('Failed to fetch user state:', err);
        if (isMounted) {
          useAuthStore.getState().logout();
          router.push('/login');
        }
      } finally {
        if (isMounted) {
          useAuthStore.getState().setLoading(false);
        }
      }
    };

    fetchUser();
    return () => { isMounted = false; };
  }, [router]);

  useEffect(() => {
    getLowStockProducts()
      .then((res) => {
        setLowStockProducts(res.products);
        setLowStockCount(res.count);
      })
      .catch((err) => console.error('Failed to fetch low stock items', err));
  }, []);

  const handleAdminResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminResetEmail) return;

    setAdminResetLoading(true);
    setAdminResetMsg(null);

    try {
      const response = await api.post('/auth/admin/reset-password', { userId: user?.id });
      setAdminResetMsg({
        type: 'success',
        text: response.data.message || 'Password reset link generated.',
        link: response.data.resetLink,
      });
    } catch (err: any) {
      setAdminResetMsg({
        type: 'error',
        text: err.response?.data?.message || 'Admin reset failed.',
      });
    } finally {
      setAdminResetLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="text-center">
          <Loader2 className="w-10 h-10 animate-spin text-brand-600 mx-auto mb-3" />
          <p className="text-sm font-semibold text-slate-600">Loading Mahalaxmi Workspace...</p>
        </div>
      </div>
    );
  }

  const role = user?.role || 'STAFF';

  return (
    <div className="min-h-screen bg-slate-50 pb-12">
      <Navbar />

      <main className="max-w-7xl mx-auto px-6 pt-8">
        {/* Welcome Header */}
        <div className="glass-card rounded-2xl p-6 sm:p-8 mb-8 border border-slate-200 shadow-sm relative overflow-hidden">
          <div className="absolute top-0 right-0 w-64 h-64 bg-brand-500/5 rounded-full filter blur-2xl pointer-events-none" />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
            <div>
              <div className="flex items-center gap-3 mb-2">
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                  Welcome back, {user?.name || 'User'}!
                </h2>
                {user && <RoleBadge role={user.role} />}
              </div>
              <p className="text-slate-600 text-sm">
                Role-based access matrix active. Email: <span className="font-semibold text-slate-800">{user?.email}</span>
              </p>
            </div>

            <div className="flex items-center gap-2 bg-emerald-50 text-emerald-800 px-4 py-2 rounded-xl text-xs font-semibold border border-emerald-200 self-start sm:self-auto">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>JWT Session Authenticated</span>
            </div>
          </div>
        </div>

        {/* Role Permissions Matrix Banner */}
        <div className="mb-8 bg-blue-900 text-white rounded-2xl p-6 shadow-xl relative overflow-hidden">
          <h3 className="text-lg font-bold mb-2 flex items-center gap-2">
            <Lock className="w-5 h-5 text-brand-300" />
            Module 1 — Business Rules Enforcement Matrix
          </h3>
          <p className="text-blue-200 text-sm mb-4">
            Your permissions are determined strictly by your assigned role (<span className="font-semibold text-white">{role}</span>).
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className={`p-4 rounded-xl border ${role === 'ADMIN' ? 'bg-white/15 border-white/40 ring-2 ring-white/60' : 'bg-white/5 border-white/10 opacity-75'}`}>
              <div className="font-bold text-sm mb-1 text-blue-200 flex items-center justify-between">
                <span>ADMIN ROLE</span>
                {role === 'ADMIN' && <span className="bg-brand-500 text-white px-2 py-0.5 rounded text-[10px]">Active</span>}
              </div>
              <ul className="space-y-1 text-blue-100/90 list-disc list-inside">
                <td>Can edit product prices & GST rates</td>
                <td>Perform stock adjustments</td>
                <td>Manage user accounts & force password reset</td>
                <td>Full access to Billing & Ledgers</td>
              </ul>
            </div>

            <div className={`p-4 rounded-xl border ${role === 'STAFF' ? 'bg-white/15 border-white/40 ring-2 ring-white/60' : 'bg-white/5 border-white/10 opacity-75'}`}>
              <div className="font-bold text-sm mb-1 text-blue-200 flex items-center justify-between">
                <span>STAFF ROLE</span>
                {role === 'STAFF' && <span className="bg-emerald-500 text-white px-2 py-0.5 rounded text-[10px]">Active</span>}
              </div>
              <ul className="space-y-1 text-blue-100/90 list-disc list-inside">
                <td>Perform POS Billing & stock lookup</td>
                <td>Customer & Supplier lookup</td>
                <td>Purchase entry (batch qty & price)</td>
                <td className="line-through text-blue-300/60">No sensitive price/GST edits</td>
              </ul>
            </div>

            <div className={`p-4 rounded-xl border ${role === 'ACCOUNTANT' ? 'bg-white/15 border-white/40 ring-2 ring-white/60' : 'bg-white/5 border-white/10 opacity-75'}`}>
              <div className="font-bold text-sm mb-1 text-blue-200 flex items-center justify-between">
                <span>ACCOUNTANT ROLE</span>
                {role === 'ACCOUNTANT' && <span className="bg-amber-500 text-white px-2 py-0.5 rounded text-[10px]">Active</span>}
              </div>
              <ul className="space-y-1 text-blue-100/90 list-disc list-inside">
                <td>View all financial reports & ledgers</td>
                <td>View payment records</td>
                <td className="line-through text-blue-300/60">Cannot generate POS bills</td>
                <td className="line-through text-blue-300/60">Cannot edit product stock</td>
              </ul>
            </div>
          </div>
        </div>

        {/* Dynamic Action Modules based on Role */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          {/* Module: Inventory Management */}
          <div className="glass-card rounded-2xl p-6 border border-slate-200 shadow-md hover:border-indigo-300 transition-all relative overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                <Package className="w-6 h-6" />
              </div>
              {lowStockCount > 0 && (
                <span className="px-2.5 py-1 rounded-full text-xs font-extrabold bg-amber-100 text-amber-800 flex items-center gap-1 animate-pulse">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                  {lowStockCount} Low Stock
                </span>
              )}
            </div>
            <h4 className="text-lg font-bold text-slate-900 mb-1">Inventory Management</h4>
            <p className="text-slate-600 text-xs leading-relaxed mb-4">
              Product catalog, stock movements ledger, manual adjustments, and barcode manager.
            </p>
            <button
              onClick={() => router.push('/dashboard/inventory')}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md shadow-indigo-600/20"
            >
              Open Inventory Panel
            </button>
          </div>

          {/* Module: POS Billing */}
          <div className={`glass-card rounded-2xl p-6 border transition-all ${role === 'ADMIN' || role === 'STAFF' ? 'border-slate-200 shadow-md hover:border-brand-300' : 'border-slate-200/60 bg-slate-100/50 opacity-60'}`}>
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-brand-100 text-brand-700 flex items-center justify-center">
                <ShoppingCart className="w-6 h-6" />
              </div>
              {role !== 'ADMIN' && role !== 'STAFF' && (
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-200 text-slate-600 flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Restricted
                </span>
              )}
            </div>
            <h4 className="text-lg font-bold text-slate-900 mb-1">POS Billing & Sales</h4>
            <p className="text-slate-600 text-xs leading-relaxed mb-4">
              Fast retail billing desk, customer lookups, and batch purchase entry.
            </p>
            <button
              disabled={role === 'ACCOUNTANT'}
              onClick={() => role !== 'ACCOUNTANT' && router.push('/dashboard/billing')}
              className="w-full py-2.5 px-4 bg-brand-700 hover:bg-brand-800 disabled:bg-slate-300 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer"
            >
              {role === 'ACCOUNTANT' ? 'Access Restricted (Accountants)' : 'Open Billing Desk'}
            </button>
          </div>

          {/* Module: Purchase Management */}
          <div className="glass-card rounded-2xl p-6 border border-slate-200 shadow-md hover:border-brand-300 transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center">
                <ShoppingBag className="w-6 h-6" />
              </div>
            </div>
            <h4 className="text-lg font-bold text-slate-900 mb-1">Purchase Entry & Orders</h4>
            <p className="text-slate-600 text-xs leading-relaxed mb-4">
              Barcode/name purchase entry, inline product creation, stock auto-restock, and rate history.
            </p>
            <button
              onClick={() => router.push('/dashboard/purchases')}
              className="w-full py-2.5 px-4 bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer"
            >
              Open Purchase Desk
            </button>
          </div>

          {/* Module: Customer Management */}
          <div className="glass-card rounded-2xl p-6 border border-slate-200 shadow-md hover:border-brand-300 transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center">
                <Users className="w-6 h-6" />
              </div>
            </div>
            <h4 className="text-lg font-bold text-slate-900 mb-1">Customer Management</h4>
            <p className="text-slate-600 text-xs leading-relaxed mb-4">
              Register new customers, view payment ledgers, record payments, and track credit limits.
            </p>
            <button
              onClick={() => router.push('/dashboard/customers')}
              className="w-full py-2.5 px-4 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer"
            >
              Open Customer Panel
            </button>
          </div>

          {/* Module: Supplier Management */}
          <div className="glass-card rounded-2xl p-6 border border-slate-200 shadow-md hover:border-brand-300 transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center">
                <Truck className="w-6 h-6" />
              </div>
            </div>
            <h4 className="text-lg font-bold text-slate-900 mb-1">Supplier Management</h4>
            <p className="text-slate-600 text-xs leading-relaxed mb-4">
              Manage suppliers, view outstanding payables, track transaction histories, and record payments.
            </p>
            <button
              onClick={() => router.push('/dashboard/suppliers')}
              className="w-full py-2.5 px-4 bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold rounded-xl transition-all cursor-pointer"
            >
              Open Supplier Panel
            </button>
          </div>

          {/* Module: Payments & Financial Ledger */}
          <div className="glass-card rounded-2xl p-6 border border-emerald-200 shadow-md hover:border-emerald-400 transition-all bg-gradient-to-br from-white to-emerald-50/30">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                <Wallet className="w-6 h-6" />
              </div>
            </div>
            <h4 className="text-lg font-bold text-slate-900 mb-1">Payments & Financial Ledger</h4>
            <p className="text-slate-600 text-xs leading-relaxed mb-4">
              Unified payment hub, multi-mode payment splits, customer receivables, and supplier payouts.
            </p>
            <button
              onClick={() => router.push('/dashboard/payments')}
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md shadow-emerald-600/20"
            >
              Open Payments Hub
            </button>
          </div>

          {/* Module 7: Returns Management */}
          <div className="glass-card rounded-2xl p-6 border border-slate-200 shadow-md hover:border-brand-300 transition-all">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
                <RotateCcw className="w-6 h-6" />
              </div>
            </div>
            <h4 className="text-lg font-bold text-slate-900 mb-1">Returns & Credit Notes</h4>
            <p className="text-slate-600 text-xs leading-relaxed mb-4">
              Customer invoice sale returns, supplier purchase returns, stock restock movements, and ledger adjustments.
            </p>
            <button
              onClick={() => router.push('/dashboard/returns')}
              className="w-full py-2.5 px-4 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md shadow-rose-600/20"
            >
              Open Returns Desk
            </button>
          </div>

          {/* Module 7: Warranty & Claims */}
          <div className="glass-card rounded-2xl p-6 border border-indigo-200 shadow-md hover:border-indigo-400 transition-all bg-gradient-to-br from-white to-indigo-50/20">
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
            </div>
            <h4 className="text-lg font-bold text-slate-900 mb-1">Warranty &amp; Claims</h4>
            <p className="text-slate-600 text-xs leading-relaxed mb-4">
              Live serial number lookup, active warranty status tracking, and end-to-end claim lifecycle management.
            </p>
            <button
              onClick={() => router.push('/dashboard/warranty')}
              className="w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md shadow-indigo-600/20"
            >
              Open Warranty Center
            </button>
          </div>

          {/* Module 8: Reports & Analytics */}
          <div className={`glass-card rounded-2xl p-6 border transition-all ${role === 'ADMIN' || role === 'ACCOUNTANT' ? 'border-amber-200 shadow-md hover:border-amber-400 bg-gradient-to-br from-white to-amber-50/20' : 'border-slate-200/60 bg-slate-100/50 opacity-60'}`}>
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              {role !== 'ADMIN' && role !== 'ACCOUNTANT' && (
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-200 text-slate-600 flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Restricted
                </span>
              )}
            </div>
            <h4 className="text-lg font-bold text-slate-900 mb-1">Reports & Analytics</h4>
            <p className="text-slate-600 text-xs leading-relaxed mb-4">
              Sales summary, GST filing, profit margins, stock valuation, and customer/supplier outstanding reports with CSV/PDF export.
            </p>
            <button
              disabled={role === 'STAFF'}
              onClick={() => role !== 'STAFF' && router.push('/dashboard/reports')}
              className="w-full py-2.5 px-4 bg-amber-600 hover:bg-amber-700 disabled:bg-slate-300 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md shadow-amber-600/20"
            >
              {role === 'STAFF' ? 'Access Restricted (Staff)' : 'Open Reports Dashboard'}
            </button>
          </div>

          {/* Module 9: Expense Tracking */}
          <div className={`glass-card rounded-2xl p-6 border transition-all ${role === 'ADMIN' || role === 'ACCOUNTANT' ? 'border-rose-200 shadow-md hover:border-rose-400 bg-gradient-to-br from-white to-rose-50/20' : 'border-slate-200/60 bg-slate-100/50 opacity-60'}`}>
            <div className="flex items-center justify-between mb-4">
              <div className="w-12 h-12 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center">
                <Receipt className="w-6 h-6" />
              </div>
              {role !== 'ADMIN' && role !== 'ACCOUNTANT' && (
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-200 text-slate-600 flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Restricted
                </span>
              )}
            </div>
            <h4 className="text-lg font-bold text-slate-900 mb-1">Expense Tracking</h4>
            <p className="text-slate-600 text-xs leading-relaxed mb-4">
              Record operating overheads (rent, electricity, salaries, transport, misc.) for accurate net profit calculations and CSV exports.
            </p>
            <button
              disabled={role === 'STAFF'}
              onClick={() => role !== 'STAFF' && router.push('/dashboard/expenses')}
              className="w-full py-2.5 px-4 bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 text-white text-xs font-bold rounded-xl transition-all cursor-pointer shadow-md shadow-rose-600/20"
            >
              {role === 'STAFF' ? 'Access Restricted (Staff)' : 'Open Expense Manager'}
            </button>
          </div>
        </div>


        {/* Low Stock Alert Panel */}
        {lowStockCount > 0 && (
          <div className="glass-card rounded-2xl p-6 border border-amber-200 shadow-md mb-8 bg-gradient-to-br from-amber-50/50 via-white to-white">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-extrabold text-slate-900 text-base">
                    Low Stock Reorder Alerts ({lowStockCount} Products Need Restock)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Products at or below reorder threshold sorted by urgency.
                  </p>
                </div>
              </div>

              <button
                onClick={() => router.push('/dashboard/purchases/new')}
                className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl flex items-center gap-1.5 transition shadow-sm"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>Create Purchase Order</span>
              </button>
            </div>

            <div className="overflow-x-auto border border-amber-200 rounded-xl bg-white">
              <table className="w-full text-xs text-left">
                <thead className="bg-amber-100/60 font-bold text-amber-900 uppercase">
                  <tr>
                    <th className="p-3">Product Name</th>
                    <th className="p-3">Category</th>
                    <th className="p-3 text-center">Current Stock</th>
                    <th className="p-3 text-center">Reorder Threshold</th>
                    <th className="p-3">Stock Ratio</th>
                    <th className="p-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-amber-100">
                  {lowStockProducts.map((p) => {
                    const ratio = p.reorderLevel > 0 ? (p.currentStock / p.reorderLevel) * 100 : 0;
                    const isZero = p.currentStock <= 0;

                    return (
                      <tr key={p.id} className="hover:bg-amber-50/50">
                        <td className="p-3 font-bold text-slate-900">{p.name}</td>
                        <td className="p-3 text-slate-600">{p.category?.name || '—'}</td>
                        <td className="p-3 text-center font-mono font-extrabold text-red-600">
                          {p.currentStock} {p.sellingUnit}
                        </td>
                        <td className="p-3 text-center font-mono font-bold text-amber-800">
                          {p.reorderLevel} {p.sellingUnit}
                        </td>
                        <td className="p-3">
                          <div className="w-32 bg-slate-100 rounded-full h-2 overflow-hidden border border-slate-200">
                            <div
                              className={`h-full ${
                                isZero ? 'bg-red-600' : 'bg-amber-500'
                              }`}
                              style={{ width: `${Math.min(100, Math.max(5, ratio))}%` }}
                            />
                          </div>
                        </td>
                        <td className="p-3 text-right">
                          <button
                            onClick={() => router.push('/dashboard/purchases/new')}
                            className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-xs transition inline-flex items-center gap-1"
                          >
                            <span>Reorder Now</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Admin Password Reset Tooling (Accessible to Admin) */}
        {role === 'ADMIN' && (
          <div className="glass-card rounded-2xl p-6 border border-slate-200 shadow-md">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-brand-100 text-brand-700 flex items-center justify-center">
                <Key className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900">Admin-Initiated Password Reset</h4>
                <p className="text-xs text-slate-600">Force generate a reset token and email for staff users</p>
              </div>
            </div>

            {adminResetMsg && (
              <div className="mb-4">
                <Alert
                  type={adminResetMsg.type}
                  message={adminResetMsg.text}
                />
                {adminResetMsg.link && (
                  <div className="mt-2 p-3 bg-slate-100 rounded-lg text-xs font-mono text-slate-800 break-all">
                    Reset Link: <a href={adminResetMsg.link} target="_blank" className="text-brand-600 underline">{adminResetMsg.link}</a>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleAdminResetPassword} className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                required
                value={adminResetEmail}
                onChange={(e) => setAdminResetEmail(e.target.value)}
                placeholder="Enter staff user email"
                className="flex-1 px-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-brand-600"
              />
              <button
                type="submit"
                disabled={adminResetLoading}
                className="px-5 py-2.5 bg-brand-700 hover:bg-brand-800 text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-2 cursor-pointer"
              >
                {adminResetLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Key className="w-4 h-4" />}
                <span>Generate Reset Email</span>
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}
