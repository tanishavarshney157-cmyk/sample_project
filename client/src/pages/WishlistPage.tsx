import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import type { Product } from '../types';
import { formatMoneyMinor } from '../utils/currency';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { PageMeta } from '../components/PageMeta';

export function WishlistPage() {
  const queryClient = useQueryClient();
  const user = useAppStore((s) => s.user);
  const currency = useAppStore((s) => s.currency);
  const currencyRates = useAppStore((s) => s.currencyRates);
  const addToast = useAppStore((s) => s.addToast);
  const setMiniCartOpen = useAppStore((s) => s.setMiniCartOpen);

  const { data, isLoading } = useQuery({
    queryKey: ['wishlist'],
    queryFn: () => api.get<{ data: Product[] }>('/wishlist'),
    enabled: Boolean(user),
  });

  const moveToCart = useMutation({
    mutationFn: (productId: string) => api.post(`/wishlist/move-to-cart/${productId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      addToast('Moved to shopping bag', 'success');
      setMiniCartOpen(true);
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  const removeWish = useMutation({
    mutationFn: (productId: string) => api.delete(`/wishlist/items/${productId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wishlist'] }),
  });

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-6 py-20 text-center">
        <PageMeta title="Wishlist | VASTA" noIndex />
        <Heart className="mx-auto h-10 w-10 text-[#C9A45C]" />
        <h1 className="mt-4 font-display text-4xl text-[#063D30]">Your Saved Wishlist</h1>
        <p className="mt-3 text-sm text-[#10251E]/75">
          Sign in to access your persistent VASTA wishlist across devices.
        </p>
        <Link
          to="/login"
          className="mt-6 inline-block bg-[#063D30] px-7 py-3 text-xs uppercase tracking-[0.2em] text-white"
        >
          Sign In to View Wishlist
        </Link>
      </div>
    );
  }

  const items = data?.data || [];

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-10 md:px-10">
      <PageMeta title="Wishlist | VASTA" canonicalPath="/wishlist" noIndex />
      <Breadcrumbs items={[{ label: 'Wishlist' }]} />
      <h1 className="font-display text-4xl text-[#063D30]">Your Curated Wishlist ({items.length})</h1>

      {isLoading ? (
        <div className="mt-8 h-64 animate-pulse bg-white" />
      ) : items.length === 0 ? (
        <div className="mt-8 border border-[#063D30]/15 bg-white p-12 text-center">
          <p className="font-display text-2xl text-[#063D30]">No saved pieces yet</p>
          <Link
            to="/shop"
            className="mt-5 inline-block bg-[#063D30] px-6 py-3 text-xs uppercase tracking-[0.18em] text-white"
          >
            Browse Jewellery
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {items.map((p) => (
            <div key={p._id} className="flex flex-col border border-[#063D30]/12 bg-white">
              <Link to={`/product/${p.slug}`} className="aspect-square overflow-hidden bg-[#10251E]/5">
                <img
                  src={p.images[0]?.url}
                  alt={p.name}
                  className="h-full w-full object-cover"
                />
              </Link>
              <div className="flex flex-1 flex-col justify-between p-4">
                <div>
                  <p className="text-[10px] uppercase tracking-[0.2em] text-[#C9A45C]">
                    {p.metalPurity} {p.metalType}
                  </p>
                  <Link to={`/product/${p.slug}`} className="mt-1 block font-display text-xl text-[#063D30]">
                    {p.name}
                  </Link>
                  <p className="mt-1 text-sm font-semibold text-[#10251E]">
                    {formatMoneyMinor(p.basePriceMinor, currency, currencyRates)}
                  </p>
                </div>
                <div className="mt-4 flex gap-2">
                  <button
                    type="button"
                    onClick={() => moveToCart.mutate(p._id)}
                    className="flex flex-1 items-center justify-center gap-1.5 bg-[#063D30] py-2.5 text-[11px] uppercase tracking-wider text-white"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" /> Move to Bag
                  </button>
                  <button
                    type="button"
                    onClick={() => removeWish.mutate(p._id)}
                    aria-label="Remove from wishlist"
                    className="border border-[#063D30]/20 px-3 text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
