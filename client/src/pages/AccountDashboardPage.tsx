import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, LogOut, MapPin, Package, Shield, User } from 'lucide-react';
import { api } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import type { OrderRecord, Product } from '../types';
import { formatMoneyMinor } from '../utils/currency';
import { PageMeta } from '../components/PageMeta';

type AccountTab = 'overview' | 'orders' | 'addresses' | 'returns' | 'support' | 'security';

export function AccountDashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAppStore((s) => s.user);
  const clearAuth = useAppStore((s) => s.clearAuth);
  const currency = useAppStore((s) => s.currency);
  const currencyRates = useAppStore((s) => s.currencyRates);
  const addToast = useAppStore((s) => s.addToast);

  const [tab, setTab] = useState<AccountTab>('overview');
  const [profileName, setProfileName] = useState(user?.name || '');
  const [profilePhone, setProfilePhone] = useState(user?.phone || '');
  const [newAddress, setNewAddress] = useState({
    label: 'Home',
    recipientName: user?.name || '',
    phone: '',
    line1: '',
    city: '',
    state: '',
    postalCode: '',
    countryCode: 'IN',
    countryName: 'India',
  });
  const [ticketForm, setTicketForm] = useState({ subject: '', message: '' });
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '' });

  const { data: ordersRes } = useQuery({
    queryKey: ['my-orders'],
    queryFn: () => api.get<{ data: OrderRecord[] }>('/orders/my'),
    enabled: Boolean(user),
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
          city: string;
          state: string;
          postalCode: string;
          countryCode: string;
        }[];
      }>('/users/addresses'),
    enabled: Boolean(user),
  });

  const { data: recentRes } = useQuery({
    queryKey: ['recently-viewed'],
    queryFn: () => api.get<{ data: Product[] }>('/users/recently-viewed'),
    enabled: Boolean(user),
  });

  const { data: ticketsRes } = useQuery({
    queryKey: ['my-tickets'],
    queryFn: () =>
      api.get<{
        data: { _id: string; ticketNumber: string; subject: string; status: string; updatedAt: string }[];
      }>('/support'),
    enabled: Boolean(user),
  });

  const { data: returnsRes } = useQuery({
    queryKey: ['my-returns'],
    queryFn: () =>
      api.get<{
        data: { _id: string; requestNumber: string; type: string; reason: string; status: string }[];
      }>('/returns'),
    enabled: Boolean(user),
  });

  const saveProfile = useMutation({
    mutationFn: () => api.patch('/users/profile', { name: profileName, phone: profilePhone }),
    onSuccess: () => addToast('Profile updated', 'success'),
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  const addAddress = useMutation({
    mutationFn: () => api.post('/users/addresses', newAddress),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['addresses'] });
      addToast('Address saved', 'success');
      setNewAddress({ ...newAddress, line1: '', city: '', state: '', postalCode: '', phone: '' });
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  const cancelOrder = useMutation({
    mutationFn: (orderNumber: string) =>
      api.post(`/orders/my/${orderNumber}/cancel`, { reason: 'Customer requested cancellation' }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-orders'] });
      addToast('Order cancelled', 'info');
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  const createTicket = useMutation({
    mutationFn: () => api.post('/support', ticketForm),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-tickets'] });
      addToast('Support ticket submitted', 'success');
      setTicketForm({ subject: '', message: '' });
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  const downloadInvoice = (order: OrderRecord) => {
    const html = `<!doctype html><html><head><title>${order.invoiceNumber}</title><style>body{font-family:Georgia,serif;padding:32px;color:#10251E;}table{width:100%;border-collapse:collapse;margin-top:20px;}th,td{border:1px solid #C9A45C;padding:8px;text-align:left;}</style></head><body><h1>VASTA Luxury Jewellery — Tax Invoice</h1><p>Invoice: ${order.invoiceNumber} | Order: ${order.orderNumber}</p><p>Customer: ${order.customerInfo.name} (${order.customerInfo.email})</p><p>Ship To: ${order.shippingAddress.line1}, ${order.shippingAddress.city}, ${order.shippingAddress.postalCode}, ${order.shippingAddress.countryName}</p><table><tr><th>SKU</th><th>Item</th><th>Qty</th><th>Total (INR)</th></tr>${order.items.map((i) => `<tr><td>${i.sku}</td><td>${i.name} (${i.purity} ${i.metalColor})</td><td>${i.quantity}</td><td>₹${(i.totalLineMinor / 100).toLocaleString('en-IN')}</td></tr>`).join('')}</table><h3>Grand Total (COD): ₹${(order.pricingSummary.grandTotalMinor / 100).toLocaleString('en-IN')}</h3></body></html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${order.invoiceNumber}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-xl px-6 py-20 text-center">
        <PageMeta title="Account | VASTA" noIndex />
        <h1 className="font-display text-4xl text-[#063D30]">Patron Account</h1>
        <p className="mt-2 text-sm text-[#10251E]/70">
          Please sign in to access your orders, invoices, saved addresses, and support tickets.
        </p>
        <Link
          to="/login"
          className="mt-6 inline-block bg-[#063D30] px-7 py-3 text-xs uppercase tracking-[0.2em] text-white"
        >
          Sign In
        </Link>
      </div>
    );
  }

  const orders = ordersRes?.data || [];

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-10 md:px-10">
      <PageMeta title="My Account | VASTA" canonicalPath="/account" noIndex />
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#063D30]/15 pb-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.25em] text-[#C9A45C]">Patron Dashboard</p>
          <h1 className="mt-1 font-display text-4xl text-[#063D30]">Welcome, {user.name}</h1>
        </div>
        <button
          type="button"
          onClick={async () => {
            await api.post('/auth/logout');
            clearAuth();
            navigate('/');
          }}
          className="inline-flex items-center gap-1.5 border border-[#063D30]/25 px-4 py-2 text-xs uppercase tracking-wider text-[#063D30]"
        >
          <LogOut className="h-3.5 w-3.5" /> Sign Out
        </button>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="space-y-1 lg:col-span-3">
          {[
            { id: 'overview', label: 'Overview & Profile', icon: User },
            { id: 'orders', label: `Orders & Invoices (${orders.length})`, icon: Package },
            { id: 'addresses', label: 'Saved Addresses', icon: MapPin },
            { id: 'returns', label: 'Cancellations & Returns', icon: FileText },
            { id: 'support', label: 'Customer Support', icon: Shield },
            { id: 'security', label: 'Account Security', icon: Shield },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as AccountTab)}
              className={`flex w-full items-center gap-2.5 border px-4 py-3 text-left text-xs uppercase tracking-wider ${
                tab === item.id
                  ? 'border-[#063D30] bg-[#063D30] text-white'
                  : 'border-[#063D30]/12 bg-white text-[#10251E] hover:border-[#C9A45C]'
              }`}
            >
              <item.icon className="h-4 w-4 text-[#C9A45C]" />
              {item.label}
            </button>
          ))}
        </aside>

        <div className="lg:col-span-9">
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="border border-[#063D30]/15 bg-white p-6">
                <h2 className="font-display text-2xl text-[#063D30]">Personal Information</h2>
                <div className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2">
                  <div>
                    <label className="block uppercase tracking-wider">Full Name</label>
                    <input
                      type="text"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="mt-1 w-full border border-[#063D30]/20 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block uppercase tracking-wider">Phone</label>
                    <input
                      type="tel"
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      className="mt-1 w-full border border-[#063D30]/20 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => saveProfile.mutate()}
                  className="mt-4 bg-[#063D30] px-6 py-2.5 text-xs uppercase tracking-wider text-white"
                >
                  Save Profile
                </button>
              </div>

              {recentRes?.data && recentRes.data.length > 0 && (
                <div className="border border-[#063D30]/15 bg-white p-6">
                  <h3 className="font-display text-2xl text-[#063D30]">Recently Viewed</h3>
                  <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
                    {recentRes.data.slice(0, 4).map((p) => (
                      <Link key={p._id} to={`/product/${p.slug}`} className="border border-[#063D30]/10 p-2 text-xs">
                        <img src={p.images[0]?.url} alt={p.name} className="aspect-square w-full object-cover" />
                        <p className="mt-2 truncate font-medium text-[#063D30]">{p.name}</p>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'orders' && (
            <div className="space-y-4">
              {orders.length === 0 ? (
                <div className="border border-[#063D30]/15 bg-white p-10 text-center text-sm">
                  You have not placed any orders yet.
                </div>
              ) : (
                orders.map((order) => (
                  <div key={order._id} className="border border-[#063D30]/15 bg-white p-6">
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#063D30]/10 pb-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#063D30]">
                          {order.orderNumber}
                        </p>
                        <p className="text-[11px] text-[#10251E]/60">
                          Placed {new Date(order.placedAt).toLocaleDateString()} • Payment: COD ({order.paymentStatus})
                        </p>
                      </div>
                      <span className="bg-[#FAF7EF] border border-[#C9A45C]/40 px-3 py-1 text-[11px] uppercase tracking-wider text-[#063D30]">
                        {order.orderStatus.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <div className="mt-3 space-y-2 text-xs">
                      {order.items.map((item, i) => (
                        <div key={i} className="flex justify-between">
                          <span>
                            {item.name} × {item.quantity} ({item.purity} {item.metalColor})
                          </span>
                          <span>{formatMoneyMinor(item.totalLineMinor, currency, currencyRates)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#063D30]/10 pt-3">
                      <span className="text-sm font-semibold text-[#063D30]">
                        Total: {formatMoneyMinor(order.pricingSummary.grandTotalMinor, currency, currencyRates)}
                      </span>
                      <div className="flex flex-wrap gap-2 text-xs">
                        <Link
                          to={`/track-order?orderNumber=${order.orderNumber}`}
                          className="border border-[#063D30]/30 px-3 py-1.5 text-[#063D30]"
                        >
                          Track Timeline
                        </Link>
                        <button
                          type="button"
                          onClick={() => downloadInvoice(order)}
                          className="border border-[#063D30]/30 px-3 py-1.5 text-[#063D30]"
                        >
                          Download Invoice
                        </button>
                        {['order_placed', 'awaiting_verification', 'confirmed'].includes(
                          order.orderStatus
                        ) && (
                          <button
                            type="button"
                            onClick={() => cancelOrder.mutate(order.orderNumber)}
                            className="border border-red-300 px-3 py-1.5 text-red-700"
                          >
                            Cancel Order
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'addresses' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {(addressesRes?.data || []).map((a) => (
                  <div key={a._id} className="border border-[#063D30]/15 bg-white p-4 text-xs">
                    <p className="font-semibold text-[#063D30]">{a.label} — {a.recipientName}</p>
                    <p className="mt-1">{a.line1}</p>
                    <p>{a.city}, {a.state} {a.postalCode} ({a.countryCode})</p>
                    <p className="mt-1 text-[#10251E]/60">{a.phone}</p>
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  addAddress.mutate();
                }}
                className="border border-[#063D30]/15 bg-white p-6 text-xs space-y-3"
              >
                <h3 className="font-display text-2xl text-[#063D30]">Add New Address</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input required placeholder="Recipient Name" value={newAddress.recipientName} onChange={(e) => setNewAddress({ ...newAddress, recipientName: e.target.value })} className="border border-[#063D30]/20 px-3 py-2" />
                  <input required placeholder="Phone" value={newAddress.phone} onChange={(e) => setNewAddress({ ...newAddress, phone: e.target.value })} className="border border-[#063D30]/20 px-3 py-2" />
                  <input required placeholder="Address Line 1" value={newAddress.line1} onChange={(e) => setNewAddress({ ...newAddress, line1: e.target.value })} className="border border-[#063D30]/20 px-3 py-2 sm:col-span-2" />
                  <input required placeholder="City" value={newAddress.city} onChange={(e) => setNewAddress({ ...newAddress, city: e.target.value })} className="border border-[#063D30]/20 px-3 py-2" />
                  <input required placeholder="State" value={newAddress.state} onChange={(e) => setNewAddress({ ...newAddress, state: e.target.value })} className="border border-[#063D30]/20 px-3 py-2" />
                  <input required placeholder="Postal Code" value={newAddress.postalCode} onChange={(e) => setNewAddress({ ...newAddress, postalCode: e.target.value })} className="border border-[#063D30]/20 px-3 py-2" />
                  <input required placeholder="Country Code (e.g. IN)" value={newAddress.countryCode} onChange={(e) => setNewAddress({ ...newAddress, countryCode: e.target.value.toUpperCase() })} className="border border-[#063D30]/20 px-3 py-2" />
                </div>
                <button type="submit" className="bg-[#063D30] px-6 py-2.5 text-xs uppercase tracking-wider text-white">
                  Save Address
                </button>
              </form>
            </div>
          )}

          {tab === 'returns' && (
            <div className="space-y-4 border border-[#063D30]/15 bg-white p-6 text-xs">
              <h2 className="font-display text-2xl text-[#063D30]">Cancellation &amp; Return Requests</h2>
              {(returnsRes?.data || []).map((r) => (
                <div key={r._id} className="border border-[#063D30]/12 p-3 flex justify-between">
                  <div>
                    <p className="font-semibold text-[#063D30]">{r.requestNumber} ({r.type})</p>
                    <p>{r.reason}</p>
                  </div>
                  <span className="uppercase">{r.status}</span>
                </div>
              ))}
            </div>
          )}

          {tab === 'support' && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createTicket.mutate();
                }}
                className="border border-[#063D30]/15 bg-white p-6 text-xs space-y-3"
              >
                <h2 className="font-display text-2xl text-[#063D30]">Open Concierge Support Ticket</h2>
                <input required placeholder="Subject" value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} className="w-full border border-[#063D30]/20 px-3 py-2" />
                <textarea required rows={3} placeholder="Describe your order or jewellery query..." value={ticketForm.message} onChange={(e) => setTicketForm({ ...ticketForm, message: e.target.value })} className="w-full border border-[#063D30]/20 px-3 py-2" />
                <button type="submit" className="bg-[#063D30] px-6 py-2.5 uppercase tracking-wider text-white">
                  Submit Ticket
                </button>
              </form>
              <div className="space-y-3">
                {(ticketsRes?.data || []).map((t) => (
                  <div key={t._id} className="border border-[#063D30]/15 bg-white p-4 text-xs flex justify-between">
                    <div>
                      <p className="font-semibold text-[#063D30]">{t.ticketNumber} — {t.subject}</p>
                    </div>
                    <span className="uppercase">{t.status.replace(/_/g, ' ')}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'security' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api.post('/users/change-password', passwordForm);
                  addToast('Password changed. Please sign in again.', 'success');
                  clearAuth();
                  navigate('/login');
                } catch (err) {
                  addToast(err instanceof Error ? err.message : 'Unable to update password', 'error');
                }
              }}
              className="border border-[#063D30]/15 bg-white p-6 text-xs space-y-3"
            >
              <h2 className="font-display text-2xl text-[#063D30]">Account Security</h2>
              <p>Linked methods: {user.authProviders.join(', ')}</p>
              <input required type="password" placeholder="Current password" value={passwordForm.currentPassword} onChange={(e) => setPasswordForm({ ...passwordForm, currentPassword: e.target.value })} className="w-full border border-[#063D30]/20 px-3 py-2" />
              <input required type="password" placeholder="New password (8+ chars, uppercase & digit)" value={passwordForm.newPassword} onChange={(e) => setPasswordForm({ ...passwordForm, newPassword: e.target.value })} className="w-full border border-[#063D30]/20 px-3 py-2" />
              <button type="submit" className="bg-[#063D30] px-6 py-2.5 uppercase tracking-wider text-white">
                Update Password
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
