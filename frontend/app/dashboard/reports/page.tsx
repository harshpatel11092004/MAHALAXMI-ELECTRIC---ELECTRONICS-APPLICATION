'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Navbar } from '@/components/Navbar';
import { useAuthStore } from '@/lib/auth';
import {
  getSalesSummary,
  getBestSelling,
  getLowStockReport,
  getProfitMarginReport,
  getGstSummary,
  getCustomerOutstanding,
  getSupplierPayable,
  getStockValuation,
  buildExportUrl,
  type SalesSummaryData,
  type BestSellingData,
  type LowStockData,
  type ProfitMarginData,
  type GstSummaryData,
  type CustomerOutstandingData,
  type SupplierPayableData,
  type StockValuationData,
} from '@/lib/api/reports';
import {
  BarChart3,
  TrendingUp,
  AlertTriangle,
  Percent,
  FileText,
  Users,
  Truck,
  Package,
  Download,
  FileSpreadsheet,
  Calendar,
  Loader2,
  RefreshCw,
  IndianRupee,
  ArrowUpRight,
  ArrowDownRight,
  Filter,
} from 'lucide-react';
import api from '@/lib/axios';

// ── Utility ──────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);

const fmtInt = (n: number) =>
  new Intl.NumberFormat('en-IN').format(Math.round(n));

function formatDate(d: string | Date) {
  return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getDefaultRange() {
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), 1);
  const end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return {
    startDate: start.toISOString().substring(0, 10),
    endDate: end.toISOString().substring(0, 10),
  };
}

// ── Types ────────────────────────────────────────────────────────────────────

type Tab =
  | 'sales'
  | 'bestselling'
  | 'lowstock'
  | 'profit'
  | 'gst'
  | 'customer'
  | 'supplier'
  | 'stockval';

interface TabDef {
  id: Tab;
  label: string;
  icon: React.ReactNode;
  color: string;
  desc: string;
}

const TABS: TabDef[] = [
  { id: 'sales', label: 'Sales Summary', icon: <BarChart3 className="w-4 h-4" />, color: 'brand', desc: 'Revenue overview by period' },
  { id: 'bestselling', label: 'Best Sellers', icon: <TrendingUp className="w-4 h-4" />, color: 'emerald', desc: 'Top products by qty & revenue' },
  { id: 'lowstock', label: 'Low Stock', icon: <AlertTriangle className="w-4 h-4" />, color: 'amber', desc: 'Products below reorder level' },
  { id: 'profit', label: 'Profit Margin', icon: <Percent className="w-4 h-4" />, color: 'violet', desc: 'Margins per product & category' },
  { id: 'gst', label: 'GST Summary', icon: <FileText className="w-4 h-4" />, color: 'cyan', desc: 'CGST/SGST/IGST for CA filing' },
  { id: 'customer', label: 'Customer Dues', icon: <Users className="w-4 h-4" />, color: 'rose', desc: 'Outstanding receivables' },
  { id: 'supplier', label: 'Supplier Dues', icon: <Truck className="w-4 h-4" />, color: 'orange', desc: 'Outstanding payables' },
  { id: 'stockval', label: 'Stock Valuation', icon: <Package className="w-4 h-4" />, color: 'slate', desc: 'Current stock × purchase price' },
];

// ── Mini Bar ─────────────────────────────────────────────────────────────────

function MiniBar({ value, max, color }: { value: number; max: number; color: string }) {
  const pct = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="w-24 bg-slate-100 rounded-full h-1.5 overflow-hidden">
      <div className={`h-full bg-${color}-500 rounded-full`} style={{ width: `${pct}%` }} />
    </div>
  );
}

// ── Stat Card ─────────────────────────────────────────────────────────────────

