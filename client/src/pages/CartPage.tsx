import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { api } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import type { CartResponse } from '../types';
import { formatMoneyMinor } from '../utils/currency';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { PageMeta } from '../components/PageMeta';
import { ProductCard } from '../components/ProductCard';

export function CartPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const currency = useAppStore((s) => s.currency);
  const currencyRates = useAppStore((s) => s.currencyRates);
  const addToast = useAppStore((s) => s.addToast);
  const [coupon, setCoupon] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['cart'],
    queryFn: () => api.get<{ data: CartResponse }>('/cart'),
  });

  const cart = data?.data;

  const updateItem = useMutation({
    mutationFn: (payload: { variantId: string; quantity?: number; savedForLater?: boolean }) =>
      api.patch(`/cart/items/${payload.variantId}`, payload),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cart'] }),
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  const removeItem = useMutation({
    mutationFn: (variantId: string) => api.delete(`/cart/items/${variantId}`),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['cart'] }),
  });

  const applyCoupon = useMutation({
    mutationFn: (code?: string) => api.post('/cart/coupon', { code }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      addToast('Coupon applied', 'success');
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-10 md:px-10">
      <PageMeta title="Shopping Bag | VASTA" canonicalPath="/cart" noIndex />
      <Breadcrumbs items={[{ label: 'Shopping Bag' }]} />

      <h1 className="font-display text-4xl text-[#063D30]">Your VASTA Shopping Bag</h1>

      {isLoading ? (
        <div className="mt-8 h-64 animate-pulse bg-white" />
      ) : !cart || (cart.items.length === 0 && cart.savedForLater.length === 0) ? (
        <div className="mt-8 border border-[#063D30]/15 bg-white p-14 text-center">
          <ShoppingBag className="mx-auto h-10 w-10 text-[#C9A45C]" />
          <h2 className="mt-4 font-display text-3xl text-[#063D30]">Your Bag is Empty</h2>
          <p className="mt-2 text-xs text-[#10251E]/65">
            Discover timeless gold and diamond jewellery crafted for every occasion.
          </p>
          <Link
            to="/shop"
            className="mt-6 inline-block bg-[#063D30] px-7 py-3 text-xs uppercase tracking-[0.2em] text-white"
          >
            Explore Catalogue
          </Link>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {cart.items.map((item) => (
              <div
                key={item.variantId}
                className="flex flex-col gap-4 border border-[#063D30]/12 bg-white p-5 sm:flex-row"
              >
                <img src={item.image} alt={item.name} className="h-28 w-28 object-cover" />
                <div className="flex flex-1 flex-col justify-between">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <Link
                        to={`/product/${item.slug}`}
                        className="font-display text-2xl text-[#063D30] hover:underline"
                      >
                        {item.name}
                      </Link>
                      <p className="mt-0.5 text-xs text-[#10251E]/65">
                        SKU: {item.sku} • {item.purity} {item.metalColor}
                        {item.size ? ` • Size ${item.size}` : ''}
                      </p>
                    </div>
                    <span className="text-base font-semibold text-[#10251E]">
                      {formatMoneyMinor(item.lineTotalMinor, currency, currencyRates)}
                    </span>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#063D30]/10 pt-3">
                    <div className="inline-flex items-center border border-[#063D30]/20">
                      <button
                        type="button"
                        onClick={() =>
                          item.quantity > 1
                            ? updateItem.mutate({
                                variantId: item.variantId,
                                quantity: item.quantity - 1,
                              })
                            : removeItem.mutate(item.variantId)
                        }
                        className="px-3 py-1.5 text-xs"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="px-3 text-xs font-medium">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() =>
                          updateItem.mutate({
                            variantId: item.variantId,
                            quantity: item.quantity + 1,
                          })
                        }
                        className="px-3 py-1.5 text-xs"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="flex items-center gap-4 text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          updateItem.mutate({ variantId: item.variantId, savedForLater: true })
                        }
                        className="inline-flex items-center gap-1 text-[#063D30] hover:underline"
                      >
                        <Bookmark className="h-3.5 w-3.5" /> Save for Later
                      </button>
                      <button
                        type="button"
                        onClick={() => removeItem.mutate(item.variantId)}
                        className="inline-flex items-center gap-1 text-red-700 hover:underline"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}

            {cart.savedForLater.length > 0 && (
              <div className="pt-8">
                <h2 className="font-display text-2xl text-[#063D30]">
                  Saved for Later ({cart.savedForLater.length})
                </h2>
                <div className="mt-4 space-y-3">
                  {cart.savedForLater.map((item) => (
                    <div
                      key={item.variantId}
                      className="flex items-center justify-between border border-[#063D30]/12 bg-white p-4"
                    >
                      <div className="flex items-center gap-4">
                        <img src={item.image} alt={item.name} className="h-16 w-16 object-cover" />
                        <div>
                          <p className="font-display text-xl text-[#10251E]">{item.name}</p>
                          <p className="text-xs text-[#063D30]">
                            {formatMoneyMinor(item.unitPriceMinor, currency, currencyRates)}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateItem.mutate({ variantId: item.variantId, savedForLater: false })
                        }
                        className="border border-[#063D30] px-4 py-2 text-xs uppercase tracking-wider text-[#063D30]"
                      >
                        Move to Bag
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Order Summary */}
          <aside className="h-fit border border-[#C9A45C]/35 bg-white p-6 lg:col-span-4">
            <h2 className="font-display text-2xl text-[#063D30]">Order Summary</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (coupon.trim()) applyCoupon.mutate(coupon.trim());
              }}
              className="mt-4 flex gap-2"
            >
              <input
                type="text"
                value={coupon}
                onChange={(e) => setCoupon(e.target.value)}
                placeholder="Privilege code (VASTAROYAL5)"
                className="flex-1 border border-[#063D30]/20 px-3 py-2 text-xs uppercase"
              />
              <button
                type="submit"
                className="border border-[#063D30] px-4 py-2 text-xs uppercase tracking-wider text-[#063D30]"
              >
                Apply
              </button>
            </form>

            {cart.couponCode && (
              <div className="mt-3 flex items-center justify-between bg-[#FAF7EF] px-3 py-2 text-xs text-[#063D30]">
                <span>{cart.couponCode} applied</span>
                <button
                  type="button"
                  onClick={() => applyCoupon.mutate(undefined)}
                  className="underline"
                >
                  Remove
                </button>
              </div>
            )}

            <dl className="mt-6 space-y-2.5 text-xs text-[#10251E]/80">
              <div className="flex justify-between">
                <dt>Subtotal (pre-tax)</dt>
                <dd>{formatMoneyMinor(cart.summary.subtotalPreTaxMinor, currency, currencyRates)}</dd>
              </div>
              <div className="flex justify-between">
                <dt>Estimated GST (3%)</dt>
                <dd>{formatMoneyMinor(cart.summary.taxMinor, currency, currencyRates)}</dd>
              </div>
              {cart.summary.couponDiscountMinor > 0 && (
                <div className="flex justify-between text-[#063D30]">
                  <dt>Privilege Discount</dt>
                  <dd>
                    -{formatMoneyMinor(cart.summary.couponDiscountMinor, currency, currencyRates)}
                  </dd>
                </div>
              )}
              <div className="flex justify-between border-t border-[#063D30]/15 pt-3 text-base font-semibold text-[#063D30]">
                <dt>Estimated Total</dt>
                <dd>{formatMoneyMinor(cart.summary.estimatedTotalMinor, currency, currencyRates)}</dd>
              </div>
            </dl>

            <button
              type="button"
              disabled={cart.items.length === 0}
              onClick={() => navigate('/checkout')}
              className="mt-6 w-full bg-[#063D30] py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#FAF7EF] hover:bg-[#10251E] disabled:opacity-45"
            >
              Proceed to COD Checkout
            </button>
          </aside>
        </div>
      )}

      {cart?.recommendations && cart.recommendations.length > 0 && (
        <section className="mt-16 border-t border-[#063D30]/15 pt-12">
          <h2 className="font-display text-3xl text-[#063D30]">Recommended Complements</h2>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {cart.recommendations.map((p) => (
              <ProductCard key={p._id} product={p} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
