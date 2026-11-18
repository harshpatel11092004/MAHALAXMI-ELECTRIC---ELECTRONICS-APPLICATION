'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { createCustomer } from '@/lib/api/customers';
import {
  UserPlus,
  Phone,
  MapPin,
  BadgeCheck,
  IndianRupee,
  MessageCircle,
  Loader2,
  ChevronLeft,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';

const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

function InputField({
  label,
  hint,
  required,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <label className="block text-xs font-bold text-zinc-300 mb-1.5 uppercase tracking-wider">
        {label}
        {required && <span className="text-rose-400 ml-1">*</span>}
      </label>
      {children}
      {hint && <p className="mt-1 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}

export default function NewCustomerPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: '',
    phone: '',
    gstin: '',
    address: '',
    creditLimit: '',
    whatsappOptIn: false,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

    setLoading(true);
    setError(null);

    try {
      await createCustomer({
        name: form.name.trim(),
        phone: form.phone.trim(),
        gstin: form.gstin.trim() || undefined,
        address: form.address.trim() || undefined,
        creditLimit: form.creditLimit ? parseFloat(form.creditLimit) : undefined,
        whatsappOptIn: form.whatsappOptIn,
      });
      router.push('/dashboard/customers');
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
          'Failed to create customer. Please check the details and try again.',
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-16">
      <Navbar />

      <main className="max-w-2xl mx-auto px-4 sm:px-6 pt-8">
        {/* Back */}
        <button
          onClick={() => router.push('/dashboard/customers')}
          className="flex items-center gap-1.5 text-sm text-zinc-400 hover:text-white mb-6 transition-colors font-semibold"
        >
          <ChevronLeft className="w-4 h-4" />
          Back to Customers
        </button>

        {/* Card */}
        <div className="bg-zinc-900/80 border border-zinc-800 rounded-2xl shadow-2xl overflow-hidden">
          {/* Header */}
          <div className="px-6 py-5 border-b border-zinc-800 flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-white">
                Add New Customer
              </h1>
              <p className="text-zinc-400 text-xs">
                Register a customer for credit tracking, WhatsApp alerts, and purchase history
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="p-6 space-y-5">
            {/* Error */}
            {error && (
              <div className="flex items-start gap-2 bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm px-4 py-3 rounded-xl">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                {error}
              </div>
            )}

            {/* Name */}
            <InputField label="Full Name" required>
              <input
                type="text"
                name="name"
                required
                value={form.name}
                onChange={handleChange}
                placeholder="e.g. Ramesh Kumar"
                className="w-full px-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-blue-500 transition"
              />
            </InputField>

            {/* Phone */}
            <InputField
              label="Phone Number"
              required
              hint="Used as unique customer identifier. Must be 10–15 digits."
            >
              <div className="relative">
                <Phone className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none" />
                <input
                  type="tel"
                  name="phone"
                  required
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="9876543210"
                  className="w-full pl-10 pr-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm font-mono text-white placeholder-zinc-500 focus:outline-none focus:border-blue-500 transition"
                />
              </div>
            </InputField>

            {/* Address */}
            <InputField label="Address" hint="Optional — shop or home address">
              <div className="relative">
                <MapPin className="absolute left-3.5 top-3 w-4 h-4 text-zinc-500 pointer-events-none" />
                <textarea
                  name="address"
                  value={form.address}
                  onChange={handleChange}
                  rows={2}
                  placeholder="123, Main Street, City"
                  className="w-full pl-10 pr-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none focus:border-blue-500 transition resize-none"
                />
              </div>
            </InputField>

            {/* GSTIN */}
            <InputField
              label="GSTIN"
              hint="15-character GST Identification Number — required for B2B tax invoices"
            >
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
                  placeholder="22AAAAA0000A1Z5"
                  className={`w-full pl-10 pr-10 py-2.5 bg-zinc-950 border rounded-xl text-sm text-white placeholder-zinc-500 focus:outline-none font-mono tracking-widest ${
                    form.gstin && !gstinValid
                      ? 'border-rose-500 focus:border-rose-400'
                      : 'border-zinc-800 focus:border-blue-500'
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
              {form.gstin && !gstinValid && (
                <p className="mt-1 text-xs text-rose-400">
                  Invalid GSTIN format. Expected: 22AAAAA0000A1Z5
                </p>
              )}
            </InputField>

            {/* Credit Limit */}
            <InputField
              label="Credit Limit (₹)"
              hint="Optional — set a warning threshold for outstanding credit balances"
            >
              <div className="relative">
                <IndianRupee className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none" />
                <input
                  type="number"
                  name="creditLimit"
                  value={form.creditLimit}
                  onChange={handleChange}
                  min="0"
                  step="0.01"
                  placeholder="e.g. 5000"
                  className="w-full pl-10 pr-4 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-sm font-mono text-white placeholder-zinc-500 focus:outline-none focus:border-blue-500 transition"
                />
              </div>
            </InputField>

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
                    Consent to receive automated payment reminders on WhatsApp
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
                onClick={() => router.push('/dashboard/customers')}
                className="flex-1 py-2.5 rounded-xl border border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 font-semibold text-sm transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || (!!form.gstin && !gstinValid)}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 text-white font-bold text-sm flex items-center justify-center gap-2 transition shadow-lg shadow-blue-900/30 border border-blue-500/30"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                {loading ? 'Saving…' : 'Add Customer'}
              </button>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
