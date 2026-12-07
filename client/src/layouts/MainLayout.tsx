import { useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { api } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import type { CartResponse, CurrencyRate } from '../types';
import { Footer } from '../components/Footer';
import { MiniCartDrawer } from '../components/MiniCartDrawer';
import { Navbar } from '../components/Navbar';
import { SearchOverlay } from '../components/SearchOverlay';
import { ToastContainer } from '../components/ToastContainer';
import { WhatsAppConcierge } from '../components/WhatsAppConcierge';

export function MainLayout() {
  const user = useAppStore((s) => s.user);
  const setCurrencyRates = useAppStore((s) => s.setCurrencyRates);

  const { data: siteData } = useQuery({
    queryKey: ['site-content'],
    queryFn: () =>
      api.get<{
        data: {
          settings: {
            announcements?: { items?: string[]; enabled?: boolean };
            brand_info?: Record<string, unknown>;
          };
        };
      }>('/content/site'),
    staleTime: 60_000,
  });

  const { data: currenciesRes } = useQuery({
    queryKey: ['currencies'],
    queryFn: () => api.get<{ data: CurrencyRate[] }>('/currencies'),
    staleTime: 300_000,
  });

  useEffect(() => {
    if (currenciesRes?.data) {
      setCurrencyRates(currenciesRes.data);
    }
  }, [currenciesRes, setCurrencyRates]);

  const { data: cartData } = useQuery({
    queryKey: ['cart'],
    queryFn: () => api.get<{ data: CartResponse }>('/cart'),
  });

  const { data: wishlistData } = useQuery({
    queryKey: ['wishlist'],
    queryFn: () => api.get<{ data: unknown[] }>('/wishlist'),
    enabled: Boolean(user),
  });

  const announcements =
    siteData?.data?.settings?.announcements?.enabled !== false
      ? siteData?.data?.settings?.announcements?.items || []
      : [];

  const brandInfo = siteData?.data?.settings?.brand_info;

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF7EF] text-[#10251E]">
      <Navbar
        announcements={announcements}
        cartCount={cartData?.data?.summary?.itemCount ?? 0}
        wishlistCount={wishlistData?.data?.length ?? 0}
      />
      <main className="flex-1">
        <Outlet />
      </main>
      <Footer brandInfo={brandInfo} />
      <MiniCartDrawer />
      <SearchOverlay />
      <ToastContainer />
      <WhatsAppConcierge whatsappNumber={String(brandInfo?.whatsappNumber || '')} />
    </div>
  );
}
