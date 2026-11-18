'use client';

import React from 'react';
import { Bell } from 'lucide-react';
import { useNotificationStore } from '@/lib/notificationStore';

export const NotificationBell: React.FC = () => {
  const { summary, togglePanel, isOpen } = useNotificationStore();
  const totalCount = summary?.totalCount || 0;

  return (
    <div className="relative">
      <button
        onClick={togglePanel}
        aria-label="View Notifications"
        className={`relative p-2.5 rounded-xl border transition-all duration-150 active:scale-95 cursor-pointer ${
          isOpen
            ? 'bg-brand-50 border-brand-300 text-brand-700'
            : 'bg-white hover:bg-slate-100/80 border-slate-200/80 text-slate-600 hover:text-slate-900 shadow-sm'
        }`}
      >
        <Bell className="w-4 h-4" />

        {totalCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-5 w-5 items-center justify-center">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75" />
            <span className="relative inline-flex items-center justify-center rounded-full h-5 w-5 bg-rose-600 text-[10px] font-extrabold text-white shadow-sm px-1">
              {totalCount > 99 ? '99+' : totalCount}
            </span>
          </span>
        )}
      </button>
    </div>
  );
};
