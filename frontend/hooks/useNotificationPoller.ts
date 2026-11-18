'use client';

import { useEffect, useCallback } from 'react';
import { useAuthStore } from '@/lib/auth';
import { useNotificationStore } from '@/lib/notificationStore';
import { getNotificationsSummary } from '@/lib/api/notifications';

export function useNotificationPoller() {
  const { user } = useAuthStore();
  const { setSummary, setLoading } = useNotificationStore();

  const fetchSummary = useCallback(async () => {
    if (!user) return;
    try {
      const summary = await getNotificationsSummary();
      setSummary(summary);
    } catch (err) {
      console.error('Failed to fetch notifications summary', err);
    }
  }, [user, setSummary]);

  useEffect(() => {
    if (!user) return;

    setLoading(true);
    fetchSummary();

    const interval = setInterval(() => {
      fetchSummary();
    }, 60000); // Poll every 60 seconds

    return () => clearInterval(interval);
  }, [user, fetchSummary, setLoading]);
}
