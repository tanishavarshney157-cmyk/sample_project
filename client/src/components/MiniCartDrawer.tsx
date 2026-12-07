import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { api } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import type { CartResponse } from '../types';
import { formatMoneyMinor } from '../utils/currency';

export function MiniCartDrawer() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const open = useAppStore((s) => s.miniCartOpen);
  const setOpen = useAppStore((s) => s.setMiniCartOpen);
  const currency = useAppStore((s) => s.currency);
  const currencyRates = useAppStore((s) => s.currencyRates);
  const addToast = useAppStore((s) => s.addToast);
  const [couponInput, setCouponInput] = useState('');

  const { data } = useQuery({
    queryKey: ['cart'],
    queryFn: () => api.get<{ data: CartResponse }>('/cart'),
    enabled: open,
  });

  const cart = data?.data;

  const updateQty = useMutation({
    mutationFn: ({ variantId, quantity }: { variantId: string; quantity: number }) =>
      api.patch(`/cart/items/${variantId}`, { quantity }),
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
      addToast('Coupon updated', 'success');
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[80] flex justify-end">
      <div
        className="fixed inset-0 bg-[#10251E]/60 backdrop-blur-xs"
        onClick={() => setOpen(false)}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-[#FAF7EF] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#063D30]/15 bg-[#063D30] px-6 py-4 text-[#FAF7EF]">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-4.5 w-4.5 text-[#C9A45C]" />
            <h2 className="font-display text-xl tracking-wide">
              Your VASTA Bag ({cart?.summary.itemCount ?? 0})
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label="Close bag drawer"
            className="p-1 text-[#E8D5AD] hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {!cart || cart.items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <ShoppingBag className="h-10 w-10 text-[#C9A45C]/60" />
              <p className="mt-4 font-display text-2xl text-[#063D30]">Your Bag is Empty</p>
              <p className="mt-2 text-xs text-[#10251E]/65">
                Explore our gold, diamond, and bridal ateliers to curate your selection.
              </p>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate('/shop');
                }}
                className="mt-6 bg-[#063D30] px-6 py-3 text-xs uppercase tracking-[0.18em] text-[#FAF7EF] hover:bg-[#10251E]"
              >
                Explore Catalogue
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {cart.items.map((item) => (
                <div
                  key={item.variantId}
                  className="flex gap-4 border border-[#063D30]/12 bg-white p-3.5"
                >
                  <img
                    src={item.image}
                    alt={item.name}
                    className="h-20 w-20 shrink-0 object-cover bg-[#FAF7EF]"
                  />
                  <div className="flex flex-1 flex-col justify-between">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          to={`/product/${item.slug}`}
                          onClick={() => setOpen(false)}
                          className="font-display text-lg font-medium text-[#10251E] hover:text-[#063D30]"
                        >
                          {item.name}
                        </Link>
                        <p className="text-[11px] text-[#10251E]/60">
                          {item.purity} {item.metalColor}
                          {item.size ? ` • Size ${item.size}` : ''}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeItem.mutate(item.variantId)}
                        aria-label="Remove item"
                        className="text-[#10251E]/40 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                    <div className="mt-2 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#063D30]/20">
                        <button
                          type="button"
                          onClick={() =>
                            item.quantity > 1
                              ? updateQty.mutate({
                                  variantId: item.variantId,
                                  quantity: item.quantity - 1,
                                })
                              : removeItem.mutate(item.variantId)
                          }
                          className="px-2 py-1 text-[#063D30]"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="px-2.5 text-xs font-medium">{item.quantity}</span>
                        <button
                          type="button"
                          onClick={() =>
                            updateQty.mutate({
                              variantId: item.variantId,
                              quantity: item.quantity + 1,
                            })
                          }
                          className="px-2 py-1 text-[#063D30]"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <span className="text-sm font-semibold text-[#063D30]">
                        {formatMoneyMinor(item.lineTotalMinor, currency, currencyRates)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {cart && cart.items.length > 0 && (
          <div className="border-t border-[#063D30]/15 bg-white p-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (couponInput.trim()) applyCoupon.mutate(couponInput.trim());
              }}
              className="mb-4 flex gap-2"
            >
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder="Privilege code (e.g. VASTAROYAL5)"
                className="flex-1 border border-[#063D30]/20 px-3 py-2 text-xs uppercase focus:outline-none"
              />
              <button
                type="submit"
                className="border border-[#063D30] px-4 py-2 text-[11px] uppercase tracking-wider text-[#063D30] hover:bg-[#063D30] hover:text-white"
              >
                Apply
              </button>
            </form>

            {cart.couponCode && (
              <div className="mb-3 flex items-center justify-between bg-[#FAF7EF] px-3 py-1.5 text-xs text-[#063D30]">
                <span>Code {cart.couponCode} applied</span>
                <button
                  type="button"
                  onClick={() => applyCoupon.mutate(undefined)}
                  className="text-[11px] underline"
                >
                  Remove
                </button>
              </div>
            )}

            <div className="space-y-1.5 text-xs text-[#10251E]/80">
              <div className="flex justify-between">
                <span>Subtotal (incl. tax)</span>
                <span>
                  {formatMoneyMinor(
                    cart.summary.subtotalPreTaxMinor + cart.summary.taxMinor,
                    currency,
                    currencyRates
                  )}
                </span>
              </div>
              {cart.summary.couponDiscountMinor > 0 && (
                <div className="flex justify-between text-[#063D30]">
                  <span>Privilege Discount</span>
                  <span>
                    -{formatMoneyMinor(cart.summary.couponDiscountMinor, currency, currencyRates)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-[#063D30]/15 pt-2 text-sm font-semibold text-[#063D30]">
                <span>Estimated Total</span>
                <span>{formatMoneyMinor(cart.summary.estimatedTotalMinor, currency, currencyRates)}</span>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate('/cart');
                }}
                className="border border-[#063D30] py-3 text-[11px] font-medium uppercase tracking-[0.16em] text-[#063D30] hover:bg-[#FAF7EF]"
              >
                View Bag
              </button>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  navigate('/checkout');
                }}
                className="bg-[#063D30] py-3 text-[11px] font-medium uppercase tracking-[0.16em] text-[#FAF7EF] hover:bg-[#10251E]"
              >
                Checkout (COD)
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
