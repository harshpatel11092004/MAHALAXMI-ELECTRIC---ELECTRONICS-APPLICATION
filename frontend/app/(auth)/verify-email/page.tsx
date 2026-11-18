'use client';

import React, { useEffect, useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckCircle2, XCircle, Loader2, ArrowRight } from 'lucide-react';
import api from '@/lib/axios';

function VerifyEmailContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('token');

  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Missing verification token');
      return;
    }

    const verify = async () => {
      try {
        const response = await api.get(`/auth/verify-email?token=${token}`);
        setStatus('success');
        setMessage(response.data.message || 'Email verified successfully!');

        setTimeout(() => {
          router.push('/login?verified=true');
        }, 3000);
      } catch (err: any) {
        setStatus('error');
        setMessage(err.response?.data?.message || 'Invalid or expired verification token.');
      }
    };

    verify();
  }, [token, router]);

  return (
    <div className="glass-card rounded-2xl p-8 shadow-2xl text-center">
      {status === 'loading' && (
        <div className="py-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-brand-100 text-brand-700 mb-6 animate-pulse">
            <Loader2 className="w-8 h-8 animate-spin" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Verifying Your Email</h2>
          <p className="text-slate-600 text-sm">Please wait while we activate your account...</p>
        </div>
      )}

      {status === 'success' && (
        <div className="py-4">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-700 mb-6">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Email Verified!</h2>
          <p className="text-slate-600 text-sm mb-6">{message}</p>
          <p className="text-xs text-brand-600 font-medium mb-6 animate-pulse">
            Redirecting to login page in 3 seconds...
          </p>
          <Link
            href="/login?verified=true"
            className="w-full py-3 px-4 bg-gradient-to-r from-brand-700 to-brand-600 hover:from-brand-800 hover:to-brand-700 text-white font-semibold rounded-xl text-sm inline-flex items-center justify-center gap-2 shadow-md"
          >
            <span>Continue to Sign In</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      {status === 'error' && (
        <div className="py-4">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-red-100 text-red-700 mb-6">
            <XCircle className="w-8 h-8" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Verification Failed</h2>
          <p className="text-slate-600 text-sm mb-6">{message}</p>
          <Link
            href="/login"
            className="w-full py-3 px-4 bg-gradient-to-r from-brand-700 to-brand-600 hover:from-brand-800 hover:to-brand-700 text-white font-semibold rounded-xl text-sm inline-flex items-center justify-center gap-2 shadow-md"
          >
            <span>Return to Login</span>
          </Link>
        </div>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-gradient-to-br from-brand-900 via-brand-800 to-slate-900">
      <div className="w-full max-w-md relative z-10">
        <Suspense fallback={
          <div className="glass-card rounded-2xl p-8 text-center text-slate-600">
            <Loader2 className="w-8 h-8 animate-spin mx-auto mb-2 text-brand-600" />
            Verifying Token...
          </div>
        }>
          <VerifyEmailContent />
        </Suspense>
      </div>
    </div>
  );
}
