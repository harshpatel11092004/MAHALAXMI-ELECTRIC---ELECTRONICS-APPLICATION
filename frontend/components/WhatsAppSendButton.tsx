'use client';

import React, { useState } from 'react';
import { Send, CheckCircle2, AlertCircle, Loader2, RotateCw } from 'lucide-react';
import { sendWhatsAppInvoice, type WhatsappStatus } from '@/lib/api/billing';

interface WhatsAppSendButtonProps {
  invoiceId: string;
  currentStatus?: WhatsappStatus;
  phoneAvailable?: boolean;
  className?: string;
  onStatusChange?: (status: WhatsappStatus) => void;
}

export function WhatsAppSendButton({
  invoiceId,
  currentStatus = 'NOT_SENT',
  phoneAvailable = true,
  className = '',
  onStatusChange,
}: WhatsAppSendButtonProps) {
  const [status, setStatus] = useState<WhatsappStatus>(currentStatus);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null,
  );

  // If no phone on invoice, per specification the button is hidden
  if (!phoneAvailable) {
    return null;
  }

  const handleSend = async (force: boolean = false) => {
    setLoading(true);
    setFeedback(null);

    try {
      const res = await sendWhatsAppInvoice(invoiceId, force);
      const newStatus: WhatsappStatus = res.whatsappStatus || (res.success ? 'SENT' : 'FAILED');
      setStatus(newStatus);
      if (onStatusChange) onStatusChange(newStatus);

      if (res.success) {
        setFeedback({
          type: 'success',
          message: res.message || 'Invoice dispatched to WhatsApp!',
        });
      } else {
        setFeedback({
          type: 'error',
          message: res.message || 'Failed to dispatch WhatsApp message',
        });
      }
    } catch (err: any) {
      setStatus('FAILED');
      if (onStatusChange) onStatusChange('FAILED');
      setFeedback({
        type: 'error',
        message: err?.response?.data?.message || 'Error communicating with WhatsApp service',
      });
    } finally {
      setLoading(false);
    }
  };

  if (status === 'SENT') {
    return (
      <div className="flex items-center gap-1.5">
        <span
          className="inline-flex items-center gap-1.5 px-3 py-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold"
          title="Invoice already sent to customer's WhatsApp"
        >
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          Sent
        </span>
        <button
          onClick={() => handleSend(true)}
          disabled={loading}
          title="Resend invoice to WhatsApp"
          className="p-2 border border-slate-200 hover:border-slate-300 rounded-xl text-slate-500 hover:text-slate-800 transition disabled:opacity-50"
        >
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <RotateCw className="w-3.5 h-3.5" />
          )}
        </button>
      </div>
    );
  }

  return (
    <div className="relative inline-flex flex-col">
      <button
        onClick={() => handleSend(status === 'FAILED')}
        disabled={loading}
        className={`py-3 px-3.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer disabled:opacity-60 shadow-sm ${
          status === 'FAILED'
            ? 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100'
            : 'bg-emerald-600 hover:bg-emerald-700 text-white'
        } ${className}`}
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Sending…</span>
          </>
        ) : status === 'FAILED' ? (
          <>
            <AlertCircle className="w-4 h-4 text-rose-600" />
            <span>Failed — Retry</span>
          </>
        ) : (
          <>
            <Send className="w-4 h-4" />
            <span>📲 Send to WhatsApp</span>
          </>
        )}
      </button>

      {feedback && (
        <span
          className={`absolute -bottom-6 left-0 right-0 text-[10px] text-center font-medium truncate ${
            feedback.type === 'success' ? 'text-emerald-600' : 'text-rose-600'
          }`}
          title={feedback.message}
        >
          {feedback.message}
        </span>
      )}
    </div>
  );
}
export default WhatsAppSendButton;

