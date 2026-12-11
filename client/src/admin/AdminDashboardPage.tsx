import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Boxes,
  ClipboardList,
  Download,
  FileCheck2,
  Gem,
  LayoutDashboard,
  MessageSquare,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { api, getApiBaseUrl } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import type { Category, OrderRecord, Product } from '../types';
import { formatMoneyMinor } from '../utils/currency';
import { PageMeta } from '../components/PageMeta';
import { VastaLogo } from '../components/VastaLogo';

type AdminTab =
  | 'overview'
  | 'products'
  | 'inventory'
  | 'orders'
  | 'customers'
  | 'marketing'
  | 'concierge'
  | 'audit';

export function AdminDashboardPage() {
  const queryClient = useQueryClient();
  const user = useAppStore((s) => s.user);
  const addToast = useAppStore((s) => s.addToast);

  const [tab, setTab] = useState<AdminTab>('overview');
  const [daysFilter, setDaysFilter] = useState(90);
  const [orderStatusFilter, setOrderStatusFilter] = useState('all');
  const [csvImportText, setCsvImportText] = useState('');

  // New Product Form
  const [newProd, setNewProd] = useState({
    sku: '',
    name: '',
    categoryId: '',
    gender: 'women',
    metalType: 'Gold & Diamond',
    metalPurity: '18K',
    netWeightGrams: 5.0,
    basePriceInr: 75000,
    shortDescription: '',
    imageUrl: '/images/products/solitaire-ring.png',
  });
  const [uploadingImage, setUploadingImage] = useState(false);
  const accessToken = useAppStore((s) => s.accessToken);

  // New Metal Rate Form
  const [rateForm, setRateForm] = useState({ purity: '22K', ratePerGramInr: 7200 });

  // New Coupon Form
  const [couponForm, setCouponForm] = useState({
    code: '',
    description: '',
    discountType: 'percent',
    discountValue: 5,
    minOrderInr: 25000,
  });

  const isAuthorized = Boolean(user && user.roleName !== 'customer');

  const { data: analyticsRes } = useQuery({
    queryKey: ['admin-analytics', daysFilter],
    queryFn: () =>
      api.get<{
        data: {
          kpis: {
            totalOrders: number;
            totalCustomers: number;
            totalProducts: number;
            completedRevenueMinor: number;
            pendingCodMinor: number;
            pendingCodCount: number;
            pendingOrders: number;
            completedOrders: number;
            cancelledOrders: number;
            returnRatePercent: number;
          };
          lowStockVariants: { _id: string; sku: string; stockQuantity: number; productId?: { name: string } }[];
          bestsellingProducts: Product[];
          recentOrders: OrderRecord[];
          monthlySales: { month: string; revenueMinor: number; orderCount: number }[];
          categoryPerformance: { category: string; revenueMinor: number; unitsSold: number }[];
        };
      }>(`/admin/analytics?days=${daysFilter}`),
    enabled: isAuthorized,
  });

  const { data: catRes } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get<{ data: Category[] }>('/categories'),
    enabled: isAuthorized,
  });

  const { data: adminProductsRes } = useQuery({
    queryKey: ['admin-products'],
    queryFn: () => api.get<{ data: Product[] }>('/admin/products?limit=60'),
    enabled: isAuthorized && (tab === 'products' || tab === 'inventory'),
  });

  const { data: invLogsRes } = useQuery({
    queryKey: ['admin-inventory-logs'],
    queryFn: () =>
      api.get<{
        data: { _id: string; change: number; newQty: number; reason: string; createdAt: string; variantId?: { sku: string } }[];
      }>('/admin/inventory/logs'),
    enabled: isAuthorized && tab === 'inventory',
  });

  const { data: ordersRes } = useQuery({
    queryKey: ['admin-orders', orderStatusFilter],
    queryFn: () => api.get<{ data: OrderRecord[] }>(`/admin/orders?status=${orderStatusFilter}`),
    enabled: isAuthorized && tab === 'orders',
  });

  const { data: customersRes } = useQuery({
    queryKey: ['admin-customers'],
    queryFn: () =>
      api.get<{
        data: { _id: string; name: string; email: string; phone?: string; status: string; createdAt: string }[];
      }>('/admin/customers'),
    enabled: isAuthorized && tab === 'customers',
  });

  const { data: sectionsRes } = useQuery({
    queryKey: ['admin-sections'],
    queryFn: () =>
      api.get<{ data: { key: string; title: string; isVisible: boolean; displayOrder: number }[] }>(
        '/admin/cms/sections'
      ),
    enabled: isAuthorized && tab === 'marketing',
  });

  const { data: couponsRes } = useQuery({
    queryKey: ['admin-coupons'],
    queryFn: () =>
      api.get<{ data: { _id: string; code: string; discountType: string; discountValue: number; usedCount: number }[] }>(
        '/admin/coupons'
      ),
    enabled: isAuthorized && tab === 'marketing',
  });

  const { data: reviewsRes } = useQuery({
    queryKey: ['admin-reviews'],
    queryFn: () =>
      api.get<{
        data: { _id: string; authorName: string; rating: number; title: string; comment: string; status: string }[];
      }>('/admin/reviews'),
    enabled: isAuthorized && tab === 'marketing',
  });

  const { data: enquiriesRes } = useQuery({
    queryKey: ['admin-enquiries'],
    queryFn: () =>
      api.get<{
        data: { _id: string; enquiryNumber: string; type: string; name: string; email: string; subject: string; message: string; status: string }[];
      }>('/admin/enquiries'),
    enabled: isAuthorized && tab === 'concierge',
  });

  const { data: returnsRes } = useQuery({
    queryKey: ['admin-returns'],
    queryFn: () =>
      api.get<{
        data: { _id: string; requestNumber: string; type: string; reason: string; status: string }[];
      }>('/admin/returns'),
    enabled: isAuthorized && tab === 'concierge',
  });

  const { data: auditRes } = useQuery({
    queryKey: ['admin-audit'],
    queryFn: () =>
      api.get<{
        data: { _id: string; actorEmail: string; action: string; summary: string; createdAt: string }[];
      }>('/admin/audit-logs'),
    enabled: isAuthorized && tab === 'audit',
  });

  const createProduct = useMutation({
    mutationFn: () =>
      api.post('/admin/products', {
        sku: newProd.sku,
        name: newProd.name,
        slug: newProd.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
        shortDescription: newProd.shortDescription || `${newProd.name} in ${newProd.metalPurity}`,
        description: newProd.shortDescription || `${newProd.name} created via VASTA Admin.`,
        categoryId: newProd.categoryId || catRes?.data?.[0]?._id,
        gender: newProd.gender,
        pricingMode: 'fixed',
        basePriceMinor: Math.round(newProd.basePriceInr * 100),
        metalType: newProd.metalType,
        metalPurity: newProd.metalPurity,
        netWeightGrams: Number(newProd.netWeightGrams),
        grossWeightGrams: Number(newProd.netWeightGrams) + 0.3,
        images: [{ url: newProd.imageUrl || '/images/products/solitaire-ring.png', alt: newProd.name, isPrimary: true }],
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
      addToast('Product created', 'success');
      setNewProd({ ...newProd, sku: '', name: '', shortDescription: '' });
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  const adjustInventory = useMutation({
    mutationFn: (payload: { variantId: string; delta: number; reason: string }) =>
      api.post('/admin/inventory/adjust', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      queryClient.invalidateQueries({ queryKey: ['admin-inventory-logs'] });
      queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
      addToast('Inventory adjusted', 'success');
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  const updateOrder = useMutation({
    mutationFn: (payload: { orderNumber: string; body: Record<string, unknown> }) =>
      api.patch(`/admin/orders/${payload.orderNumber}/status`, payload.body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-analytics'] });
      addToast('Order updated', 'success');
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  const updateMetalRate = useMutation({
    mutationFn: () => api.post('/admin/metal-rates', rateForm),
    onSuccess: () => {
      addToast(`Updated ${rateForm.purity} gold rate`, 'success');
      queryClient.invalidateQueries({ queryKey: ['products-catalogue'] });
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  if (!user) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#10251E] p-6 text-center text-[#FAF7EF]">
        <PageMeta title="Admin Portal | VASTA" noIndex />
        <VastaLogo variant="light" />
        <h1 className="mt-6 font-display text-4xl text-white">VASTA Administration</h1>
        <p className="mt-2 text-sm text-[#E8D5AD]/80">
          Please sign in with an authorized administrator account.
        </p>
        <Link
          to="/login"
          className="mt-6 bg-[#C9A45C] px-7 py-3 text-xs font-semibold uppercase tracking-[0.2em] text-[#10251E]"
        >
          Sign In
        </Link>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FAF7EF] p-6 text-center">
        <PageMeta title="Access Restricted | VASTA" />
        <h1 className="font-display text-4xl text-[#063D30]">Administrative Access Required</h1>
        <p className="mt-2 text-sm text-[#10251E]/70">
          Your account ({user.email}) carries the customer role and cannot access `/admin`.
        </p>
        <Link to="/" className="mt-6 bg-[#063D30] px-6 py-3 text-xs uppercase tracking-wider text-white">
          Return to Storefront
        </Link>
      </div>
    );
  }

  const kpis = analyticsRes?.data?.kpis;
  const maxMonthRev = Math.max(
    1,
    ...(analyticsRes?.data?.monthlySales || []).map((m) => m.revenueMinor)
  );

  return (
    <div className="min-h-screen bg-[#FAF7EF] text-[#10251E]">
      <PageMeta title="Admin Portal | VASTA" />
      <header className="border-b border-[#C9A45C]/30 bg-[#063D30] px-6 py-4 text-[#FAF7EF]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <VastaLogo variant="light" compact />
            <span className="border-l border-[#C9A45C]/40 pl-4 text-xs uppercase tracking-[0.2em] text-[#E8D5AD]">
              Admin Portal ({user.roleName.replace(/_/g, ' ')})
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs">
            <span>{user.email}</span>
            <Link to="/" className="border border-[#C9A45C]/50 px-3 py-1.5 text-[#E8D5AD] hover:bg-[#10251E]">
              View Storefront →
            </Link>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-6 px-6 py-8 lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="space-y-1 lg:col-span-2">
          {[
            { id: 'overview', label: 'Analytics', icon: LayoutDashboard },
            { id: 'products', label: 'Products & CSV', icon: Gem },
            { id: 'inventory', label: 'Inventory', icon: Boxes },
            { id: 'orders', label: 'Orders & COD', icon: ClipboardList },
            { id: 'customers', label: 'Customers', icon: Users },
            { id: 'marketing', label: 'Rates & CMS', icon: Settings },
            { id: 'concierge', label: 'Enquiries & Returns', icon: MessageSquare },
            { id: 'audit', label: 'Audit Logs', icon: ShieldCheck },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as AdminTab)}
              className={`flex w-full items-center gap-2.5 border px-3.5 py-2.5 text-left text-xs uppercase tracking-wider ${
                tab === item.id
                  ? 'border-[#063D30] bg-[#063D30] text-white'
                  : 'border-[#063D30]/12 bg-white hover:border-[#C9A45C]'
              }`}
            >
              <item.icon className="h-4 w-4 text-[#C9A45C]" />
              {item.label}
            </button>
          ))}
        </aside>

        {/* Main Panel */}
        <main className="lg:col-span-10 space-y-6">
          {/* 1. ANALYTICS OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h1 className="font-display text-3xl text-[#063D30]">Real-Time Store Analytics</h1>
                <select
                  value={daysFilter}
                  onChange={(e) => setDaysFilter(Number(e.target.value))}
                  className="border border-[#063D30]/20 bg-white px-3 py-1.5 text-xs"
                >
                  <option value={30}>Last 30 Days</option>
                  <option value={90}>Last 90 Days</option>
                  <option value={365}>Last 365 Days</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                {[
                  { label: 'Completed Revenue', val: formatMoneyMinor(kpis?.completedRevenueMinor ?? 0) },
                  { label: 'Pending COD Collection', val: `${formatMoneyMinor(kpis?.pendingCodMinor ?? 0)} (${kpis?.pendingCodCount ?? 0})` },
                  { label: 'Total Orders', val: `${kpis?.totalOrders ?? 0} (${kpis?.pendingOrders ?? 0} open)` },
                  { label: 'Registered Customers', val: String(kpis?.totalCustomers ?? 0) },
                  { label: 'Return Rate / Active SKUs', val: `${kpis?.returnRatePercent ?? 0}% • ${kpis?.totalProducts ?? 0}` },
                ].map((card) => (
                  <div key={card.label} className="border border-[#063D30]/15 bg-white p-4">
                    <p className="text-[10px] uppercase tracking-[0.18em] text-[#C9A45C]">{card.label}</p>
                    <p className="mt-2 font-display text-2xl font-semibold text-[#063D30]">{card.val}</p>
                  </div>
                ))}
              </div>

              {/* Monthly Sales & Category Performance Charts */}
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="border border-[#063D30]/15 bg-white p-6">
                  <h2 className="flex items-center gap-2 font-display text-2xl text-[#063D30]">
                    <BarChart3 className="h-5 w-5 text-[#C9A45C]" /> Monthly Sales Revenue
                  </h2>
                  <div className="mt-5 space-y-3 text-xs">
                    {(analyticsRes?.data?.monthlySales || []).length === 0 ? (
                      <p className="text-[#10251E]/60">No orders recorded in this window yet.</p>
                    ) : (
                      analyticsRes!.data.monthlySales.map((m) => (
                        <div key={m.month}>
                          <div className="flex justify-between">
                            <span>{m.month} ({m.orderCount} orders)</span>
                            <span className="font-semibold">{formatMoneyMinor(m.revenueMinor)}</span>
                          </div>
                          <div className="mt-1 h-2 bg-[#FAF7EF]">
                            <div
                              className="h-2 bg-[#063D30]"
                              style={{ width: `${Math.max(4, (m.revenueMinor / maxMonthRev) * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="border border-[#063D30]/15 bg-white p-6">
                  <h2 className="font-display text-2xl text-[#063D30]">Category Performance &amp; Low Stock</h2>
                  <div className="mt-4 space-y-2 text-xs">
                    {(analyticsRes?.data?.categoryPerformance || []).map((c) => (
                      <div key={c.category} className="flex justify-between border-b border-[#063D30]/10 pb-1.5">
                        <span>{c.category} ({c.unitsSold} units)</span>
                        <span className="font-semibold text-[#063D30]">{formatMoneyMinor(c.revenueMinor)}</span>
                      </div>
                    ))}
                  </div>
                  <h3 className="mt-5 text-[11px] uppercase tracking-wider text-amber-800">
                    Low-Stock Variants ({analyticsRes?.data?.lowStockVariants?.length ?? 0})
                  </h3>
                  <div className="mt-2 space-y-1 text-xs">
                    {(analyticsRes?.data?.lowStockVariants || []).slice(0, 5).map((v) => (
                      <p key={v._id}>
                        {v.sku} ({v.productId?.name}) — <strong>{v.stockQuantity} left</strong>
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2. PRODUCTS & CSV */}
          {tab === 'products' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="font-display text-3xl text-[#063D30]">Product Catalogue Management</h1>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await fetch(`${getApiBaseUrl()}/admin/products/export/csv`, {
                        headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
                        credentials: 'include',
                      });
                      if (!res.ok) throw new Error('Unable to export CSV');
                      const blob = await res.blob();
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = 'vasta-products-export.csv';
                      a.click();
                      URL.revokeObjectURL(url);
                    } catch (err) {
                      addToast(err instanceof Error ? err.message : 'Export failed', 'error');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 border border-[#063D30] bg-white px-4 py-2 text-xs uppercase tracking-wider text-[#063D30]"
                >
                  <Download className="h-3.5 w-3.5" /> Export CSV
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  createProduct.mutate();
                }}
                className="border border-[#063D30]/15 bg-white p-6 text-xs space-y-3"
              >
                <h2 className="font-display text-2xl text-[#063D30]">Add New Product</h2>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <input required placeholder="SKU (e.g. VST-NEW-101)" value={newProd.sku} onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })} className="border border-[#063D30]/20 px-3 py-2" />
                  <input required placeholder="Product Name" value={newProd.name} onChange={(e) => setNewProd({ ...newProd, name: e.target.value })} className="border border-[#063D30]/20 px-3 py-2 sm:col-span-2" />
                  <select value={newProd.categoryId} onChange={(e) => setNewProd({ ...newProd, categoryId: e.target.value })} className="border border-[#063D30]/20 px-3 py-2">
                    <option value="">Select Category</option>
                    {(catRes?.data || []).map((c) => (
                      <option key={c._id} value={c._id}>{c.name}</option>
                    ))}
                  </select>
                  <select value={newProd.metalPurity} onChange={(e) => setNewProd({ ...newProd, metalPurity: e.target.value })} className="border border-[#063D30]/20 px-3 py-2">
                    <option value="22K">22K Gold</option>
                    <option value="18K">18K Gold</option>
                    <option value="14K">14K Gold</option>
                    <option value="Platinum">Platinum</option>
                  </select>
                  <input type="number" step="0.1" placeholder="Weight (g)" value={newProd.netWeightGrams} onChange={(e) => setNewProd({ ...newProd, netWeightGrams: Number(e.target.value) })} className="border border-[#063D30]/20 px-3 py-2" />
                  <input type="number" placeholder="Price (INR)" value={newProd.basePriceInr} onChange={(e) => setNewProd({ ...newProd, basePriceInr: Number(e.target.value) })} className="border border-[#063D30]/20 px-3 py-2" />
                  <input placeholder="Image URL" value={newProd.imageUrl} onChange={(e) => setNewProd({ ...newProd, imageUrl: e.target.value })} className="border border-[#063D30]/20 px-3 py-2 sm:col-span-2" />
                  <label className="flex cursor-pointer items-center justify-center border border-[#063D30]/30 bg-[#FAF7EF] px-3 py-2 text-[#063D30]">
                    <span>{uploadingImage ? 'Uploading...' : 'Upload Image (Cloudinary)'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif"
                      className="hidden"
                      disabled={uploadingImage}
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        setUploadingImage(true);
                        try {
                          const fd = new FormData();
                          fd.append('file', file);
                          const res = await api.post<{ data: { url: string } }>('/admin/upload', fd);
                          setNewProd((prev) => ({ ...prev, imageUrl: res.data.url }));
                          addToast('Image uploaded to Cloudinary', 'success');
                        } catch (err) {
                          addToast(err instanceof Error ? err.message : 'Upload failed', 'error');
                        } finally {
                          setUploadingImage(false);
                        }
                      }}
                    />
                  </label>
                  <button type="submit" className="bg-[#063D30] px-4 py-2 uppercase tracking-wider text-white">
                    Create Product
                  </button>
                </div>
              </form>

              <div className="border border-[#063D30]/15 bg-white p-6 text-xs">
                <h3 className="font-display text-xl text-[#063D30]">Bulk CSV Import</h3>
                <textarea
                  rows={3}
                  placeholder="sku,name,slug,categorySlug,gender,metalType,metalPurity,netWeightGrams,basePriceInr"
                  value={csvImportText}
                  onChange={(e) => setCsvImportText(e.target.value)}
                  className="mt-2 w-full border border-[#063D30]/20 p-2 font-mono text-[11px]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const res = await api.post<{ data: { imported: number } }>('/admin/products/import/csv', {
                        csvText: csvImportText,
                      });
                      addToast(`Imported ${res.data.imported} product(s)`, 'success');
                      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
                      setCsvImportText('');
                    } catch (err) {
                      addToast(err instanceof Error ? err.message : 'Import failed', 'error');
                    }
                  }}
                  className="mt-2 border border-[#063D30] px-4 py-1.5 uppercase tracking-wider text-[#063D30]"
                >
                  Import CSV Rows
                </button>
              </div>

              <div className="overflow-x-auto border border-[#063D30]/15 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#063D30]/15 bg-[#FAF7EF] text-[#063D30]">
                    <tr>
                      <th className="p-3">SKU</th>
                      <th className="p-3">Product</th>
                      <th className="p-3">Purity</th>
                      <th className="p-3">Base Price</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#063D30]/10">
                    {(adminProductsRes?.data || []).map((p) => (
                      <tr key={p._id}>
                        <td className="p-3 font-mono">{p.sku}</td>
                        <td className="p-3 font-medium">{p.name}</td>
                        <td className="p-3">{p.metalPurity}</td>
                        <td className="p-3">{formatMoneyMinor(p.basePriceMinor)}</td>
                        <td className="p-3 uppercase">{p.status}</td>
                        <td className="p-3">
                          <button
                            type="button"
                            onClick={async () => {
                              await api.patch(`/admin/products/${p._id}`, {
                                status: p.status === 'published' ? 'draft' : 'published',
                              });
                              queryClient.invalidateQueries({ queryKey: ['admin-products'] });
                            }}
                            className="text-[#063D30] underline"
                          >
                            {p.status === 'published' ? 'Unpublish' : 'Publish'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 3. INVENTORY */}
          {tab === 'inventory' && (
            <div className="space-y-6">
              <h1 className="font-display text-3xl text-[#063D30]">Variant Inventory &amp; Logs</h1>
              <div className="overflow-x-auto border border-[#063D30]/15 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#063D30]/15 bg-[#FAF7EF]">
                    <tr>
                      <th className="p-3">Variant SKU</th>
                      <th className="p-3">Product</th>
                      <th className="p-3">Finish / Size</th>
                      <th className="p-3">Stock</th>
                      <th className="p-3">Quick Adjust</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#063D30]/10">
                    {(adminProductsRes?.data || []).flatMap((p) =>
                      (p.variants || []).map((v) => (
                        <tr key={v._id}>
                          <td className="p-3 font-mono">{v.sku}</td>
                          <td className="p-3">{p.name}</td>
                          <td className="p-3">{v.metalColor} {v.size || ''}</td>
                          <td className="p-3 font-semibold">{v.stockQuantity}</td>
                          <td className="p-3 flex gap-2">
                            <button
                              type="button"
                              onClick={() => adjustInventory.mutate({ variantId: v._id, delta: 5, reason: 'restock' })}
                              className="border border-[#063D30] px-2 py-1 text-[#063D30]"
                            >
                              +5 Restock
                            </button>
                            <button
                              type="button"
                              onClick={() => adjustInventory.mutate({ variantId: v._id, delta: -1, reason: 'manual_adjustment' })}
                              className="border border-[#063D30]/30 px-2 py-1"
                            >
                              -1
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
              <div className="border border-[#063D30]/15 bg-white p-5 text-xs">
                <h2 className="font-display text-2xl text-[#063D30]">Recent Inventory Movements</h2>
                <div className="mt-3 space-y-1.5">
                  {(invLogsRes?.data || []).slice(0, 15).map((l) => (
                    <div key={l._id} className="flex justify-between border-b border-[#063D30]/10 pb-1">
                      <span>{l.variantId?.sku}: {l.change > 0 ? `+${l.change}` : l.change} ({l.reason}) → Stock {l.newQty}</span>
                      <span className="text-[#10251E]/55">{new Date(l.createdAt).toLocaleString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 4. ORDERS & COD */}
          {tab === 'orders' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="font-display text-3xl text-[#063D30]">Orders, Shipping &amp; COD Collections</h1>
                <select
                  value={orderStatusFilter}
                  onChange={(e) => setOrderStatusFilter(e.target.value)}
                  className="border border-[#063D30]/20 bg-white px-3 py-2 text-xs"
                >
                  <option value="all">All Statuses</option>
                  <option value="order_placed">Order Placed</option>
                  <option value="awaiting_verification">Awaiting Verification</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="shipped">Shipped</option>
                  <option value="delivered">Delivered</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              <div className="space-y-4">
                {(ordersRes?.data || []).map((o) => (
                  <div key={o._id} className="border border-[#063D30]/15 bg-white p-5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#063D30]/10 pb-3">
                      <div>
                        <p className="font-semibold text-[#063D30]">
                          {o.orderNumber} — {o.customerInfo.name} ({o.customerInfo.email})
                        </p>
                        <p className="text-[#10251E]/65">
                          {o.shippingAddress.city}, {o.shippingAddress.countryCode} • Total: {formatMoneyMinor(o.pricingSummary.grandTotalMinor)} • COD: <strong className="uppercase">{o.paymentStatus}</strong>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {o.orderStatus === 'awaiting_verification' && (
                          <button
                            type="button"
                            onClick={() =>
                              updateOrder.mutate({
                                orderNumber: o.orderNumber,
                                body: { approveVerification: true, note: 'Approved by Admin' },
                              })
                            }
                            className="inline-flex items-center gap-1 bg-[#C9A45C] px-3 py-1.5 font-semibold text-[#10251E]"
                          >
                            <FileCheck2 className="h-3.5 w-3.5" /> Approve Verification
                          </button>
                        )}
                        <select
                          value={o.orderStatus}
                          onChange={(e) =>
                            updateOrder.mutate({
                              orderNumber: o.orderNumber,
                              body: { orderStatus: e.target.value },
                            })
                          }
                          className="border border-[#063D30]/25 px-2 py-1"
                        >
                          {['order_placed', 'awaiting_verification', 'confirmed', 'processing', 'packed', 'shipped', 'out_for_delivery', 'delivered', 'cancelled', 'returned'].map((st) => (
                            <option key={st} value={st}>{st}</option>
                          ))}
                        </select>
                        <select
                          value={o.paymentStatus}
                          onChange={(e) =>
                            updateOrder.mutate({
                              orderNumber: o.orderNumber,
                              body: { paymentStatus: e.target.value },
                            })
                          }
                          className="border border-[#063D30]/25 px-2 py-1"
                        >
                          {['pending', 'collected', 'failed', 'reconciled'].map((ps) => (
                            <option key={ps} value={ps}>COD: {ps}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <input
                        placeholder="Courier (e.g. Sequel Logistics)"
                        defaultValue={o.shipment?.courierName || ''}
                        id={`courier-${o.orderNumber}`}
                        className="border border-[#063D30]/20 px-2.5 py-1.5"
                      />
                      <input
                        placeholder="Tracking Number"
                        defaultValue={o.shipment?.trackingNumber || ''}
                        id={`track-${o.orderNumber}`}
                        className="border border-[#063D30]/20 px-2.5 py-1.5"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const cEl = document.getElementById(`courier-${o.orderNumber}`) as HTMLInputElement;
                          const tEl = document.getElementById(`track-${o.orderNumber}`) as HTMLInputElement;
                          updateOrder.mutate({
                            orderNumber: o.orderNumber,
                            body: {
                              courierName: cEl?.value,
                              trackingNumber: tEl?.value,
                              orderStatus: 'shipped',
                            },
                          });
                        }}
                        className="border border-[#063D30] px-3 py-1.5 text-[#063D30]"
                      >
                        Save Tracking &amp; Mark Shipped
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 5. CUSTOMERS */}
          {tab === 'customers' && (
            <div className="border border-[#063D30]/15 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#063D30]/15 bg-[#FAF7EF]">
                  <tr>
                    <th className="p-3">Customer</th>
                    <th className="p-3">Email</th>
                    <th className="p-3">Status</th>
                    <th className="p-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#063D30]/10">
                  {(customersRes?.data || []).map((c) => (
                    <tr key={c._id}>
                      <td className="p-3 font-medium">{c.name}</td>
                      <td className="p-3">{c.email}</td>
                      <td className="p-3 uppercase">{c.status}</td>
                      <td className="p-3">
                        <button
                          type="button"
                          onClick={async () => {
                            await api.patch(`/admin/customers/${c._id}/status`, {
                              status: c.status === 'active' ? 'suspended' : 'active',
                            });
                            queryClient.invalidateQueries({ queryKey: ['admin-customers'] });
                          }}
                          className="text-[#063D30] underline"
                        >
                          {c.status === 'active' ? 'Suspend' : 'Activate'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* 6. METAL RATES, COUPONS, SECTIONS & REVIEWS */}
          {tab === 'marketing' && (
            <div className="space-y-6">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateMetalRate.mutate();
                }}
                className="border border-[#063D30]/15 bg-white p-6 text-xs space-y-3"
              >
                <h2 className="font-display text-2xl text-[#063D30]">Update Live Gold / Metal Rate</h2>
                <div className="flex flex-wrap gap-3">
                  <select value={rateForm.purity} onChange={(e) => setRateForm({ ...rateForm, purity: e.target.value })} className="border border-[#063D30]/20 px-3 py-2">
                    {['14K', '18K', '22K', '24K', 'Platinum'].map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                  <input type="number" value={rateForm.ratePerGramInr} onChange={(e) => setRateForm({ ...rateForm, ratePerGramInr: Number(e.target.value) })} className="border border-[#063D30]/20 px-3 py-2" />
                  <button type="submit" className="bg-[#063D30] px-5 py-2 uppercase tracking-wider text-white">
                    Publish New Rate
                  </button>
                </div>
              </form>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="border border-[#063D30]/15 bg-white p-6 text-xs">
                  <h3 className="font-display text-2xl text-[#063D30]">Homepage Section Visibility</h3>
                  <div className="mt-3 space-y-2">
                    {(sectionsRes?.data || []).map((s) => (
                      <label key={s.key} className="flex items-center justify-between border-b border-[#063D30]/10 py-1.5">
                        <span>{s.title}</span>
                        <input
                          type="checkbox"
                          checked={s.isVisible}
                          onChange={async (e) => {
                            await api.patch(`/admin/cms/sections/${s.key}`, { isVisible: e.target.checked });
                            queryClient.invalidateQueries({ queryKey: ['admin-sections'] });
                            queryClient.invalidateQueries({ queryKey: ['site-content'] });
                          }}
                        />
                      </label>
                    ))}
                  </div>
                </div>

                <div className="space-y-6">
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      await api.post('/admin/coupons', {
                        ...couponForm,
                        minOrderMinor: couponForm.minOrderInr * 100,
                        validFrom: new Date(),
                        validUntil: new Date(Date.now() + 90 * 86400 * 1000),
                      });
                      queryClient.invalidateQueries({ queryKey: ['admin-coupons'] });
                      addToast('Coupon created', 'success');
                      setCouponForm({ ...couponForm, code: '', description: '' });
                    }}
                    className="border border-[#063D30]/15 bg-white p-6 text-xs space-y-2.5"
                  >
                    <h3 className="font-display text-2xl text-[#063D30]">Coupons</h3>
                    <div className="flex gap-2">
                      <input required placeholder="CODE" value={couponForm.code} onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value.toUpperCase() })} className="flex-1 border border-[#063D30]/20 px-2.5 py-1.5" />
                      <input required type="number" placeholder="%" value={couponForm.discountValue} onChange={(e) => setCouponForm({ ...couponForm, discountValue: Number(e.target.value) })} className="w-20 border border-[#063D30]/20 px-2.5 py-1.5" />
                      <button type="submit" className="bg-[#063D30] px-4 py-1.5 text-white">Add</button>
                    </div>
                    {(couponsRes?.data || []).map((c) => (
                      <div key={c._id} className="flex justify-between border-t border-[#063D30]/10 pt-1.5">
                        <strong>{c.code}</strong>
                        <span>{c.discountValue}{c.discountType === 'percent' ? '%' : ' minor'} (Used {c.usedCount})</span>
                      </div>
                    ))}
                  </form>

                  <div className="border border-[#063D30]/15 bg-white p-6 text-xs space-y-2">
                    <h3 className="font-display text-2xl text-[#063D30]">Review Moderation</h3>
                    {(reviewsRes?.data || []).map((r) => (
                      <div key={r._id} className="border-b border-[#063D30]/10 pb-2">
                        <p className="font-semibold">{r.title} ({r.rating}★) — {r.status}</p>
                        <div className="mt-1 flex gap-2">
                          <button type="button" onClick={async () => { await api.patch(`/admin/reviews/${r._id}`, { status: 'approved' }); queryClient.invalidateQueries({ queryKey: ['admin-reviews'] }); }} className="text-[#063D30] underline">Approve</button>
                          <button type="button" onClick={async () => { await api.patch(`/admin/reviews/${r._id}`, { status: 'rejected' }); queryClient.invalidateQueries({ queryKey: ['admin-reviews'] }); }} className="text-red-700 underline">Reject</button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 7. CONCIERGE ENQUIRIES & RETURNS */}
          {tab === 'concierge' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <div className="border border-[#063D30]/15 bg-white p-6 text-xs space-y-3">
                <h2 className="font-display text-2xl text-[#063D30]">Customer Enquiries</h2>
                {(enquiriesRes?.data || []).map((e) => (
                  <div key={e._id} className="border border-[#063D30]/12 p-3">
                    <p className="font-semibold">{e.enquiryNumber} ({e.type}) — {e.subject}</p>
                    <p className="text-[#10251E]/75">{e.name} ({e.email}): {e.message}</p>
                    <select
                      value={e.status}
                      onChange={async (ev) => {
                        await api.patch(`/admin/enquiries/${e._id}`, { status: ev.target.value });
                        queryClient.invalidateQueries({ queryKey: ['admin-enquiries'] });
                      }}
                      className="mt-2 border border-[#063D30]/20 px-2 py-1"
                    >
                      <option value="new">New</option>
                      <option value="in_progress">In Progress</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                ))}
              </div>

              <div className="border border-[#063D30]/15 bg-white p-6 text-xs space-y-3">
                <h2 className="font-display text-2xl text-[#063D30]">Return &amp; Cancellation Requests</h2>
                {(returnsRes?.data || []).map((r) => (
                  <div key={r._id} className="border border-[#063D30]/12 p-3">
                    <p className="font-semibold">{r.requestNumber} ({r.type}) — {r.status}</p>
                    <p>{r.reason}</p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" onClick={async () => { await api.patch(`/admin/returns/${r._id}`, { status: 'approved' }); queryClient.invalidateQueries({ queryKey: ['admin-returns'] }); }} className="border border-[#063D30] px-2 py-1">Approve</button>
                      <button type="button" onClick={async () => { await api.patch(`/admin/returns/${r._id}`, { status: 'rejected' }); queryClient.invalidateQueries({ queryKey: ['admin-returns'] }); }} className="border border-red-300 px-2 py-1 text-red-700">Reject</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 8. AUDIT LOGS */}
          {tab === 'audit' && (
            <div className="border border-[#063D30]/15 bg-white p-6 text-xs space-y-2">
              <h1 className="font-display text-3xl text-[#063D30]">Administrative Audit Logs</h1>
              {(auditRes?.data || []).map((log) => (
                <div key={log._id} className="flex justify-between border-b border-[#063D30]/10 py-2">
                  <span>
                    <strong>{log.action}</strong> ({log.actorEmail}) — {log.summary}
                  </span>
                  <span className="text-[#10251E]/55">{new Date(log.createdAt).toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
