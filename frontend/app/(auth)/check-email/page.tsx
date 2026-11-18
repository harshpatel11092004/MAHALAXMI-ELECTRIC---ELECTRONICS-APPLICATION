'use client';

import React, { useState, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Mail, CheckCircle2, Loader2, ArrowLeft, Send } from 'lucide-react';
import api from '@/lib/axios';

function CheckEmailContent() {
  const searchParams = useSearchParams();
  const email = searchParams.get('email') || '';

  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devUrl, setDevUrl] = useState<string | null>(null);

  const handleResend = async () => {
    if (!email) return;
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const res = await api.post('/auth/resend-verification', { email });
      setSuccess(true);
      if (res.data.verificationUrl) {
        setDevUrl(res.data.verificationUrl);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to resend verification email.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-card rounded-2xl p-8 shadow-2xl text-center">
      <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-brand-100 text-brand-700 mb-6 shadow-md shadow-brand-500/10">
        <Mail className="w-8 h-8" />
      </div>

      <h2 className="text-2xl font-bold text-slate-900 mb-2">Check Your Inbox</h2>
      <p className="text-slate-600 text-sm mb-6 leading-relaxed">
        We've sent an email verification link to{' '}
        <span className="font-semibold text-slate-900">{email || 'your email address'}</span>.
        Please click the link in the email to activate your account.
      </p>

      {success && (
        <div className="mb-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-center gap-2">
          <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
          Verification link resent successfully!
        </div>
      )}

      {devUrl && (
        <div className="mb-6 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs text-left">
          <p className="font-bold mb-1">💡 Local Dev Mode Active</p>
          <p className="text-amber-800 mb-2">Since default SMTP credentials are used, click below to verify immediately:</p>
          <a
            href={devUrl}
            className="inline-block w-full py-2 px-3 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg text-center transition"
          >
            Click Here to Verify Account Now
          </a>
        </div>
      )}

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs">
          {error}
        </div>
      )}

      <div className="space-y-3">
        {email && (
          <button
            onClick={handleResend}
            disabled={loading}
            className="w-full py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 font-semibold rounded-xl text-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            {loading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4 text-slate-600" />
            )}
            <span>Resend Verification Email</span>
          </button>
        )}

        <Link
          href="/login"
          className="w-full py-3 px-4 bg-gradient-to-r from-brand-700 to-brand-600 hover:from-brand-800 hover:to-brand-700 text-white font-semibold rounded-xl text-sm flex items-center justify-center gap-2 shadow-md shadow-brand-700/20 transition-all"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Login</span>
        </Link>
      </div>
    </div>
  );
}

export default function CheckEmailPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-gradient-to-br from-brand-900 via-brand-800 to-slate-900">
      <div className="w-full max-w-md relative z-10">
        <Suspense fallback={
          <div className="glass-card rounded-2xl p-8 text-center text-slate-600">
            <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-brand-600" />
            Loading...
          </div>
        }>
          <CheckEmailContent />
        </Suspense>
      </div>
    </div>
  );
}