function StatCard({
  label, value, sub, icon, color, trend,
}: {
  label: string; value: string; sub?: string; icon: React.ReactNode; color: string; trend?: 'up' | 'down' | null;
}) {
  return (
    <div className={`bg-white border border-slate-200 rounded-2xl p-5 shadow-sm flex flex-col gap-3`}>
      <div className="flex items-start justify-between">
        <div className={`w-10 h-10 rounded-xl bg-${color}-100 text-${color}-700 flex items-center justify-center`}>
          {icon}
        </div>
        {trend && (
          <span className={`flex items-center gap-0.5 text-xs font-bold ${trend === 'up' ? 'text-emerald-600' : 'text-red-500'}`}>
            {trend === 'up' ? <ArrowUpRight className="w-3.5 h-3.5" /> : <ArrowDownRight className="w-3.5 h-3.5" />}
          </span>
        )}
      </div>
      <div>
        <p className="text-2xl font-extrabold text-slate-900 tracking-tight">{value}</p>
        <p className="text-xs font-semibold text-slate-500 mt-0.5">{label}</p>
        {sub && <p className="text-xs text-slate-400 mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

// ── Export Button ─────────────────────────────────────────────────────────────

function ExportBtn({
  endpoint, query, format,
}: {
  endpoint: string; query: Record<string, string>; format: 'csv' | 'pdf';
}) {
  const handleExport = async () => {
    const url = buildExportUrl(endpoint, query, format);
    // Trigger authenticated download via a hidden link + fetch
    const token = document.cookie.match(/access_token=([^;]+)/)?.[1];
    const resp = await fetch(url, {
      credentials: 'include',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!resp.ok) { alert('Export failed'); return; }
    const blob = await resp.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${endpoint}.${format}`;
    a.click();
  };

  return (
    <button
      onClick={handleExport}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer
        ${format === 'csv'
          ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
          : 'bg-red-50 hover:bg-red-100 text-red-800 border border-red-200'}`}
    >
      <Download className="w-3.5 h-3.5" />
      {format.toUpperCase()}
    </button>
  );
}

// ── Date Filter Bar ────────────────────────────────────────────────────────────

function DateFilterBar({
  startDate, endDate, period, onStartDate, onEndDate, onPeriod, onApply, loading,
}: {
  startDate: string; endDate: string; period: 'daily' | 'weekly' | 'monthly';
  onStartDate: (v: string) => void; onEndDate: (v: string) => void;
  onPeriod: (v: 'daily' | 'weekly' | 'monthly') => void;
  onApply: () => void; loading: boolean;
}) {
  const presets = [
    { label: 'This Month', fn: () => {
      const n = new Date();
      onStartDate(new Date(n.getFullYear(), n.getMonth(), 1).toISOString().substring(0, 10));
      onEndDate(new Date(n.getFullYear(), n.getMonth() + 1, 0).toISOString().substring(0, 10));
    }},
    { label: 'Last Month', fn: () => {
      const n = new Date();
      onStartDate(new Date(n.getFullYear(), n.getMonth() - 1, 1).toISOString().substring(0, 10));
      onEndDate(new Date(n.getFullYear(), n.getMonth(), 0).toISOString().substring(0, 10));
    }},
    { label: 'This Year', fn: () => {
      const n = new Date();
      onStartDate(new Date(n.getFullYear(), 0, 1).toISOString().substring(0, 10));
      onEndDate(new Date(n.getFullYear(), 11, 31).toISOString().substring(0, 10));
    }},
    { label: 'Last 7 Days', fn: () => {
      const e = new Date(); const s = new Date();
      s.setDate(s.getDate() - 6);
      onStartDate(s.toISOString().substring(0, 10));
      onEndDate(e.toISOString().substring(0, 10));
    }},
  ];

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm mb-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-slate-400" />
          <span className="text-xs font-semibold text-slate-500">Date Range</span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => onStartDate(e.target.value)}
            className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm text-slate-800 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
          <span className="text-slate-400 text-sm">→</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => onEndDate(e.target.value)}
            className="px-3 py-1.5 border border-slate-200 rounded-lg text-sm text-slate-800 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>

        <div className="flex items-center gap-1.5">
          {(['daily', 'weekly', 'monthly'] as const).map((p) => (
            <button
              key={p}
              onClick={() => onPeriod(p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all cursor-pointer
                ${period === p ? 'bg-brand-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          {presets.map((p) => (
            <button
              key={p.label}
              onClick={() => { p.fn(); }}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 transition-all cursor-pointer"
            >
              {p.label}
            </button>
          ))}
        </div>

        <button
          onClick={onApply}
          disabled={loading}
          className="ml-auto px-4 py-1.5 bg-brand-700 hover:bg-brand-800 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-60"
        >
          {loading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          Apply Filter
        </button>
      </div>
    </div>
  );
}

// ── Sales Summary Tab ─────────────────────────────────────────────────────────

function SalesSummaryTab({ data, query }: { data: SalesSummaryData | null; query: Record<string, string> }) {
  if (!data) return null;
  const { rows, totals } = data;
  const maxTotal = Math.max(...rows.map((r) => r.total), 1);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Revenue" value={`₹${fmt(totals.total)}`} icon={<IndianRupee className="w-5 h-5" />} color="brand" />
        <StatCard label="Total Invoices" value={fmtInt(totals.invoiceCount)} icon={<FileSpreadsheet className="w-5 h-5" />} color="indigo" />
        <StatCard label="GST Collected" value={`₹${fmt(totals.gstAmount)}`} icon={<FileText className="w-5 h-5" />} color="cyan" />
        <StatCard label="Outstanding" value={`₹${fmt(totals.outstanding)}`} icon={<AlertTriangle className="w-5 h-5" />} color="amber" />
      </div>

      {/* Chart */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-bold text-slate-800">Revenue Chart</h3>
          <div className="flex gap-2">
            <ExportBtn endpoint="sales-summary" query={query} format="csv" />
            <ExportBtn endpoint="sales-summary" query={query} format="pdf" />
          </div>
        </div>
        <div className="flex items-end gap-1 h-40 overflow-x-auto pb-2">
          {rows.map((r) => {
            const h = Math.max(4, (r.total / maxTotal) * 140);
            return (
              <div key={r.period} className="flex flex-col items-center gap-1 flex-shrink-0" style={{ minWidth: '36px' }}>
                <span className="text-[9px] font-bold text-slate-500">₹{fmtInt(r.total)}</span>
                <div
                  className="w-7 bg-gradient-to-t from-brand-600 to-brand-400 rounded-t-md hover:from-brand-700 transition-all"
                  style={{ height: `${h}px` }}
                  title={`₹${fmt(r.total)}`}
                />
                <span className="text-[8px] text-slate-400 text-center" style={{ maxWidth: '36px', overflow: 'hidden' }}>{r.period.substring(5)}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {['Period', 'Invoices', 'Subtotal', 'Discount', 'GST', 'Total', 'Paid', 'Outstanding'].map((h) => (
                  <th key={h} className="px-4 py-3 text-right first:text-left font-semibold text-slate-600 uppercase tracking-wide text-[10px]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.period} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-4 py-2.5 font-semibold text-slate-800">{r.period}</td>
                  <td className="px-4 py-2.5 text-right text-slate-600">{r.invoiceCount}</td>
                  <td className="px-4 py-2.5 text-right text-slate-700">₹{fmt(r.subtotal)}</td>
                  <td className="px-4 py-2.5 text-right text-rose-600">-₹{fmt(r.discountAmount)}</td>
                  <td className="px-4 py-2.5 text-right text-cyan-700">₹{fmt(r.gstAmount)}</td>
                  <td className="px-4 py-2.5 text-right font-bold text-slate-900">₹{fmt(r.total)}</td>
                  <td className="px-4 py-2.5 text-right text-emerald-700">₹{fmt(r.amountPaid)}</td>
                  <td className="px-4 py-2.5 text-right text-amber-700">₹{fmt(r.outstanding)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-100 border-t-2 border-slate-300 font-bold">
              <tr>
                <td className="px-4 py-3 text-slate-800 font-extrabold">TOTAL</td>
                <td className="px-4 py-3 text-right">{totals.invoiceCount}</td>
                <td className="px-4 py-3 text-right">₹{fmt(totals.subtotal)}</td>
                <td className="px-4 py-3 text-right text-rose-700">-₹{fmt(totals.discountAmount)}</td>
                <td className="px-4 py-3 text-right text-cyan-800">₹{fmt(totals.gstAmount)}</td>
                <td className="px-4 py-3 text-right text-brand-800 text-sm">₹{fmt(totals.total)}</td>
                <td className="px-4 py-3 text-right text-emerald-800">₹{fmt(totals.amountPaid)}</td>
                <td className="px-4 py-3 text-right text-amber-800">₹{fmt(totals.outstanding)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Best Selling Tab ──────────────────────────────────────────────────────────

function BestSellingTab({ data, query }: { data: BestSellingData | null; query: Record<string, string> }) {
  const [view, setView] = useState<'qty' | 'revenue'>('revenue');
  if (!data) return null;
  const rows = view === 'revenue' ? data.byRevenue : data.byQty;
  const maxVal = Math.max(...rows.map((r) => view === 'revenue' ? r.totalRevenue : r.totalQty), 1);

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <button onClick={() => setView('revenue')} className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${view === 'revenue' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>By Revenue</button>
          <button onClick={() => setView('qty')} className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${view === 'qty' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>By Quantity</button>
        </div>
        <div className="flex gap-2">
          <ExportBtn endpoint="best-selling" query={query} format="csv" />
          <ExportBtn endpoint="best-selling" query={query} format="pdf" />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <table className="w-full text-xs">
          <thead className="bg-slate-50 border-b border-slate-200">
            <tr>
              <th className="px-4 py-3 text-left font-semibold text-slate-500 uppercase text-[10px]">#</th>
              <th className="px-4 py-3 text-left font-semibold text-slate-500 uppercase text-[10px]">Product</th>
              <th className="px-4 py-3 text-left font-semibold text-slate-500 uppercase text-[10px]">Category</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-500 uppercase text-[10px]">Qty Sold</th>
              <th className="px-4 py-3 text-right font-semibold text-slate-500 uppercase text-[10px]">Revenue</th>
              <th className="px-4 py-3 text-left font-semibold text-slate-500 uppercase text-[10px] w-32">Bar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.slice(0, 20).map((r, i) => (
              <tr key={r.productId} className="hover:bg-slate-50/70">
                <td className="px-4 py-2.5 font-bold text-slate-400">{i + 1}</td>
                <td className="px-4 py-2.5 font-semibold text-slate-800">{r.productName}</td>
                <td className="px-4 py-2.5 text-slate-500">{r.category}</td>
                <td className="px-4 py-2.5 text-right font-mono text-slate-700">{fmt(r.totalQty)}</td>
                <td className="px-4 py-2.5 text-right font-bold text-emerald-700">₹{fmt(r.totalRevenue)}</td>
                <td className="px-4 py-2.5">
                  <MiniBar value={view === 'revenue' ? r.totalRevenue : r.totalQty} max={maxVal} color="emerald" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ── Low Stock Tab ─────────────────────────────────────────────────────────────

function LowStockTab({ data, query }: { data: LowStockData | null; query: Record<string, string> }) {
  if (!data) return null;

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 px-4 py-2 bg-amber-50 border border-amber-200 rounded-xl text-xs font-semibold text-amber-800">
          <AlertTriangle className="w-4 h-4" />
          {data.count} products need restocking
        </div>
        <div className="flex gap-2">
          <ExportBtn endpoint="low-stock" query={query} format="csv" />
          <ExportBtn endpoint="low-stock" query={query} format="pdf" />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-amber-50/80 border-b border-amber-200">
              <tr>
                {['Product', 'Category', 'Brand', 'Current Stock', 'Reorder Level', 'Deficit', 'Buy Price', 'Stock Value'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-semibold text-amber-900 uppercase text-[10px]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-amber-50">
              {data.rows.map((r) => {
                const isZero = r.currentStock <= 0;
                return (
                  <tr key={r.id} className={`hover:bg-amber-50/50 ${isZero ? 'bg-red-50/30' : ''}`}>
                    <td className="px-4 py-2.5 font-semibold text-slate-900">{r.name}</td>
                    <td className="px-4 py-2.5 text-slate-500">{r.category}</td>
                    <td className="px-4 py-2.5 text-slate-500">{r.brand}</td>
                    <td className={`px-4 py-2.5 font-bold font-mono ${isZero ? 'text-red-600' : 'text-amber-700'}`}>
                      {r.currentStock} {r.sellingUnit}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 font-mono">{r.reorderLevel} {r.sellingUnit}</td>
                    <td className="px-4 py-2.5 font-bold text-red-600 font-mono">-{r.deficit} {r.sellingUnit}</td>
                    <td className="px-4 py-2.5 text-slate-700">₹{fmt(r.purchasePrice)}</td>
                    <td className="px-4 py-2.5 text-slate-800 font-semibold">₹{fmt(r.stockValue)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Profit Margin Tab ─────────────────────────────────────────────────────────

function ProfitMarginTab({ data, query }: { data: ProfitMarginData | null; query: Record<string, string> }) {
  const [view, setView] = useState<'product' | 'category'>('product');
  if (!data) return null;
  const { summary } = data;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        <StatCard label="Total Revenue (ex-GST)" value={`₹${fmt(summary.totalRevenue)}`} icon={<IndianRupee className="w-5 h-5" />} color="violet" />
        <StatCard label="Total Cost (Purchase)" value={`₹${fmt(summary.totalCost)}`} icon={<TrendingUp className="w-5 h-5" />} color="slate" />
        <StatCard label="Gross Profit" value={`₹${fmt(summary.totalProfit)}`} icon={<Percent className="w-5 h-5" />} color="emerald" trend={summary.totalProfit > 0 ? 'up' : 'down'} />
        <StatCard label="Operating Expenses" value={`₹${fmt(summary.totalExpenses || 0)}`} icon={<FileText className="w-5 h-5" />} color="rose" sub="Rent, salaries, misc" />
        <StatCard label="Net Profit" value={`₹${fmt(summary.netProfit ?? summary.totalProfit)}`} icon={<BarChart3 className="w-5 h-5" />} color="brand" sub={`Net Margin: ${(summary.netMarginPct ?? summary.overallMarginPct).toFixed(1)}%`} trend={(summary.netProfit ?? summary.totalProfit) > 0 ? 'up' : 'down'} />
      </div>


      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <button onClick={() => setView('product')} className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${view === 'product' ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>By Product</button>
          <button onClick={() => setView('category')} className={`px-4 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-all ${view === 'category' ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>By Category</button>
        </div>
        <div className="flex gap-2">
          <ExportBtn endpoint="profit-margin" query={query} format="csv" />
          <ExportBtn endpoint="profit-margin" query={query} format="pdf" />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="px-4 py-3 text-left font-semibold text-slate-500 uppercase text-[10px]">{view === 'product' ? 'Product' : 'Category'}</th>
                {view === 'product' && <th className="px-4 py-3 text-left font-semibold text-slate-500 uppercase text-[10px]">Category</th>}
                {view === 'product' && <th className="px-4 py-3 text-right font-semibold text-slate-500 uppercase text-[10px]">Qty Sold</th>}
                <th className="px-4 py-3 text-right font-semibold text-slate-500 uppercase text-[10px]">Revenue</th>
                <th className="px-4 py-3 text-right font-semibold text-slate-500 uppercase text-[10px]">Cost</th>
                <th className="px-4 py-3 text-right font-semibold text-slate-500 uppercase text-[10px]">Profit</th>
                <th className="px-4 py-3 text-right font-semibold text-slate-500 uppercase text-[10px]">Margin %</th>
                <th className="px-4 py-3 text-left font-semibold text-slate-500 uppercase text-[10px] w-28">Bar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {view === 'product'
                ? data.productRows.slice(0, 30).map((r) => (
                  <tr key={r.productId} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-semibold text-slate-800">{r.productName}</td>
                    <td className="px-4 py-2.5 text-slate-500">{r.category}</td>
                    <td className="px-4 py-2.5 text-right font-mono text-slate-600">{fmt(r.totalQty)}</td>
                    <td className="px-4 py-2.5 text-right text-slate-700">₹{fmt(r.totalRevenue)}</td>
                    <td className="px-4 py-2.5 text-right text-slate-600">₹{fmt(r.totalCost)}</td>
                    <td className={`px-4 py-2.5 text-right font-bold ${r.grossProfit >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>₹{fmt(r.grossProfit)}</td>
                    <td className="px-4 py-2.5 text-right">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.marginPct >= 20 ? 'bg-emerald-100 text-emerald-800' : r.marginPct >= 10 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                        {r.marginPct.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <MiniBar value={r.grossProfit} max={data.productRows[0]?.grossProfit || 1} color="violet" />
                    </td>
                  </tr>
                ))
                : data.categoryRows.map((r) => (
                  <tr key={r.category} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-semibold text-slate-800">{r.category}</td>
                    <td className="px-4 py-2.5 text-right text-slate-700">₹{fmt(r.totalRevenue)}</td>
                    <td className="px-4 py-2.5 text-right text-slate-600">₹{fmt(r.totalCost)}</td>
                    <td className={`px-4 py-2.5 text-right font-bold ${r.grossProfit >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>₹{fmt(r.grossProfit)}</td>
                    <td className="px-4 py-2.5 text-right">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.marginPct >= 20 ? 'bg-emerald-100 text-emerald-800' : r.marginPct >= 10 ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                        {r.marginPct.toFixed(1)}%
                      </span>
                    </td>
                    <td className="px-4 py-2.5">
                      <MiniBar value={r.grossProfit} max={data.categoryRows[0]?.grossProfit || 1} color="violet" />
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── GST Summary Tab ───────────────────────────────────────────────────────────

function GstSummaryTab({ data, query }: { data: GstSummaryData | null; query: Record<string, string> }) {
  if (!data) return null;
  const { totals } = data;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard label="Total Taxable Amount" value={`₹${fmt(totals.taxableAmount)}`} icon={<FileText className="w-5 h-5" />} color="cyan" />
        <StatCard label="CGST Collected" value={`₹${fmt(totals.cgst)}`} icon={<IndianRupee className="w-5 h-5" />} color="blue" sub="Central GST" />
        <StatCard label="SGST Collected" value={`₹${fmt(totals.sgst)}`} icon={<IndianRupee className="w-5 h-5" />} color="teal" sub="State GST" />
        <StatCard label="Total GST" value={`₹${fmt(totals.totalGst)}`} icon={<BarChart3 className="w-5 h-5" />} color="indigo" sub={`${data.invoiceCount} invoices`} />
      </div>

      <div className="flex justify-end">
        <div className="flex gap-2">
          <ExportBtn endpoint="gst-summary" query={query} format="csv" />
          <ExportBtn endpoint="gst-summary" query={query} format="pdf" />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="bg-cyan-700 text-white px-6 py-3 flex items-center justify-between">
          <h3 className="font-bold text-sm">GST Slab-wise Breakup</h3>
          <span className="text-xs text-cyan-200">For CA / Filing Reference</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {['GST Rate', 'Taxable Amount', 'CGST (½)', 'SGST (½)', 'IGST', 'Total Tax'].map((h) => (
                  <th key={h} className="px-5 py-3 text-right first:text-left font-semibold text-slate-600 uppercase text-[10px] tracking-wide">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.slabs.map((slab) => (
                <tr key={slab.gstRate} className="hover:bg-slate-50/70">
                  <td className="px-5 py-3 font-bold text-slate-800">
                    <span className="px-2 py-0.5 bg-cyan-100 text-cyan-800 rounded-full text-xs">{slab.gstRate}%</span>
                  </td>
                  <td className="px-5 py-3 text-right text-slate-700">₹{fmt(slab.taxableAmount)}</td>
                  <td className="px-5 py-3 text-right text-blue-700">₹{fmt(slab.cgst)}</td>
                  <td className="px-5 py-3 text-right text-teal-700">₹{fmt(slab.sgst)}</td>
                  <td className="px-5 py-3 text-right text-violet-700">₹{fmt(slab.igst)}</td>
                  <td className="px-5 py-3 text-right font-bold text-slate-900">₹{fmt(slab.totalTax)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-100 border-t-2 border-slate-300 font-bold">
              <tr>
                <td className="px-5 py-3 font-extrabold text-slate-800">TOTAL</td>
                <td className="px-5 py-3 text-right">₹{fmt(totals.taxableAmount)}</td>
                <td className="px-5 py-3 text-right text-blue-800">₹{fmt(totals.cgst)}</td>
                <td className="px-5 py-3 text-right text-teal-800">₹{fmt(totals.sgst)}</td>
                <td className="px-5 py-3 text-right text-violet-800">₹{fmt(totals.igst)}</td>
                <td className="px-5 py-3 text-right text-cyan-800 text-base">₹{fmt(totals.totalGst)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Customer Outstanding Tab ───────────────────────────────────────────────────

function CustomerOutstandingTab({ data, query }: { data: CustomerOutstandingData | null; query: Record<string, string> }) {
  if (!data) return null;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <StatCard label="Total Outstanding" value={`₹${fmt(data.totalOutstanding)}`} icon={<IndianRupee className="w-5 h-5" />} color="rose" />
        <StatCard label="Customers with Dues" value={String(data.count)} icon={<Users className="w-5 h-5" />} color="slate" />
      </div>

      <div className="flex justify-end">
        <div className="flex gap-2">
          <ExportBtn endpoint="customer-outstanding" query={query} format="csv" />
          <ExportBtn endpoint="customer-outstanding" query={query} format="pdf" />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-rose-50 border-b border-rose-200">
              <tr>
                {['Customer', 'Phone', 'GSTIN', 'Outstanding', 'Credit Limit', 'Utilization'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-semibold text-rose-900 uppercase text-[10px]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.rows.map((r) => (
                <tr key={r.id} className="hover:bg-rose-50/30">
                  <td className="px-4 py-2.5 font-semibold text-slate-900">{r.name}</td>
                  <td className="px-4 py-2.5 text-slate-600 font-mono">{r.phone}</td>
                  <td className="px-4 py-2.5 text-slate-500">{r.gstin}</td>
                  <td className="px-4 py-2.5 font-bold text-rose-700">₹{fmt(r.outstandingBalance)}</td>
                  <td className="px-4 py-2.5 text-slate-600">{r.creditLimit > 0 ? `₹${fmt(r.creditLimit)}` : '—'}</td>
                  <td className="px-4 py-2.5">
                    {r.creditUtilizationPct != null ? (
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${r.creditUtilizationPct >= 90 ? 'bg-red-100 text-red-800' : r.creditUtilizationPct >= 60 ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}`}>
                        {r.creditUtilizationPct.toFixed(0)}%
                      </span>
                    ) : '—'}
                  </td>
                </tr>
              ))}
              {data.rows.length === 0 && (
                <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-400">✅ No outstanding balances</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Supplier Payable Tab ──────────────────────────────────────────────────────

function SupplierPayableTab({ data, query }: { data: SupplierPayableData | null; query: Record<string, string> }) {
  if (!data) return null;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-4">
        <StatCard label="Total Payable" value={`₹${fmt(data.totalPayable)}`} icon={<IndianRupee className="w-5 h-5" />} color="orange" />
        <StatCard label="Suppliers with Dues" value={String(data.count)} icon={<Truck className="w-5 h-5" />} color="slate" />
      </div>

      <div className="flex justify-end">
        <div className="flex gap-2">
          <ExportBtn endpoint="supplier-payable" query={query} format="csv" />
          <ExportBtn endpoint="supplier-payable" query={query} format="pdf" />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-orange-50 border-b border-orange-200">
              <tr>
                {['Supplier', 'Phone', 'GSTIN', 'Outstanding Payable'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-semibold text-orange-900 uppercase text-[10px]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.rows.map((r) => (
                <tr key={r.id} className="hover:bg-orange-50/30">
                  <td className="px-4 py-2.5 font-semibold text-slate-900">{r.name}</td>
                  <td className="px-4 py-2.5 text-slate-600 font-mono">{r.phone}</td>
                  <td className="px-4 py-2.5 text-slate-500">{r.gstin}</td>
                  <td className="px-4 py-2.5 font-bold text-orange-700">₹{fmt(r.outstandingPayable)}</td>
                </tr>
              ))}
              {data.rows.length === 0 && (
                <tr><td colSpan={4} className="px-4 py-8 text-center text-slate-400">✅ No outstanding payables</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Stock Valuation Tab ───────────────────────────────────────────────────────

function StockValuationTab({ data, query }: { data: StockValuationData | null; query: Record<string, string> }) {
  const [search, setSearch] = useState('');
  if (!data) return null;
  const { totals } = data;
  const filtered = data.rows.filter(
    (r) => r.name.toLowerCase().includes(search.toLowerCase()) || r.category.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        <StatCard label="Total Stock Value" value={`₹${fmt(totals.stockValue)}`} icon={<Package className="w-5 h-5" />} color="slate" sub="At purchase price" />
        <StatCard label="Retail Value (MRP)" value={`₹${fmt(totals.retailValue)}`} icon={<IndianRupee className="w-5 h-5" />} color="brand" sub="If sold at MRP" />
        <StatCard label="Potential Profit" value={`₹${fmt(totals.potentialProfit)}`} icon={<TrendingUp className="w-5 h-5" />} color="emerald" trend="up" />
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="relative flex-1 max-w-xs">
          <Filter className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            placeholder="Search product or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-lg text-xs text-slate-800 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-brand-500"
          />
        </div>
        <div className="flex gap-2">
          <ExportBtn endpoint="stock-valuation" query={query} format="csv" />
          <ExportBtn endpoint="stock-valuation" query={query} format="pdf" />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                {['Product', 'Category', 'Brand', 'Stock', 'Buy Price', 'MRP', 'GST%', 'Stock Value', 'Retail Value', 'Pot. Profit'].map((h) => (
                  <th key={h} className="px-3 py-3 text-right first:text-left font-semibold text-slate-500 uppercase text-[10px]">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/70">
                  <td className="px-3 py-2.5 font-semibold text-slate-800">{r.name}</td>
                  <td className="px-3 py-2.5 text-slate-500">{r.category}</td>
                  <td className="px-3 py-2.5 text-slate-500">{r.brand}</td>
                  <td className="px-3 py-2.5 text-right font-mono text-slate-700">{r.currentStock} {r.sellingUnit}</td>
                  <td className="px-3 py-2.5 text-right text-slate-600">₹{fmt(r.purchasePrice)}</td>
                  <td className="px-3 py-2.5 text-right text-slate-700">₹{fmt(r.sellingPrice)}</td>
                  <td className="px-3 py-2.5 text-right text-cyan-700">{r.gstRate}%</td>
                  <td className="px-3 py-2.5 text-right font-bold text-brand-700">₹{fmt(r.stockValue)}</td>
                  <td className="px-3 py-2.5 text-right text-slate-700">₹{fmt(r.retailValue)}</td>
                  <td className={`px-3 py-2.5 text-right font-bold ${r.potentialProfit >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>₹{fmt(r.potentialProfit)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-100 border-t-2 border-slate-300">
              <tr>
                <td colSpan={7} className="px-3 py-3 font-extrabold text-slate-800">TOTAL ({filtered.length} items)</td>
                <td className="px-3 py-3 text-right font-extrabold text-brand-800">₹{fmt(totals.stockValue)}</td>
                <td className="px-3 py-3 text-right font-bold text-slate-800">₹{fmt(totals.retailValue)}</td>
                <td className="px-3 py-3 text-right font-bold text-emerald-800">₹{fmt(totals.potentialProfit)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}

// ── Main Reports Page ─────────────────────────────────────────────────────────

export default function ReportsPage() {
  const { user } = useAuthStore();
  const def = getDefaultRange();

  const [activeTab, setActiveTab] = useState<Tab>('sales');
  const [startDate, setStartDate] = useState(def.startDate);
  const [endDate, setEndDate] = useState(def.endDate);
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [loading, setLoading] = useState(false);

  const [salesData, setSalesData] = useState<SalesSummaryData | null>(null);
  const [bestData, setBestData] = useState<BestSellingData | null>(null);
  const [lowData, setLowData] = useState<LowStockData | null>(null);
  const [profitData, setProfitData] = useState<ProfitMarginData | null>(null);
  const [gstData, setGstData] = useState<GstSummaryData | null>(null);
  const [custData, setCustData] = useState<CustomerOutstandingData | null>(null);
  const [supplData, setSupplData] = useState<SupplierPayableData | null>(null);
  const [stockValData, setStockValData] = useState<StockValuationData | null>(null);

  const query = { startDate, endDate, period };

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [s, b, l, p, g, c, su, sv] = await Promise.allSettled([
        getSalesSummary({ startDate, endDate, period }),
        getBestSelling({ startDate, endDate }),
        getLowStockReport({}),
        getProfitMarginReport({ startDate, endDate }),
        getGstSummary({ startDate, endDate }),
        getCustomerOutstanding({}),
        getSupplierPayable({}),
        getStockValuation({}),
      ]);
      if (s.status === 'fulfilled') setSalesData(s.value);
      if (b.status === 'fulfilled') setBestData(b.value);
      if (l.status === 'fulfilled') setLowData(l.value);
      if (p.status === 'fulfilled') setProfitData(p.value);
      if (g.status === 'fulfilled') setGstData(g.value);
      if (c.status === 'fulfilled') setCustData(c.value);
      if (su.status === 'fulfilled') setSupplData(su.value);
      if (sv.status === 'fulfilled') setStockValData(sv.value);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, period]);

  useEffect(() => { loadAll(); }, []);

  const colorMap: Record<string, string> = {
    brand: 'brand', emerald: 'emerald', amber: 'amber', violet: 'violet',
    cyan: 'cyan', rose: 'rose', orange: 'orange', slate: 'slate',
  };

  const tabBg: Record<Tab, string> = {
    sales: 'bg-brand-600', bestselling: 'bg-emerald-600', lowstock: 'bg-amber-600',
    profit: 'bg-violet-600', gst: 'bg-cyan-600', customer: 'bg-rose-600',
    supplier: 'bg-orange-600', stockval: 'bg-slate-700',
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-8">

        {/* Page Header */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">Reports & Analytics</h1>
              <p className="text-xs text-slate-500">Module 8 — Sales, stock, GST, and financial intelligence</p>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex flex-wrap gap-2 mb-6">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap
                ${activeTab === tab.id
                  ? `${tabBg[tab.id]} text-white shadow-md`
                  : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-300 hover:bg-slate-50'}`}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Date Filter (not shown for stock-based reports) */}
        {!['lowstock', 'customer', 'supplier', 'stockval'].includes(activeTab) && (
          <DateFilterBar
            startDate={startDate}
            endDate={endDate}
            period={period}
            onStartDate={setStartDate}
            onEndDate={setEndDate}
            onPeriod={setPeriod}
            onApply={loadAll}
            loading={loading}
          />
        )}

        {/* Loading overlay */}
        {loading && (
          <div className="flex items-center justify-center py-16">
            <div className="flex flex-col items-center gap-3">
              <Loader2 className="w-10 h-10 animate-spin text-brand-600" />
              <p className="text-sm font-semibold text-slate-500">Generating report data...</p>
            </div>
          </div>
        )}

        {/* Tab Content */}
        {!loading && (
          <div>
            {activeTab === 'sales' && <SalesSummaryTab data={salesData} query={query} />}
            {activeTab === 'bestselling' && <BestSellingTab data={bestData} query={query} />}
            {activeTab === 'lowstock' && <LowStockTab data={lowData} query={{}} />}
            {activeTab === 'profit' && <ProfitMarginTab data={profitData} query={query} />}
            {activeTab === 'gst' && <GstSummaryTab data={gstData} query={query} />}
            {activeTab === 'customer' && <CustomerOutstandingTab data={custData} query={{}} />}
            {activeTab === 'supplier' && <SupplierPayableTab data={supplData} query={{}} />}
            {activeTab === 'stockval' && <StockValuationTab data={stockValData} query={{}} />}
          </div>
        )}
      </main>
    </div>
  );
}
