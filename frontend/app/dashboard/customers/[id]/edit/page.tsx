'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { getCustomer, updateCustomer, type Customer } from '@/lib/api/customers';
import {
  ChevronLeft,
  Save,
  Loader2,
  AlertTriangle,
  CheckCircle2,
  Phone,
  MapPin,
  BadgeCheck,
  IndianRupee,
  MessageCircle,
  Pencil,
} from 'lucide-react';

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export default function EditCustomerPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();

  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const [form, setForm] = useState({
    name: '',
    phone: '',
    gstin: '',
    address: '',
    creditLimit: '',
    whatsappOptIn: false,
  });

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const data = await getCustomer(id);
        const c = data.customer;
        setCustomer(c);
        setForm({
          name: c.name,
          phone: c.phone,
          gstin: c.gstin || '',
          address: c.address || '',
          creditLimit: c.creditLimit != null ? String(c.creditLimit) : '',
          whatsappOptIn: c.whatsappOptIn || false,
        });
      } catch {
        setError('Customer account not found or failed to load.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  const gstinValid = form.gstin === '' || GSTIN_REGEX.test(form.gstin);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    const { name, value, type } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]:
        type === 'checkbox' ? (e.target as HTMLInputElement).checked : value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gstinValid) return;

    setSaving(true);
    setError(null);
    setSuccess(false);

    try {
      const data = await updateCustomer(id, {
        name: form.name.trim(),
        phone: form.phone.trim(),
        gstin: form.gstin.trim(),
        address: form.address.trim(),
        creditLimit: form.creditLimit ? parseFloat(form.creditLimit) : undefined,
        whatsappOptIn: form.whatsappOptIn,
      });
      setCustomer(data.customer);
      setSuccess(true);
      setTimeout(() => {
        router.push(`/dashboard/customers/${id}`);
      }, 1200);
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          'Failed to update customer account. Please try again.',
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-zinc-400">
        <Loader2 className="w-10 h-10 animate-spin text-blue-400" />
      </div>
    );
  }

  if (error && !customer) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-100">
        <Navbar />
        <main className="max-w-3xl mx-auto px-6 pt-16 text-center">
          <AlertTriangle className="w-12 h-12 text-rose-400 mx-auto mb-4" />
          <p className="text-zinc-300 font-semibold">{error}</p>
          <button
            onClick={() => router.push('/dashboard/customers')}
            className="mt-6 px-5 py-2.5 bg-blue-600 text-white text-xs font-bold rounded-xl"
          >
            Back to Customers
          </button>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-16">
      <Navbar />

      <main className="max-w-2xl mx-auto px-4 sm:px-6 pt-8">
        {/* Back */}
        <button
          onClick={() => router.push(`/dashboard/customers/${id}`)}
          className="flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white mb-6 transition-colors font-semibold"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Customer Details
        </button>

        <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="px-6 py-5 border-b border-zinc-800 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20">
              <Pencil className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">
                Edit Customer Account
              </h1>
              <p className="text-zinc-400 text-xs font-mono">
                Customer ID: {id}
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {error && (
              <div className="flex items-start gap-2 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm px-4 py-3 rounded-xl">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                {error}
              </div>
            )}

            {success && (
              <div className="flex items-center gap-2 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-sm px-4 py-3 rounded-xl">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                Customer details updated successfully! Redirecting…
              </div>
            )}

            {/* Name */}
            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1.5 uppercase tracking-wider">
                Full Name <span className="text-rose-400 ml-1">*</span>
              </label>
              <input
                type="text"
                name="name"
                required
                value={form.name}
                onChange={handleChange}
                className="w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500 transition"
              />
            </div>

            {/* Phone */}
            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1.5 uppercase tracking-wider">
                Phone Number <span className="text-rose-400 ml-1">*</span>
              </label>
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none" />
                <input
                  type="tel"
                  name="phone"
                  required
                  value={form.phone}
                  onChange={handleChange}
                  className="w-full pl-10 pr-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm font-mono text-white focus:outline-none focus:border-amber-500 transition"
                />
              </div>
            </div>

            {/* Address */}
            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1.5 uppercase tracking-wider">
                Address
              </label>
              <div className="relative">
                <MapPin className="absolute left-3.5 top-3 w-4 h-4 text-zinc-500 pointer-events-none" />
                <textarea
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  rows={2}
                  className="w-full pl-10 pr-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white focus:outline-none focus:border-amber-500 transition resize-none"
                />
              </div>
            </div>

            {/* GSTIN */}
            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1.5 uppercase tracking-wider">
                GSTIN
              </label>
              <div className="relative">
                <BadgeCheck className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none" />
                <input
                  type="text"
                  name="gstin"
                  value={form.gstin}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      gstin: e.target.value.toUpperCase(),
                    }))
                  }
                  maxLength={15}
                  className={`w-full pl-10 pr-10 py-2.5 bg-zinc-950 border rounded-xl text-sm text-white focus:outline-none font-mono tracking-widest ${
                    form.gstin && !gstinValid
                      ? 'border-rose-500 focus:border-rose-400'
                      : 'border-zinc-800 focus:border-amber-500'
                  }`}
                />
                {form.gstin && (
                  <span className="absolute right-3.5 top-1/2 -translate-y-1/2">
                    {gstinValid ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-400" />
                    )}
                  </span>
                )}
              </div>
            </div>

            {/* Credit Limit */}
            <div>
              <label className="block text-xs font-bold text-zinc-300 mb-1.5 uppercase tracking-wider">
                Credit Limit (₹)
              </label>
              <div className="relative">
                <IndianRupee className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none" />
                <input
                  type="number"
                  name="creditLimit"
                  value={form.creditLimit}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                  className="w-full pl-10 pr-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm font-mono text-white focus:outline-none focus:border-amber-500 transition"
                />
              </div>
            </div>

            {/* WhatsApp Opt-in */}
            <div className="flex items-center justify-between p-4 bg-zinc-950 border border-zinc-800 rounded-xl">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400">
                  <MessageCircle className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">
                    WhatsApp Opt-in
                  </p>
                  <p className="text-xs text-zinc-400">
                    Consent to receive payment reminders on WhatsApp
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  setForm((prev) => ({
                    ...prev,
                    whatsappOptIn: !prev.whatsappOptIn,
                  }))
                }
                className={`relative w-11 h-6 rounded-full transition-colors ${
                  form.whatsappOptIn ? 'bg-emerald-500' : 'bg-zinc-700'
                }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                    form.whatsappOptIn ? 'translate-x-5' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Submit */}
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => router.push(`/dashboard/customers/${id}`)}
                className="flex-1 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-semibold text-sm transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || (!!form.gstin && !gstinValid)}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 transition shadow-lg shadow-amber-900/30"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {saving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
