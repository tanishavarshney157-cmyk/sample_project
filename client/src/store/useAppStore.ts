import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { AuthUser, CurrencyCode, CurrencyRate } from '../types';

export interface ToastMessage {
  id: string;
  title: string;
  type: 'success' | 'error' | 'info';
}

interface AppState {
  user: AuthUser | null;
  accessToken: string | null;
  guestToken: string;
  currency: CurrencyCode;
  countryCode: string;
  currencyRates: Partial<Record<CurrencyCode, CurrencyRate>>;
  miniCartOpen: boolean;
  searchOpen: boolean;
  disable3D: boolean;
  toasts: ToastMessage[];
  setAuth: (user: AuthUser, token: string) => void;
  clearAuth: () => void;
  setCurrency: (currency: CurrencyCode) => void;
  setCountryCode: (countryCode: string) => void;
  setCurrencyRates: (rates: CurrencyRate[]) => void;
  setMiniCartOpen: (open: boolean) => void;
  setSearchOpen: (open: boolean) => void;
  setDisable3D: (disabled: boolean) => void;
  addToast: (title: string, type?: ToastMessage['type']) => void;
  removeToast: (id: string) => void;
}

function makeGuestToken(): string {
  return 'vst_guest_' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      guestToken: makeGuestToken(),
      currency: 'INR',
      countryCode: 'IN',
      currencyRates: {},
      miniCartOpen: false,
      searchOpen: false,
      disable3D: false,
      toasts: [],
      setAuth: (user, accessToken) => set({ user, accessToken }),
      clearAuth: () => set({ user: null, accessToken: null }),
      setCurrency: (currency) => set({ currency }),
      setCountryCode: (countryCode) => set({ countryCode }),
      setCurrencyRates: (rates) => {
        const map: Partial<Record<CurrencyCode, CurrencyRate>> = {};
        for (const r of rates) map[r.code] = r;
        set({ currencyRates: map });
      },
      setMiniCartOpen: (miniCartOpen) => set({ miniCartOpen }),
      setSearchOpen: (searchOpen) => set({ searchOpen }),
      setDisable3D: (disable3D) => set({ disable3D }),
      addToast: (title, type = 'success') => {
        const id = Math.random().toString(36).slice(2, 10);
        set((s) => ({ toasts: [...s.toasts.slice(-3), { id, title, type }] }));
        setTimeout(() => {
          set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
        }, 4200);
      },
      removeToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
    }),
    {
      name: 'vasta-store-v1',
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        guestToken: state.guestToken,
        currency: state.currency,
        countryCode: state.countryCode,
        disable3D: state.disable3D,
      }),
    }
  )
);
