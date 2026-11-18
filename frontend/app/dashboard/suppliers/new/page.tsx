'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { createSupplier } from '@/lib/api/suppliers';
import { ChevronLeft, Truck, Phone, MapPin, BadgeCheck, Loader2, AlertTriangle, CheckCircle2 } from 'lucide-react';

const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export default function NewSupplierPage() {
  const router = useRouter();
  const [form, setForm] = useState({ name: '', phone: '', gstin: '', address: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const gstinValid = form.gstin === '' || GSTIN_RE.test(form.gstin);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setForm(p => ({ ...p, [name]: name === 'gstin' ? value.toUpperCase() : value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gstinValid) return;
    setLoading(true); setError(null);
    try {
      await createSupplier({ name: form.name.trim(), phone: form.phone.trim(), gstin: form.gstin.trim() || undefined, address: form.address.trim() || undefined });
      router.push('/dashboard/suppliers');
    } catch (err: any) { setError(err?.response?.data?.message || 'Failed to create supplier.'); }
    finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 sm:px-6 pt-8">
        <button onClick={() => router.push('/dashboard/suppliers')}
          className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-orange-700 mb-6 transition-colors">
          <ChevronLeft className="w-4 h-4" /> Back to Suppliers
        </button>

        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-100 text-orange-700 flex items-center justify-center"><Truck className="w-5 h-5" /></div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">Add New Supplier</h1>
              <p className="text-slate-500 text-xs">Register a supplier for purchase tracking</p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {error && (
              <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />{error}
              </div>
            )}

            {/* Name */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Supplier Name <span className="text-red-500">*</span></label>
              <input type="text" name="name" required value={form.name} onChange={handleChange} placeholder="e.g. Sharma Traders"
                className="w-full px-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white" />
            </div>

            {/* Phone */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Phone Number <span className="text-red-500">*</span></label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input type="tel" name="phone" required value={form.phone} onChange={handleChange} placeholder="9876543210"
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white" />
              </div>
            </div>

            {/* Address */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">Address</label>
              <div className="relative">
                <MapPin className="absolute left-3.5 top-3 w-4 h-4 text-slate-400 pointer-events-none" />
                <textarea name="address" value={form.address} onChange={handleChange} rows={2} placeholder="Warehouse / office address"
                  className="w-full pl-10 pr-4 py-2.5 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white resize-none" />
              </div>
            </div>

            {/* GSTIN */}
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1.5">GSTIN <span className="text-slate-400 font-normal">(optional)</span></label>
              <div className="relative">
                <BadgeCheck className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                <input type="text" name="gstin" value={form.gstin} onChange={handleChange} maxLength={15} placeholder="22AAAAA0000A1Z5"
                  className={`w-full pl-10 pr-10 py-2.5 border rounded-xl text-sm font-mono tracking-widest focus:outline-none focus:ring-2 bg-white ${form.gstin && !gstinValid ? 'border-red-300 focus:ring-red-400' : 'border-slate-200 focus:ring-orange-500'}`} />
                {form.gstin && (
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2">
                    {gstinValid ? <CheckCircle2 className="w-4 h-4 text-emerald-500" /> : <AlertTriangle className="w-4 h-4 text-red-400" />}
                  </span>
                )}
              </div>
              {form.gstin && !gstinValid && <p className="mt-1 text-xs text-red-500">Invalid GSTIN format. Expected: 22AAAAA0000A1Z5</p>}
            </div>

            <div className="flex gap-3 pt-2">
              <button type="button" onClick={() => router.push('/dashboard/suppliers')}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 text-slate-700 font-semibold text-sm hover:bg-slate-50 transition">Cancel</button>
              <button type="submit" disabled={loading || (!!form.gstin && !gstinValid)}
                className="flex-1 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 disabled:bg-slate-300 text-white font-semibold text-sm flex items-center justify-center gap-2 transition">
                {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Truck className="w-4 h-4" />}
                {loading ? 'Saving…' : 'Add Supplier'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
