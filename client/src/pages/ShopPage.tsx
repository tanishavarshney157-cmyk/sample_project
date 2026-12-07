import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Filter, LayoutGrid, List, RotateCcw, X } from 'lucide-react';
import { api } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import type { Category, Collection, Product } from '../types';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { PageMeta } from '../components/PageMeta';
import { ProductCard } from '../components/ProductCard';
import { QuickViewModal } from '../components/QuickViewModal';

export function ShopPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const user = useAppStore((s) => s.user);
  const addToast = useAppStore((s) => s.addToast);
  const setMiniCartOpen = useAppStore((s) => s.setMiniCartOpen);

  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  const queryStr = searchParams.toString();

  const { data: productsRes, isLoading } = useQuery({
    queryKey: ['products-catalogue', queryStr],
    queryFn: () =>
      api.get<{
        data: Product[];
        meta: { page: number; limit: number; total: number; totalPages: number };
      }>(`/products?${queryStr}`),
  });

  const { data: catRes } = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.get<{ data: Category[] }>('/categories'),
  });

  const { data: colRes } = useQuery({
    queryKey: ['collections'],
    queryFn: () => api.get<{ data: Collection[] }>('/collections'),
  });

  const { data: wishlistRes } = useQuery({
    queryKey: ['wishlist'],
    queryFn: () => api.get<{ data: Product[] }>('/wishlist'),
    enabled: Boolean(user),
  });

  const addToCart = useMutation({
    mutationFn: (payload: { productId: string; variantId: string; quantity: number }) =>
      api.post('/cart/items', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      addToast('Added to your VASTA shopping bag', 'success');
      setMiniCartOpen(true);
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  const toggleWishlist = useMutation({
    mutationFn: async (product: Product) => {
      if (!user) throw new Error('Sign in to save items to your wishlist.');
      const saved = wishlistRes?.data?.some((w) => w._id === product._id);
      if (saved) return api.delete(`/wishlist/items/${product._id}`);
      return api.post('/wishlist/items', { productId: product._id });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      addToast('Wishlist updated', 'success');
    },
    onError: (err: Error) => addToast(err.message, 'info'),
  });

  const updateParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(searchParams);
    if (!value) next.delete(key);
    else next.set(key, value);
    if (key !== 'page') next.delete('page');
    setSearchParams(next);
  };

  const resetAllFilters = () => {
    setSearchParams({});
  };

  const products = productsRes?.data || [];
  const meta = productsRes?.meta || { page: 1, limit: 16, total: 0, totalPages: 1 };
  const wishlistedIds = new Set((wishlistRes?.data || []).map((w) => w._id));

  const filterPanel = (
    <div className="space-y-6 text-xs">
      <div className="flex items-center justify-between border-b border-[#063D30]/15 pb-3">
        <h2 className="font-display text-2xl text-[#063D30]">Refine Selection</h2>
        <button
          type="button"
          onClick={resetAllFilters}
          className="inline-flex items-center gap-1 text-[11px] uppercase tracking-wider text-[#C9A45C] hover:text-[#063D30]"
        >
          <RotateCcw className="h-3 w-3" /> Reset
        </button>
      </div>

      {/* Category */}
      <div>
        <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#10251E]/60">
          Category
        </label>
        <select
          value={searchParams.get('category') || ''}
          onChange={(e) => updateParam('category', e.target.value || null)}
          className="mt-2 w-full border border-[#063D30]/20 bg-white px-3 py-2"
        >
          <option value="">All Categories</option>
          {(catRes?.data || []).map((c) => (
            <option key={c._id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Collection */}
      <div>
        <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#10251E]/60">
          Collection
        </label>
        <select
          value={searchParams.get('collection') || ''}
          onChange={(e) => updateParam('collection', e.target.value || null)}
          className="mt-2 w-full border border-[#063D30]/20 bg-white px-3 py-2"
        >
          <option value="">All Collections</option>
          {(colRes?.data || []).map((c) => (
            <option key={c._id} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Gender */}
      <div>
        <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#10251E]/60">
          Gender
        </label>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[
            { label: 'All', val: '' },
            { label: 'Women', val: 'women' },
            { label: 'Men', val: 'men' },
            { label: 'Unisex', val: 'unisex' },
          ].map((g) => (
            <button
              key={g.label}
              type="button"
              onClick={() => updateParam('gender', g.val || null)}
              className={`border px-2.5 py-1 ${
                (searchParams.get('gender') || '') === g.val
                  ? 'border-[#063D30] bg-[#063D30] text-white'
                  : 'border-[#063D30]/20 bg-white'
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {/* Gold Purity */}
      <div>
        <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#10251E]/60">
          Purity
        </label>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {['14K', '18K', '22K', '24K', 'Platinum'].map((p) => (
            <button
              key={p}
              type="button"
              onClick={() =>
                updateParam('purity', searchParams.get('purity') === p ? null : p)
              }
              className={`border px-2.5 py-1 ${
                searchParams.get('purity') === p
                  ? 'border-[#063D30] bg-[#063D30] text-white'
                  : 'border-[#063D30]/20 bg-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Metal Type & Colour */}
      <div>
        <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#10251E]/60">
          Metal Type
        </label>
        <select
          value={searchParams.get('metalType') || ''}
          onChange={(e) => updateParam('metalType', e.target.value || null)}
          className="mt-2 w-full border border-[#063D30]/20 bg-white px-3 py-2"
        >
          <option value="">All Metal Types</option>
          <option value="Gold">Gold</option>
          <option value="Gold & Diamond">Gold &amp; Diamond</option>
          <option value="Platinum">Platinum</option>
        </select>
      </div>

      <div>
        <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#10251E]/60">
          Metal Colour
        </label>
        <select
          value={searchParams.get('metalColor') || ''}
          onChange={(e) => updateParam('metalColor', e.target.value || null)}
          className="mt-2 w-full border border-[#063D30]/20 bg-white px-3 py-2"
        >
          <option value="">All Colours</option>
          <option value="Yellow Gold">Yellow Gold</option>
          <option value="Rose Gold">Rose Gold</option>
          <option value="White Gold">White Gold</option>
          <option value="Platinum">Platinum</option>
        </select>
      </div>

      {/* Price Range */}
      <div>
        <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#10251E]/60">
          Price Range (INR)
        </label>
        <div className="mt-2 grid grid-cols-2 gap-2">
          <input
            type="number"
            placeholder="Min ₹"
            value={searchParams.get('priceMin') || ''}
            onChange={(e) => updateParam('priceMin', e.target.value || null)}
            className="border border-[#063D30]/20 bg-white px-2.5 py-1.5"
          />
          <input
            type="number"
            placeholder="Max ₹"
            value={searchParams.get('priceMax') || ''}
            onChange={(e) => updateParam('priceMax', e.target.value || null)}
            className="border border-[#063D30]/20 bg-white px-2.5 py-1.5"
          />
        </div>
      </div>

      {/* Diamond Clarity & Weight */}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#10251E]/60">
            Diamond Clarity
          </label>
          <select
            value={searchParams.get('diamondClarity') || ''}
            onChange={(e) => updateParam('diamondClarity', e.target.value || null)}
            className="mt-2 w-full border border-[#063D30]/20 bg-white px-2 py-2"
          >
            <option value="">Any</option>
            <option value="IF">IF</option>
            <option value="VVS1">VVS1</option>
            <option value="VVS2">VVS2</option>
            <option value="VS1">VS1</option>
          </select>
        </div>
        <div>
          <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#10251E]/60">
            Diamond Color
          </label>
          <select
            value={searchParams.get('diamondColor') || ''}
            onChange={(e) => updateParam('diamondColor', e.target.value || null)}
            className="mt-2 w-full border border-[#063D30]/20 bg-white px-2 py-2"
          >
            <option value="">Any</option>
            <option value="D">D</option>
            <option value="EF">EF</option>
            <option value="FG">FG</option>
            <option value="GH">GH</option>
          </select>
        </div>
      </div>

      <div>
        <label className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[#10251E]/60">
          Occasion
        </label>
        <select
          value={searchParams.get('occasion') || ''}
          onChange={(e) => updateParam('occasion', e.target.value || null)}
          className="mt-2 w-full border border-[#063D30]/20 bg-white px-3 py-2"
        >
          <option value="">All Occasions</option>
          <option value="Engagement">Engagement</option>
          <option value="Wedding">Wedding</option>
          <option value="Bridal">Bridal</option>
          <option value="Anniversary">Anniversary</option>
          <option value="Festive">Festive</option>
          <option value="Daily Wear">Daily Wear</option>
          <option value="Gifting">Gifting</option>
        </select>
      </div>

      <div className="space-y-2 border-t border-[#063D30]/10 pt-3">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={searchParams.get('inStock') === 'true'}
            onChange={(e) => updateParam('inStock', e.target.checked ? 'true' : null)}
          />
          <span>In Stock Only</span>
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={searchParams.get('hasDiscount') === 'true'}
            onChange={(e) => updateParam('hasDiscount', e.target.checked ? 'true' : null)}
          />
          <span>Special Offers Only</span>
        </label>
      </div>
    </div>
  );

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-10 md:px-10">
      <PageMeta
        title="Jewellery Catalogue | VASTA"
        description="Browse VASTA luxury gold, diamond, bridal, and men's jewellery with advanced filters."
        canonicalPath="/shop"
      />
      <Breadcrumbs items={[{ label: 'Catalogue' }]} />

      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#063D30]/15 pb-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.25em] text-[#C9A45C]">
            VASTA Collection Vault
          </p>
          <h1 className="mt-1 font-display text-4xl text-[#063D30] sm:text-5xl">
            Fine Gold &amp; Diamond Catalogue
          </h1>
          <p className="mt-2 text-xs text-[#10251E]/65">
            Showing {products.length} of {meta.total} curated sample pieces
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="inline-flex items-center gap-1.5 border border-[#063D30]/25 bg-white px-4 py-2 text-xs uppercase tracking-wider text-[#063D30] lg:hidden"
          >
            <Filter className="h-3.5 w-3.5" /> Filters
          </button>

          <select
            aria-label="Sort products"
            value={searchParams.get('sort') || 'recommended'}
            onChange={(e) => updateParam('sort', e.target.value)}
            className="border border-[#063D30]/20 bg-white px-3 py-2 text-xs text-[#10251E]"
          >
            <option value="recommended">Recommended</option>
            <option value="newest">Newest Arrivals</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="bestselling">Bestselling</option>
            <option value="rating">Highest Rated</option>
          </select>

          <div className="inline-flex border border-[#063D30]/20 bg-white">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-2 ${viewMode === 'grid' ? 'bg-[#063D30] text-white' : 'text-[#063D30]'}`}
            >
              <LayoutGrid className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`p-2 ${viewMode === 'list' ? 'bg-[#063D30] text-white' : 'text-[#063D30]'}`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="hidden lg:col-span-3 lg:block">{filterPanel}</aside>

        <div className="lg:col-span-9">
          {isLoading ? (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="h-96 animate-pulse border border-[#063D30]/10 bg-white/70" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="border border-[#063D30]/15 bg-white p-12 text-center">
              <h3 className="font-display text-3xl text-[#063D30]">
                No Pieces Match Your Selected Criteria
              </h3>
              <p className="mt-2 text-xs text-[#10251E]/65">
                Try clearing one or more filters to explore the broader VASTA collection.
              </p>
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-6 bg-[#063D30] px-6 py-2.5 text-xs uppercase tracking-[0.18em] text-white"
              >
                Clear All Filters
              </button>
            </div>
          ) : (
            <div
              className={
                viewMode === 'grid'
                  ? 'grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3'
                  : 'space-y-4'
              }
            >
              {products.map((product) => (
                <ProductCard
                  key={product._id}
                  product={product}
                  layout={viewMode}
                  onQuickView={setQuickViewProduct}
                  onAddToCart={(p) => {
                    const v = p.defaultVariant || p.variants?.[0];
                    if (v) addToCart.mutate({ productId: p._id, variantId: v._id, quantity: 1 });
                  }}
                  onToggleWishlist={(p) => toggleWishlist.mutate(p)}
                  isWishlisted={wishlistedIds.has(product._id)}
                />
              ))}
            </div>
          )}

          {/* Pagination */}
          {meta.totalPages > 1 && (
            <div className="mt-10 flex items-center justify-center gap-2">
              {Array.from({ length: meta.totalPages }).map((_, idx) => {
                const pageNum = idx + 1;
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => updateParam('page', String(pageNum))}
                    className={`h-9 w-9 border text-xs ${
                      meta.page === pageNum
                        ? 'border-[#063D30] bg-[#063D30] text-white'
                        : 'border-[#063D30]/20 bg-white text-[#10251E]'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filters Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-[75] flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#10251E]/60"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <aside className="relative z-10 h-full w-80 max-w-[85vw] overflow-y-auto bg-[#FAF7EF] p-6">
            <div className="mb-4 flex justify-end">
              <button type="button" onClick={() => setMobileFiltersOpen(false)}>
                <X className="h-5 w-5 text-[#063D30]" />
              </button>
            </div>
            {filterPanel}
          </aside>
        </div>
      )}

      <QuickViewModal
        product={quickViewProduct}
        onClose={() => setQuickViewProduct(null)}
        onAddToCart={(product, variantId) =>
          addToCart.mutate({ productId: product._id, variantId, quantity: 1 })
        }
      />
    </div>
  );
}
