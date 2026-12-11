import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Globe, ShieldCheck, Truck } from 'lucide-react';
import { api } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import type { CartResponse, OrderRecord } from '../types';
import { formatMoneyMinor } from '../utils/currency';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { PageMeta } from '../components/PageMeta';

const COUNTRIES = [
  { code: 'IN', name: 'India' },
  { code: 'AE', name: 'United Arab Emirates' },
  { code: 'US', name: 'United States' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'SG', name: 'Singapore' },
  { code: 'DE', name: 'Germany' },
  { code: 'FR', name: 'France' },
  { code: 'CA', name: 'Canada' },
  { code: 'AU', name: 'Australia' },
];

export function CheckoutPage() {
  const queryClient = useQueryClient();
  const user = useAppStore((s) => s.user);
  const currency = useAppStore((s) => s.currency);
  const currencyRates = useAppStore((s) => s.currencyRates);
  const addToast = useAppStore((s) => s.addToast);

  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const idempotencyKey = useMemo(
    () => `vst_idem_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
    []
  );

  const [customerInfo, setCustomerInfo] = useState({
    name: user?.name || '',
    email: user?.email?.includes('@phone.vasta.local') ? '' : user?.email || '',
    phone: user?.phone || '',
  });

  const [shippingAddress, setShippingAddress] = useState({
    recipientName: user?.name || '',
    phone: user?.phone || '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postalCode: '',
    countryCode: 'IN',
    countryName: 'India',
  });

  const [quote, setQuote] = useState<{
    serviceable: boolean;
    codEligible: boolean;
    reason?: string;
    zoneName?: string;
    isInternational: boolean;
    shippingMinor: number;
    codFeeMinor: number;
    estimatedDeliveryText: string;
  } | null>(null);

  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  const { data: cartRes } = useQuery({
    queryKey: ['cart'],
    queryFn: () => api.get<{ data: CartResponse }>('/cart'),
  });

  const { data: addressesRes } = useQuery({
    queryKey: ['addresses'],
    queryFn: () =>
      api.get<{
        data: {
          _id: string;
          label: string;
          recipientName: string;
          phone: string;
          line1: string;
          line2?: string;
          city: string;
          state: string;
          postalCode: string;
          countryCode: string;
          countryName: string;
        }[];
      }>('/users/addresses'),
    enabled: Boolean(user),
  });

  const cart = cartRes?.data;

  const checkShipping = useMutation({
    mutationFn: () =>
      api.post<{ data: typeof quote }>('/shipping/quote', {
        countryCode: shippingAddress.countryCode,
        postalCode: shippingAddress.postalCode,
        subtotalMinor: cart?.summary.estimatedTotalMinor ?? 0,
      }),
    onSuccess: (res) => {
      setQuote(res.data);
      setStep(3);
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  const placeOrder = useMutation({
    mutationFn: () =>
      api.post<{ data: OrderRecord }>('/orders', {
        idempotencyKey,
        customerInfo,
        shippingAddress,
        items: (cart?.items || []).map((i) => ({
          productId: i.productId,
          variantId: i.variantId,
          quantity: i.quantity,
        })),
        couponCode: cart?.couponCode,
        displayCurrency: currency,
      }),
    onSuccess: (res) => {
      setConfirmedOrder(res.data);
      setStep(6);
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      addToast(`Order ${res.data.orderNumber} placed successfully`, 'success');
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  if (step === 6 && confirmedOrder) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-14">
        <PageMeta title="Order Confirmed | VASTA" noIndex />
        <div className="border border-[#C9A45C]/40 bg-white p-8 text-center md:p-12">
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#063D30]" />
          <p className="mt-3 text-[11px] uppercase tracking-[0.25em] text-[#C9A45C]">
            Order Reference: {confirmedOrder.orderNumber}
          </p>
          <h1 className="mt-2 font-display text-4xl text-[#063D30]">
            Thank You, {confirmedOrder.customerInfo.name}
          </h1>
          <p className="mt-3 text-sm text-[#10251E]/75">
            {confirmedOrder.verificationRequired
              ? 'Your high-value or regional COD order has been placed and queued for concierge verification.'
              : 'Your Cash on Delivery order has been confirmed and inventory reserved.'}
          </p>

          <div className="mt-8 border-t border-b border-[#063D30]/15 py-5 text-left text-xs space-y-2">
            <div className="flex justify-between">
              <span>Invoice Number</span>
              <span className="font-medium">{confirmedOrder.invoiceNumber}</span>
            </div>
            <div className="flex justify-between">
              <span>Fulfilment Status</span>
              <span className="uppercase">{confirmedOrder.orderStatus.replace(/_/g, ' ')}</span>
            </div>
            <div className="flex justify-between">
              <span>Payment Method</span>
              <span>Cash on Delivery ({confirmedOrder.paymentStatus})</span>
            </div>
            <div className="flex justify-between text-sm font-semibold text-[#063D30]">
              <span>Grand Total</span>
              <span>
                {formatMoneyMinor(
                  confirmedOrder.pricingSummary.grandTotalMinor,
                  currency,
                  currencyRates
                )}
              </span>
            </div>
          </div>

          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <Link
              to={`/track-order?orderNumber=${confirmedOrder.orderNumber}`}
              className="bg-[#063D30] px-6 py-3 text-xs uppercase tracking-[0.18em] text-white"
            >
              Track This Order
            </Link>
            <Link
              to="/shop"
              className="border border-[#063D30] px-6 py-3 text-xs uppercase tracking-[0.18em] text-[#063D30]"
            >
              Continue Shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-2xl px-6 py-20 text-center">
        <PageMeta title="Checkout | VASTA" noIndex />
        <h1 className="font-display text-4xl text-[#063D30]">Your Bag is Empty</h1>
        <p className="mt-2 text-sm text-[#10251E]/70">
          Add jewellery pieces to your shopping bag before proceeding to checkout.
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-block bg-[#063D30] px-7 py-3 text-xs uppercase tracking-[0.2em] text-white"
        >
          Browse Catalogue
        </Link>
      </div>
    );
  }

  const grandTotalMinor =
    cart.summary.estimatedTotalMinor + (quote?.shippingMinor || 0) + (quote?.codFeeMinor || 0);

  return (
    <div className="mx-auto max-w-[1300px] px-6 py-10 md:px-10">
      <PageMeta title="Secure COD Checkout | VASTA" canonicalPath="/checkout" noIndex />
      <Breadcrumbs items={[{ label: 'Bag', to: '/cart' }, { label: 'Checkout' }]} />

      <h1 className="font-display text-4xl text-[#063D30]">VASTA Secure Checkout</h1>

      {/* 6-step Progress Indicator */}
      <div className="mt-6 grid grid-cols-3 gap-2 border-b border-[#063D30]/15 pb-5 text-[11px] uppercase tracking-wider sm:grid-cols-6">
        {[
          '1. Customer',
          '2. Address',
          '3. Delivery',
          '4. Review',
          '5. Payment',
          '6. Confirmed',
        ].map((label, idx) => {
          const sNum = idx + 1;
          return (
            <div
              key={label}
              className={`border-b-2 pb-2 ${
                step === sNum
                  ? 'border-[#C9A45C] font-semibold text-[#063D30]'
                  : step > sNum
                    ? 'border-[#063D30] text-[#063D30]'
                    : 'border-transparent text-[#10251E]/40'
              }`}
            >
              {label}
            </div>
          );
        })}
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="border border-[#063D30]/15 bg-white p-6 md:p-8 lg:col-span-8">
          {/* Step 1: Customer Information */}
          {step === 1 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setStep(2);
              }}
              className="space-y-4"
            >
              <h2 className="font-display text-3xl text-[#063D30]">Step 1: Customer Information</h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider">Full Name *</label>
                  <input
                    required
                    type="text"
                    value={customerInfo.name}
                    onChange={(e) => setCustomerInfo({ ...customerInfo, name: e.target.value })}
                    className="mt-1.5 w-full border border-[#063D30]/20 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider">Email Address *</label>
                  <input
                    required
                    type="email"
                    value={customerInfo.email}
                    onChange={(e) => setCustomerInfo({ ...customerInfo, email: e.target.value })}
                    className="mt-1.5 w-full border border-[#063D30]/20 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] uppercase tracking-wider">
                    Mobile Phone (for Delivery Verification) *
                  </label>
                  <input
                    required
                    type="tel"
                    value={customerInfo.phone}
                    onChange={(e) => setCustomerInfo({ ...customerInfo, phone: e.target.value })}
                    placeholder="+91 98XXXXXXXX"
                    className="mt-1.5 w-full border border-[#063D30]/20 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="bg-[#063D30] px-7 py-3 text-xs uppercase tracking-[0.18em] text-white"
              >
                Continue to Shipping Address
              </button>
            </form>
          )}

          {/* Step 2: Shipping Address */}
          {step === 2 && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                checkShipping.mutate();
              }}
              className="space-y-4"
            >
              <h2 className="font-display text-3xl text-[#063D30]">Step 2: Shipping Address</h2>

              {addressesRes?.data && addressesRes.data.length > 0 && (
                <div className="space-y-2 border-b border-[#063D30]/10 pb-4">
                  <p className="text-xs uppercase tracking-wider text-[#C9A45C]">Saved Addresses</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {addressesRes.data.map((addr) => (
                      <button
                        key={addr._id}
                        type="button"
                        onClick={() =>
                          setShippingAddress({
                            recipientName: addr.recipientName,
                            phone: addr.phone,
                            line1: addr.line1,
                            line2: addr.line2 || '',
                            city: addr.city,
                            state: addr.state,
                            postalCode: addr.postalCode,
                            countryCode: addr.countryCode,
                            countryName: addr.countryName,
                          })
                        }
                        className="border border-[#063D30]/20 p-3 text-left text-xs hover:border-[#C9A45C]"
                      >
                        <p className="font-semibold text-[#063D30]">{addr.label} — {addr.recipientName}</p>
                        <p>{addr.line1}, {addr.city}, {addr.postalCode}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] uppercase tracking-wider">Recipient Name *</label>
                  <input
                    required
                    type="text"
                    value={shippingAddress.recipientName}
                    onChange={(e) =>
                      setShippingAddress({ ...shippingAddress, recipientName: e.target.value })
                    }
                    className="mt-1 w-full border border-[#063D30]/20 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider">Recipient Phone *</label>
                  <input
                    required
                    type="tel"
                    value={shippingAddress.phone}
                    onChange={(e) =>
                      setShippingAddress({ ...shippingAddress, phone: e.target.value })
                    }
                    className="mt-1 w-full border border-[#063D30]/20 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider">Country *</label>
                  <select
                    value={shippingAddress.countryCode}
                    onChange={(e) => {
                      const found = COUNTRIES.find((c) => c.code === e.target.value);
                      setShippingAddress({
                        ...shippingAddress,
                        countryCode: e.target.value,
                        countryName: found?.name || e.target.value,
                      });
                    }}
                    className="mt-1 w-full border border-[#063D30]/20 px-3 py-2 text-sm"
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider">Postal / PIN Code *</label>
                  <input
                    required
                    type="text"
                    value={shippingAddress.postalCode}
                    onChange={(e) =>
                      setShippingAddress({ ...shippingAddress, postalCode: e.target.value })
                    }
                    className="mt-1 w-full border border-[#063D30]/20 px-3 py-2 text-sm"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] uppercase tracking-wider">Address Line 1 *</label>
                  <input
                    required
                    type="text"
                    value={shippingAddress.line1}
                    onChange={(e) =>
                      setShippingAddress({ ...shippingAddress, line1: e.target.value })
                    }
                    className="mt-1 w-full border border-[#063D30]/20 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider">City *</label>
                  <input
                    required
                    type="text"
                    value={shippingAddress.city}
                    onChange={(e) =>
                      setShippingAddress({ ...shippingAddress, city: e.target.value })
                    }
                    className="mt-1 w-full border border-[#063D30]/20 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] uppercase tracking-wider">State / Province *</label>
                  <input
                    required
                    type="text"
                    value={shippingAddress.state}
                    onChange={(e) =>
                      setShippingAddress({ ...shippingAddress, state: e.target.value })
                    }
                    className="mt-1 w-full border border-[#063D30]/20 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="border border-[#063D30]/30 px-5 py-3 text-xs uppercase tracking-wider"
                >
                  Back
                </button>
                <button
                  type="submit"
                  disabled={checkShipping.isPending}
                  className="bg-[#063D30] px-7 py-3 text-xs uppercase tracking-[0.18em] text-white"
                >
                  {checkShipping.isPending ? 'Checking Serviceability...' : 'Check Delivery Availability'}
                </button>
              </div>
            </form>
          )}

          {/* Step 3: Delivery Availability */}
          {step === 3 && quote && (
            <div className="space-y-5">
              <h2 className="font-display text-3xl text-[#063D30]">
                Step 3: Delivery Availability &amp; COD Verification
              </h2>
              {quote.serviceable && quote.codEligible ? (
                <div className="border border-[#063D30]/20 bg-[#FAF7EF] p-5 text-sm">
                  <p className="flex items-center gap-2 font-semibold text-[#063D30]">
                    <Truck className="h-5 w-5 text-[#C9A45C]" />
                    Zone Confirmed: {quote.zoneName}
                  </p>
                  <p className="mt-2 text-xs text-[#10251E]/80">
                    Estimated Delivery: <strong>{quote.estimatedDeliveryText}</strong>
                  </p>
                  <p className="mt-1 text-xs text-[#10251E]/80">
                    Cash on Delivery is <strong>eligible</strong> for this destination and order value.
                  </p>
                  <div className="mt-5 flex gap-3">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="border border-[#063D30]/30 px-5 py-2.5 text-xs uppercase tracking-wider"
                    >
                      Edit Address
                    </button>
                    <button
                      type="button"
                      onClick={() => setStep(4)}
                      className="bg-[#063D30] px-7 py-2.5 text-xs uppercase tracking-[0.18em] text-white"
                    >
                      Proceed to Order Review
                    </button>
                  </div>
                </div>
              ) : (
                <div className="border border-amber-700/30 bg-amber-50 p-6 text-sm">
                  <p className="flex items-center gap-2 font-semibold text-amber-900">
                    <Globe className="h-5 w-5" />
                    Direct COD Checkout Unavailable for {shippingAddress.countryName}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-amber-900/85">
                    {quote.reason ||
                      'We only accept Cash on Delivery orders in explicitly configured serviceable zones.'}
                  </p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => setStep(2)}
                      className="border border-[#063D30]/30 bg-white px-5 py-2.5 text-xs uppercase tracking-wider"
                    >
                      Change Address
                    </button>
                    <Link
                      to={`/contact?type=international&country=${shippingAddress.countryCode}`}
                      className="bg-[#063D30] px-6 py-2.5 text-xs uppercase tracking-[0.18em] text-white"
                    >
                      Submit International Concierge Enquiry
                    </Link>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 4: Order Review */}
          {step === 4 && (
            <div className="space-y-5">
              <h2 className="font-display text-3xl text-[#063D30]">Step 4: Order Review</h2>
              <div className="divide-y divide-[#063D30]/10 border border-[#063D30]/15">
                {cart.items.map((item) => (
                  <div key={item.variantId} className="flex items-center justify-between p-4 text-xs">
                    <div>
                      <p className="font-display text-lg text-[#063D30]">{item.name}</p>
                      <p className="text-[#10251E]/65">
                        Qty: {item.quantity} • {item.purity} {item.metalColor}
                        {item.size ? ` • Size ${item.size}` : ''}
                      </p>
                    </div>
                    <span className="font-semibold">
                      {formatMoneyMinor(item.lineTotalMinor, currency, currencyRates)}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep(3)}
                  className="border border-[#063D30]/30 px-5 py-2.5 text-xs uppercase tracking-wider"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(5)}
                  className="bg-[#063D30] px-7 py-2.5 text-xs uppercase tracking-[0.18em] text-white"
                >
                  Continue to Payment Method
                </button>
              </div>
            </div>
          )}

          {/* Step 5: Payment Method (Cash on Delivery Only) */}
          {step === 5 && (
            <div className="space-y-5">
              <h2 className="font-display text-3xl text-[#063D30]">Step 5: Payment Method</h2>
              <div className="border-2 border-[#063D30] bg-[#FAF7EF] p-5">
                <div className="flex items-center justify-between">
                  <span className="font-display text-2xl text-[#063D30]">
                    Cash on Delivery (COD)
                  </span>
                  <ShieldCheck className="h-5 w-5 text-[#C9A45C]" />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-[#10251E]/80">
                  Pay upon insured delivery inspection. Orders exceeding ₹2,00,000 or international
                  COD shipments undergo manual concierge confirmation before dispatch. No online
                  payment gateway charges apply.
                </p>
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="border border-[#063D30]/30 px-5 py-3 text-xs uppercase tracking-wider"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={placeOrder.isPending}
                  onClick={() => placeOrder.mutate()}
                  className="bg-[#063D30] px-8 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#FAF7EF] hover:bg-[#10251E] disabled:opacity-50"
                >
                  {placeOrder.isPending ? 'Confirming Order...' : 'Place COD Order'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Summary Sidebar */}
        <aside className="h-fit border border-[#C9A45C]/35 bg-white p-6 lg:col-span-4">
          <h3 className="font-display text-2xl text-[#063D30]">Order Totals</h3>
          <dl className="mt-4 space-y-2 text-xs text-[#10251E]/80">
            <div className="flex justify-between">
              <dt>Items ({cart.summary.itemCount})</dt>
              <dd>{formatMoneyMinor(cart.summary.estimatedTotalMinor, currency, currencyRates)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Insured Shipping</dt>
              <dd>
                {quote
                  ? quote.shippingMinor === 0
                    ? 'Complimentary'
                    : formatMoneyMinor(quote.shippingMinor, currency, currencyRates)
                  : 'Calculated at Step 3'}
              </dd>
            </div>
            {quote && quote.codFeeMinor > 0 && (
              <div className="flex justify-between">
                <dt>COD Handling Fee</dt>
                <dd>{formatMoneyMinor(quote.codFeeMinor, currency, currencyRates)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-[#063D30]/15 pt-3 text-base font-semibold text-[#063D30]">
              <dt>Grand Total (COD)</dt>
              <dd>{formatMoneyMinor(grandTotalMinor, currency, currencyRates)}</dd>
            </div>
          </dl>
          {currency !== 'INR' && (
            <p className="mt-3 text-[11px] text-[#10251E]/60">
              Indicative display in {currency}. Authoritative order total is recorded in INR (₹
              {Math.round(grandTotalMinor / 100).toLocaleString('en-IN')}).
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
