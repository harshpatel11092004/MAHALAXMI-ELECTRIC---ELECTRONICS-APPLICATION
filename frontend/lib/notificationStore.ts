import { create } from 'zustand';
import { NotificationSummary } from './api/notifications';

interface NotificationStore {
  summary: NotificationSummary | null;
  isOpen: boolean;
  lastFetched: number | null;
  loading: boolean;
  setSummary: (s: NotificationSummary) => void;
  setLoading: (loading: boolean) => void;
  togglePanel: () => void;
  closePanel: () => void;
}

export const useNotificationStore = create<NotificationStore>((set) => ({
  summary: null,
  isOpen: false,
  lastFetched: null,
  loading: false,
  setSummary: (summary) => set({ summary, lastFetched: Date.now(), loading: false }),
  setLoading: (loading) => set({ loading }),
  togglePanel: () => set((state) => ({ isOpen: !state.isOpen })),
  closePanel: () => set({ isOpen: false }),
}));
