import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CheckCircle2, Globe, PackageSearch, Truck } from 'lucide-react';
import { api } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import { formatMoneyMinor } from '../utils/currency';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { PageMeta } from '../components/PageMeta';

const LIFECYCLE_STEPS = [
  'order_placed',
  'awaiting_verification',
  'confirmed',
  'processing',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
];

export function TrackOrderPage() {
  const [params] = useSearchParams();
  const currency = useAppStore((s) => s.currency);
  const currencyRates = useAppStore((s) => s.currencyRates);
  const addToast = useAppStore((s) => s.addToast);

  const [orderNumber, setOrderNumber] = useState(params.get('orderNumber') || '');
  const [contact, setContact] = useState('');
  const [tracked, setTracked] = useState<{
    orderNumber: string;
    orderStatus: string;
    paymentStatus: string;
    placedAt: string;
    shipment: {
      courierName?: string;
      trackingNumber?: string;
      trackingUrl?: string;
      estimatedDeliveryText?: string;
    };
    pricingSummary: { grandTotalMinor: number };
    history: { status: string; note: string; createdAt: string }[];
  } | null>(null);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.get<{ data: typeof tracked }>(
        `/orders/track?orderNumber=${encodeURIComponent(orderNumber)}&contact=${encodeURIComponent(contact)}`
      );
      setTracked(res.data);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Unable to locate order', 'error');
      setTracked(null);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-6 py-12 md:px-10">
      <PageMeta title="Track Order | VASTA" canonicalPath="/track-order" />
      <Breadcrumbs items={[{ label: 'Track Order' }]} />
      <h1 className="font-display text-4xl text-[#063D30]">Track Your VASTA Order</h1>

      <form
        onSubmit={handleTrack}
        className="mt-6 grid grid-cols-1 gap-3 border border-[#063D30]/15 bg-white p-6 text-xs sm:grid-cols-3"
      >
        <input
          required
          placeholder="Order Reference (e.g. VST-2026-XXXXXX)"
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value.toUpperCase())}
          className="border border-[#063D30]/20 px-3 py-2.5 text-sm"
        />
        <input
          required
          placeholder="Registered Email or Phone"
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          className="border border-[#063D30]/20 px-3 py-2.5 text-sm"
        />
        <button
          type="submit"
          className="inline-flex items-center justify-center gap-2 bg-[#063D30] px-5 py-2.5 text-xs uppercase tracking-[0.18em] text-white"
        >
          <PackageSearch className="h-4 w-4" /> Track Order
        </button>
      </form>

      {tracked && (
        <div className="mt-8 border border-[#C9A45C]/35 bg-white p-6 md:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#063D30]/15 pb-4">
            <div>
              <p className="text-xs uppercase tracking-widest text-[#C9A45C]">
                {tracked.orderNumber}
              </p>
              <h2 className="font-display text-3xl text-[#063D30]">
                Status: {tracked.orderStatus.replace(/_/g, ' ').toUpperCase()}
              </h2>
            </div>
            <div className="text-right text-xs">
              <p>COD Payment: <strong className="uppercase">{tracked.paymentStatus}</strong></p>
              <p className="mt-1 font-semibold text-[#063D30]">
                {formatMoneyMinor(tracked.pricingSummary.grandTotalMinor, currency, currencyRates)}
              </p>
            </div>
          </div>

          {/* Visual Timeline */}
          <div className="mt-6 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
            {LIFECYCLE_STEPS.map((st, idx) => {
              const currentIdx = LIFECYCLE_STEPS.indexOf(tracked.orderStatus);
              const done = currentIdx >= idx;
              return (
                <div
                  key={st}
                  className={`border p-2.5 text-center text-[10px] uppercase tracking-wider ${
                    done
                      ? 'border-[#063D30] bg-[#063D30] text-white'
                      : 'border-[#063D30]/15 bg-[#FAF7EF] text-[#10251E]/50'
                  }`}
                >
                  {done && <CheckCircle2 className="mx-auto mb-1 h-3.5 w-3.5 text-[#C9A45C]" />}
                  {st.replace(/_/g, ' ')}
                </div>
              );
            })}
          </div>

          {tracked.shipment?.trackingNumber && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 bg-[#FAF7EF] p-4 text-xs">
              <span className="flex items-center gap-2">
                <Truck className="h-4 w-4 text-[#C9A45C]" />
                Courier: <strong>{tracked.shipment.courierName}</strong> • Tracking:{' '}
                <strong>{tracked.shipment.trackingNumber}</strong>
              </span>
              {tracked.shipment.trackingUrl && (
                <a
                  href={tracked.shipment.trackingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#063D30] underline"
                >
                  Open Carrier Tracking →
                </a>
              )}
            </div>
          )}

          <div className="mt-6 space-y-2.5 border-t border-[#063D30]/10 pt-5 text-xs">
            <h3 className="font-semibold uppercase tracking-wider text-[#063D30]">Activity Log</h3>
            {tracked.history.map((h, i) => (
              <div key={i} className="flex justify-between gap-4 border-b border-[#063D30]/10 pb-2">
                <span>
                  <strong className="uppercase">{h.status.replace(/_/g, ' ')}</strong> — {h.note}
                </span>
                <span className="shrink-0 text-[#10251E]/55">
                  {new Date(h.createdAt).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export function ContactPage() {
  const [params] = useSearchParams();
  const addToast = useAppStore((s) => s.addToast);
  const [form, setForm] = useState({
    type: (params.get('type') as 'general' | 'product' | 'international' | 'custom_jewellery') || 'general',
    name: '',
    email: '',
    phone: '',
    countryCode: params.get('country') || 'IN',
    subject: params.get('product') ? `Enquiry: ${params.get('product')}` : '',
    message: '',
  });
  const [submittedRef, setSubmittedRef] = useState('');

  const submitEnquiry = useMutation({
    mutationFn: () => api.post<{ data: { enquiryNumber: string } }>('/enquiries', form),
    onSuccess: (res) => {
      setSubmittedRef(res.data.enquiryNumber);
      addToast('Enquiry received by VASTA Concierge', 'success');
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  return (
    <div className="mx-auto max-w-4xl px-6 py-12 md:px-10">
      <PageMeta title="Contact Concierge | VASTA" canonicalPath="/contact" />
      <Breadcrumbs items={[{ label: 'Contact Concierge' }]} />
      <h1 className="font-display text-5xl text-[#063D30]">Contact VASTA Concierge</h1>
      <p className="mt-2 text-sm text-[#10251E]/75">
        For bespoke jewellery commissions, international insured courier quotes, or order queries.
      </p>

      {submittedRef ? (
        <div className="mt-8 border border-[#C9A45C] bg-white p-8 text-center">
          <h2 className="font-display text-3xl text-[#063D30]">Enquiry Received ({submittedRef})</h2>
          <p className="mt-2 text-xs text-[#10251E]/75">
            Our concierge team has recorded your request in our system and will respond via email.
          </p>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitEnquiry.mutate();
          }}
          className="mt-8 space-y-4 border border-[#063D30]/15 bg-white p-8 text-xs"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block uppercase tracking-wider">Enquiry Type</label>
              <select
                value={form.type}
                onChange={(e) => setForm({ ...form, type: e.target.value as typeof form.type })}
                className="mt-1 w-full border border-[#063D30]/20 px-3 py-2 text-sm"
              >
                <option value="general">General Concierge</option>
                <option value="product">Product Enquiry</option>
                <option value="international">International Shipping Enquiry</option>
                <option value="custom_jewellery">Custom / Bridal Commission</option>
              </select>
            </div>
            <div>
              <label className="block uppercase tracking-wider">Country Code</label>
              <input
                maxLength={2}
                value={form.countryCode}
                onChange={(e) => setForm({ ...form, countryCode: e.target.value.toUpperCase() })}
                className="mt-1 w-full border border-[#063D30]/20 px-3 py-2 text-sm"
              />
            </div>
            <input required placeholder="Your Name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="border border-[#063D30]/20 px-3 py-2.5 text-sm" />
            <input required type="email" placeholder="Email Address *" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="border border-[#063D30]/20 px-3 py-2.5 text-sm" />
            <input placeholder="Phone (Optional)" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="border border-[#063D30]/20 px-3 py-2.5 text-sm" />
            <input required placeholder="Subject *" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} className="border border-[#063D30]/20 px-3 py-2.5 text-sm" />
          </div>
          <textarea
            required
            rows={4}
            placeholder="Share details of the piece, sizing, or destination..."
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            className="w-full border border-[#063D30]/20 px-3 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={submitEnquiry.isPending}
            className="bg-[#063D30] px-7 py-3 text-xs uppercase tracking-[0.2em] text-white"
          >
            Send Enquiry
          </button>
        </form>
      )}
    </div>
  );
}

export function InternationalOrdersPage() {
  const { data } = useQuery({
    queryKey: ['shipping-zones'],
    queryFn: () =>
      api.get<{
        data: {
          _id: string;
          name: string;
          countryNames: string[];
          isCodAllowed: boolean;
          estimatedMinDays: number;
          estimatedMaxDays: number;
          notes?: string;
        }[];
      }>('/shipping/zones'),
  });

  return (
    <div className="mx-auto max-w-5xl px-6 py-12 md:px-10">
      <PageMeta title="International Orders & Shipping | VASTA" canonicalPath="/international-orders" />
      <Breadcrumbs items={[{ label: 'International Orders' }]} />
      <h1 className="font-display text-5xl text-[#063D30]">International Shopping &amp; Delivery</h1>
      <p className="mt-3 text-sm leading-relaxed text-[#10251E]/80">
        VASTA supports multi-currency display (INR, USD, GBP, EUR, AED). Displayed international
        conversions are indicative from our INR base rates. Cash on Delivery is only permitted in
        explicitly configured zones; other regions are fulfilled via International Concierge Enquiry.
      </p>

      <div className="mt-8 space-y-4">
        {(data?.data || []).map((z) => (
          <div key={z._id} className="border border-[#063D30]/15 bg-white p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 font-display text-2xl text-[#063D30]">
                <Globe className="h-5 w-5 text-[#C9A45C]" /> {z.name}
              </h2>
              <span
                className={`px-3 py-1 text-[10px] uppercase tracking-wider ${
                  z.isCodAllowed ? 'bg-[#063D30] text-white' : 'bg-amber-100 text-amber-900'
                }`}
              >
                {z.isCodAllowed ? 'COD Eligible Zone' : 'Concierge Enquiry Only'}
              </span>
            </div>
            <p className="mt-2 text-xs text-[#10251E]/75">
              Countries: {z.countryNames.join(', ')} • Estimated Transit: {z.estimatedMinDays}–
              {z.estimatedMaxDays} business days
            </p>
            {z.notes && <p className="mt-1 text-xs text-[#063D30]">{z.notes}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}
