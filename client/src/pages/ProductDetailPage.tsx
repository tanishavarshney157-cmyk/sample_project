import { lazy, Suspense, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Box,
  Check,
  Heart,
  Image as ImageIcon,
  MessageSquare,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Star,
  Truck,
} from 'lucide-react';
import { api } from '../services/api';
import { useAppStore } from '../store/useAppStore';
import type { Product } from '../types';
import { formatMoneyMinor } from '../utils/currency';
import { Breadcrumbs } from '../components/Breadcrumbs';
import { PageMeta } from '../components/PageMeta';
import { ProductCard } from '../components/ProductCard';
import type { MetalFinish } from '../three/JewelleryGeometry';

const Product3DViewer = lazy(() =>
  import('../three/Product3DViewer').then((m) => ({ default: m.Product3DViewer }))
);

interface ProductDetailResponse extends Product {
  reviews: {
    _id: string;
    authorName: string;
    rating: number;
    title: string;
    comment: string;
    isVerifiedPurchase: boolean;
    createdAt: string;
  }[];
  relatedProducts: Product[];
}

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const user = useAppStore((s) => s.user);
  const currency = useAppStore((s) => s.currency);
  const currencyRates = useAppStore((s) => s.currencyRates);
  const addToast = useAppStore((s) => s.addToast);
  const setMiniCartOpen = useAppStore((s) => s.setMiniCartOpen);

  const [mediaTab, setMediaTab] = useState<'gallery' | '3d'>('gallery');
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [pinCountry, setPinCountry] = useState('IN');
  const [pinCode, setPinCode] = useState('');
  const [deliveryQuote, setDeliveryQuote] = useState<{
    serviceable: boolean;
    codEligible: boolean;
    estimatedDeliveryText: string;
    reason?: string;
  } | null>(null);
  const [showSizeGuide, setShowSizeGuide] = useState(false);

  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', comment: '' });

  const { data, isLoading, error } = useQuery({
    queryKey: ['product', slug],
    queryFn: () => api.get<{ data: ProductDetailResponse }>(`/products/${slug}`),
    enabled: Boolean(slug),
  });

  const product = data?.data;

  const defaultVarId = product?.defaultVariant?._id;
  const firstVarId = product?.variants?.[0]?._id;
  const prodId = product?._id;

  useEffect(() => {
    if (defaultVarId) {
      setSelectedVariantId(defaultVarId);
    } else if (firstVarId) {
      setSelectedVariantId(firstVarId);
    }
    setActiveImageIdx(0);
    setMediaTab('gallery');
    setDeliveryQuote(null);
  }, [prodId, defaultVarId, firstVarId]);

  const addToCart = useMutation({
    mutationFn: (payload: { productId: string; variantId: string; quantity: number }) =>
      api.post('/cart/items', payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['cart'] });
      addToast('Added to your VASTA bag', 'success');
      setMiniCartOpen(true);
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  const addToWishlist = useMutation({
    mutationFn: () => {
      if (!user) throw new Error('Please sign in to save pieces to your wishlist.');
      return api.post('/wishlist/items', { productId: product!._id, variantId: selectedVariantId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
      addToast('Saved to wishlist', 'success');
    },
    onError: (err: Error) => addToast(err.message, 'info'),
  });

  const submitReview = useMutation({
    mutationFn: () =>
      api.post('/reviews', {
        productId: product!._id,
        ...reviewForm,
      }),
    onSuccess: () => {
      addToast('Thank you. Your review has been submitted for moderation.', 'success');
      setReviewForm({ rating: 5, title: '', comment: '' });
    },
    onError: (err: Error) => addToast(err.message, 'error'),
  });

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-16">
        <div className="h-[460px] animate-pulse bg-white" />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="mx-auto max-w-3xl px-6 py-20 text-center">
        <h1 className="font-display text-4xl text-[#063D30]">Creation Not Found</h1>
        <p className="mt-3 text-sm text-[#10251E]/70">
          This piece may have been archived or moved.
        </p>
        <Link
          to="/shop"
          className="mt-6 inline-block bg-[#063D30] px-6 py-3 text-xs uppercase tracking-[0.18em] text-white"
        >
          Return to Catalogue
        </Link>
      </div>
    );
  }

  const variants = product.variants || [];
  const activeVariant =
    variants.find((v) => v._id === selectedVariantId) || product.defaultVariant || variants[0];
  const priceMinor = product.computedPriceMinor ?? product.basePriceMinor;
  const origMinor = product.computedOriginalPriceMinor;
  const breakdown = product.priceBreakdown;
  const primaryImage =
    product.images[activeImageIdx]?.url || product.images[0]?.url || '';

  const handleCheckDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinCode.trim()) return;
    try {
      const res = await api.post<{ data: typeof deliveryQuote }>('/shipping/quote', {
        countryCode: pinCountry,
        postalCode: pinCode.trim(),
        subtotalMinor: priceMinor * quantity,
      });
      setDeliveryQuote(res.data);
    } catch (err) {
      addToast(err instanceof Error ? err.message : 'Unable to verify delivery zone', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-[1400px] px-6 py-10 md:px-10">
      <PageMeta
        title={`${product.name} | VASTA`}
        description={product.shortDescription}
        canonicalPath={`/product/${product.slug}`}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Product',
          name: product.name,
          sku: product.sku,
          description: product.shortDescription,
          brand: { '@type': 'Brand', name: 'VASTA' },
          offers: {
            '@type': 'Offer',
            priceCurrency: 'INR',
            price: (priceMinor / 100).toFixed(2),
            availability:
              (activeVariant?.stockQuantity ?? 0) > 0
                ? 'https://schema.org/InStock'
                : 'https://schema.org/OutOfStock',
          },
        }}
      />

      <Breadcrumbs
        items={[
          { label: 'Catalogue', to: '/shop' },
          { label: product.name },
        ]}
      />

      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        {/* Left: Media Gallery + 3D Viewer */}
        <div className="lg:col-span-6">
          <div className="mb-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMediaTab('gallery')}
              className={`inline-flex items-center gap-1.5 border px-4 py-2 text-xs uppercase tracking-[0.16em] ${
                mediaTab === 'gallery'
                  ? 'border-[#063D30] bg-[#063D30] text-white'
                  : 'border-[#063D30]/20 bg-white text-[#10251E]'
              }`}
            >
              <ImageIcon className="h-3.5 w-3.5" /> Studio Gallery
            </button>
            {product.model3d?.enabled && (
              <button
                type="button"
                onClick={() => setMediaTab('3d')}
                className={`inline-flex items-center gap-1.5 border px-4 py-2 text-xs uppercase tracking-[0.16em] ${
                  mediaTab === '3d'
                    ? 'border-[#063D30] bg-[#063D30] text-white'
                    : 'border-[#063D30]/20 bg-white text-[#10251E]'
                }`}
              >
                <Box className="h-3.5 w-3.5 text-[#C9A45C]" /> Interactive 3D View
              </button>
            )}
          </div>

          {mediaTab === '3d' && product.model3d?.enabled ? (
            <Suspense
              fallback={
                <div className="flex h-[460px] items-center justify-center bg-[#10251E] text-xs uppercase tracking-widest text-[#E8D5AD]">
                  Loading 3D Viewer...
                </div>
              }
            >
              <Product3DViewer
                preset={product.model3d.presetType || 'solitaire-ring'}
                fallbackImage={primaryImage}
                productName={product.name}
                initialFinish={(activeVariant?.metalColor as MetalFinish) || 'Yellow Gold'}
              />
            </Suspense>
          ) : (
            <div>
              <div className="group relative aspect-square overflow-hidden border border-[#063D30]/12 bg-white">
                <img
                  src={primaryImage}
                  alt={product.name}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                />
              </div>
              {product.images.length > 1 && (
                <div className="mt-3 flex gap-3">
                  {product.images.map((img, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setActiveImageIdx(idx)}
                      className={`h-20 w-20 overflow-hidden border ${
                        activeImageIdx === idx ? 'border-[#C9A45C]' : 'border-[#063D30]/15'
                      }`}
                    >
                      <img src={img.url} alt={img.alt} className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right: Product Specs, Price Breakdown & Commerce Actions */}
        <div className="lg:col-span-6">
          <div className="flex flex-wrap items-center gap-3 text-[11px] uppercase tracking-[0.22em] text-[#C9A45C]">
            <span>SKU: {activeVariant?.sku || product.sku}</span>
            <span>•</span>
            <span>{product.metalPurity} {product.metalType}</span>
            {product.isDemoSample && (
              <>
                <span>•</span>
                <span className="bg-[#063D30] px-2 py-0.5 text-[10px] text-[#E8D5AD]">
                  Sample Listing
                </span>
              </>
            )}
          </div>

          <h1 className="mt-2 font-display text-4xl text-[#063D30] sm:text-5xl">
            {product.name}
          </h1>

          <div className="mt-4 flex flex-wrap items-baseline gap-3 border-b border-[#063D30]/12 pb-5">
            <span className="text-3xl font-semibold text-[#10251E]">
              {formatMoneyMinor(priceMinor, currency, currencyRates)}
            </span>
            {product.discountPercent > 0 && origMinor && (
              <>
                <span className="text-base text-[#10251E]/45 line-through">
                  {formatMoneyMinor(origMinor, currency, currencyRates)}
                </span>
                <span className="bg-[#063D30] px-2.5 py-0.5 text-[11px] uppercase tracking-wider text-[#E8D5AD]">
                  Save {product.discountPercent}%
                </span>
              </>
            )}
            <span className="text-xs text-[#10251E]/60">
              {currency !== 'INR'
                ? '(Indicative display conversion from INR base)'
                : '(Incl. of 3% GST)'}
            </span>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-[#10251E]/80">{product.description}</p>

          {/* Variant Selector */}
          {variants.length > 0 && (
            <div className="mt-6 space-y-4">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="uppercase tracking-[0.18em] text-[#10251E]/70">
                    Finish &amp; Size Variant
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowSizeGuide(!showSizeGuide)}
                    className="text-[#063D30] underline hover:text-[#C9A45C]"
                  >
                    Size Guide
                  </button>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {variants.map((v) => (
                    <button
                      key={v._id}
                      type="button"
                      onClick={() => setSelectedVariantId(v._id)}
                      className={`border px-3.5 py-2 text-xs transition ${
                        activeVariant?._id === v._id
                          ? 'border-[#063D30] bg-[#063D30] text-white'
                          : 'border-[#063D30]/20 bg-white text-[#10251E] hover:border-[#C9A45C]'
                      }`}
                    >
                      {v.metalColor}
                      {v.size ? ` — ${v.size}` : ''} ({v.stockQuantity > 0 ? `${v.stockQuantity} left` : 'Out'})
                    </button>
                  ))}
                </div>
              </div>

              {showSizeGuide && (
                <div className="border border-[#C9A45C]/40 bg-white p-4 text-xs text-[#10251E]/80">
                  <p className="font-semibold text-[#063D30]">Quick Ring &amp; Bangle Sizing</p>
                  <p className="mt-1">
                    Indian Ring Sizes 10–16 correspond to 15.9mm–17.8mm inner diameter. Bangle
                    sizes 2.4, 2.6, and 2.8 represent inches of inner diameter.{' '}
                    <Link to="/guides/ring-size" className="text-[#063D30] underline">
                      Open Full Size Guide
                    </Link>
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Quantity & Primary CTAs */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <div className="flex items-center border border-[#063D30]/25 bg-white">
              <button
                type="button"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="px-3.5 py-3 text-sm"
              >
                -
              </button>
              <span className="px-4 text-sm font-medium">{quantity}</span>
              <button
                type="button"
                onClick={() =>
                  setQuantity((q) => Math.min(activeVariant?.stockQuantity || 5, q + 1))
                }
                className="px-3.5 py-3 text-sm"
              >
                +
              </button>
            </div>

            <button
              type="button"
              disabled={!activeVariant || activeVariant.stockQuantity < 1}
              onClick={() =>
                activeVariant &&
                addToCart.mutate({
                  productId: product._id,
                  variantId: activeVariant._id,
                  quantity,
                })
              }
              className="flex-1 bg-[#063D30] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#FAF7EF] transition hover:bg-[#10251E] disabled:opacity-45"
            >
              {activeVariant && activeVariant.stockQuantity > 0 ? 'Add to Shopping Bag' : 'Out of Stock'}
            </button>

            <button
              type="button"
              disabled={!activeVariant || activeVariant.stockQuantity < 1}
              onClick={() => {
                if (!activeVariant) return;
                addToCart.mutate(
                  { productId: product._id, variantId: activeVariant._id, quantity },
                  { onSuccess: () => navigate('/checkout') }
                );
              }}
              className="border border-[#063D30] bg-[#C9A45C] px-6 py-3.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#10251E] transition hover:bg-[#E8D5AD] disabled:opacity-45"
            >
              Buy Now (COD)
            </button>

            <button
              type="button"
              onClick={() => addToWishlist.mutate()}
              aria-label="Save to wishlist"
              className="border border-[#063D30]/25 bg-white p-3.5 text-[#063D30] hover:border-[#C9A45C]"
            >
              <Heart className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap gap-4 text-xs text-[#063D30]">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard?.writeText(window.location.href);
                addToast('Product link copied to clipboard', 'info');
              }}
              className="inline-flex items-center gap-1.5 hover:underline"
            >
              <Share2 className="h-3.5 w-3.5" /> Share Piece
            </button>
            <Link
              to={`/contact?type=product&product=${encodeURIComponent(product.name)}`}
              className="inline-flex items-center gap-1.5 hover:underline"
            >
              <MessageSquare className="h-3.5 w-3.5" /> Concierge / Custom Enquiry
            </Link>
          </div>

          {/* Delivery & COD Checker */}
          <div className="mt-6 border border-[#063D30]/15 bg-white p-4">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#063D30]">
              <Truck className="h-4 w-4 text-[#C9A45C]" /> Check Delivery &amp; COD Availability
            </p>
            <form onSubmit={handleCheckDelivery} className="mt-3 flex flex-wrap gap-2">
              <select
                value={pinCountry}
                onChange={(e) => setPinCountry(e.target.value)}
                className="border border-[#063D30]/20 px-2.5 py-2 text-xs"
              >
                <option value="IN">India (IN)</option>
                <option value="AE">UAE (AE)</option>
                <option value="US">USA (US)</option>
                <option value="GB">UK (GB)</option>
                <option value="SG">Singapore (SG)</option>
              </select>
              <input
                type="text"
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value)}
                placeholder="Postal / PIN Code (e.g. 400001)"
                className="flex-1 border border-[#063D30]/20 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="bg-[#063D30] px-4 py-2 text-xs uppercase tracking-wider text-white"
              >
                Check
              </button>
            </form>
            {deliveryQuote && (
              <div className="mt-3 text-xs">
                {deliveryQuote.serviceable ? (
                  <p className="flex items-center gap-1.5 text-[#063D30]">
                    <Check className="h-4 w-4 text-[#C9A45C]" />
                    <span>
                      Est. Delivery: <strong>{deliveryQuote.estimatedDeliveryText}</strong> •{' '}
                      {deliveryQuote.codEligible
                        ? 'Cash on Delivery Eligible'
                        : deliveryQuote.reason || 'COD Unavailable — Enquiry Supported'}
                    </span>
                  </p>
                ) : (
                  <p className="text-amber-800">{deliveryQuote.reason}</p>
                )}
              </div>
            )}
          </div>

          {/* Transparent Price Breakdown */}
          {breakdown && (
            <div className="mt-6 border border-[#063D30]/15 bg-white p-5">
              <h3 className="font-display text-2xl text-[#063D30]">Transparent Price Breakdown</h3>
              <dl className="mt-3 space-y-2 text-xs text-[#10251E]/80">
                <div className="flex justify-between">
                  <dt>
                    Gold / Metal Value ({product.metalPurity}, {breakdown.netWeightGrams}g @{' '}
                    {formatMoneyMinor(breakdown.metalRateMinor, currency, currencyRates)}/g)
                  </dt>
                  <dd>{formatMoneyMinor(breakdown.metalValueMinor, currency, currencyRates)}</dd>
                </div>
                {breakdown.diamondValueMinor > 0 && (
                  <div className="flex justify-between">
                    <dt>Diamonds &amp; Precious Stones</dt>
                    <dd>{formatMoneyMinor(breakdown.diamondValueMinor, currency, currencyRates)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt>Craftsmanship &amp; Making Charges</dt>
                  <dd>{formatMoneyMinor(breakdown.makingChargeMinor, currency, currencyRates)}</dd>
                </div>
                {breakdown.discountMinor > 0 && (
                  <div className="flex justify-between text-[#063D30]">
                    <dt>Offer Discount</dt>
                    <dd>-{formatMoneyMinor(breakdown.discountMinor, currency, currencyRates)}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt>Statutory Tax (GST 3%)</dt>
                  <dd>{formatMoneyMinor(breakdown.taxMinor, currency, currencyRates)}</dd>
                </div>
                <div className="flex justify-between border-t border-[#063D30]/15 pt-2 text-sm font-semibold text-[#063D30]">
                  <dt>Final Unit Price</dt>
                  <dd>{formatMoneyMinor(breakdown.finalUnitPriceMinor, currency, currencyRates)}</dd>
                </div>
              </dl>
            </div>
          )}

          {/* Specifications & Honest Certification Notice */}
          <div className="mt-6 grid grid-cols-2 gap-3 border border-[#063D30]/15 bg-white p-5 text-xs">
            <div>
              <span className="text-[#10251E]/55">Net Metal Weight</span>
              <p className="font-medium text-[#10251E]">{product.netWeightGrams} g</p>
            </div>
            <div>
              <span className="text-[#10251E]/55">Gross Weight</span>
              <p className="font-medium text-[#10251E]">{product.grossWeightGrams} g</p>
            </div>
            {product.diamondWeightCarats && (
              <>
                <div>
                  <span className="text-[#10251E]/55">Diamond Weight</span>
                  <p className="font-medium text-[#10251E]">{product.diamondWeightCarats} ct</p>
                </div>
                <div>
                  <span className="text-[#10251E]/55">Clarity / Color / Cut</span>
                  <p className="font-medium text-[#10251E]">
                    {product.diamondClarity} • {product.diamondColor} • {product.diamondCut}
                  </p>
                </div>
              </>
            )}
          </div>

          <div className="mt-4 flex items-start gap-3 border border-[#C9A45C]/40 bg-[#FAF7EF] p-4 text-xs text-[#10251E]/80">
            {product.certification?.isVerified ? (
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#063D30]" />
            ) : (
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-[#C9A45C]" />
            )}
            <div>
              <p className="font-semibold text-[#063D30]">
                {product.certification?.isVerified
                  ? `Verified ${product.certification.authority} (${product.certification.hallmarkType})`
                  : 'Certification Verification Notice'}
              </p>
              <p className="mt-1">{product.certification?.note}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Customer Reviews */}
      <section className="mt-16 border-t border-[#063D30]/15 pt-12">
        <h2 className="font-display text-3xl text-[#063D30]">Patron Reviews</h2>
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            {product.reviews?.length ? (
              product.reviews.map((rev) => (
                <div key={rev._id} className="border border-[#063D30]/12 bg-white p-5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 text-[#C9A45C]">
                      {Array.from({ length: rev.rating }).map((_, i) => (
                        <Star key={i} className="h-3.5 w-3.5 fill-[#C9A45C]" />
                      ))}
                    </div>
                    {rev.isVerifiedPurchase && (
                      <span className="text-[10px] uppercase tracking-widest text-[#063D30]">
                        Verified Purchase
                      </span>
                    )}
                  </div>
                  <h4 className="mt-2 font-display text-xl text-[#10251E]">{rev.title}</h4>
                  <p className="mt-1 text-xs leading-relaxed text-[#10251E]/75">{rev.comment}</p>
                  <p className="mt-2 text-[11px] text-[#10251E]/50">— {rev.authorName}</p>
                </div>
              ))
            ) : (
              <p className="border border-[#063D30]/12 bg-white p-6 text-xs text-[#10251E]/65">
                No verified patron reviews yet for this sample piece. Be the first to share your
                experience after ordering.
              </p>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitReview.mutate();
            }}
            className="border border-[#063D30]/12 bg-white p-6 lg:col-span-5"
          >
            <h3 className="font-display text-2xl text-[#063D30]">Write a Review</h3>
            {!user && (
              <p className="mt-2 text-xs text-amber-800">
                Please <Link to="/login" className="underline">sign in</Link> to submit a review.
              </p>
            )}
            <div className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block text-[10px] uppercase tracking-wider">Rating</label>
                <select
                  value={reviewForm.rating}
                  onChange={(e) => setReviewForm({ ...reviewForm, rating: Number(e.target.value) })}
                  className="mt-1 w-full border border-[#063D30]/20 px-3 py-2"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n} Stars
                    </option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                required
                placeholder="Review headline"
                value={reviewForm.title}
                onChange={(e) => setReviewForm({ ...reviewForm, title: e.target.value })}
                className="w-full border border-[#063D30]/20 px-3 py-2"
              />
              <textarea
                required
                rows={3}
                placeholder="Share your experience with craftsmanship and finish..."
                value={reviewForm.comment}
                onChange={(e) => setReviewForm({ ...reviewForm, comment: e.target.value })}
                className="w-full border border-[#063D30]/20 px-3 py-2"
              />
              <button
                type="submit"
                disabled={!user || submitReview.isPending}
                className="w-full bg-[#063D30] py-2.5 text-xs uppercase tracking-[0.18em] text-white disabled:opacity-50"
              >
                Submit Review for Moderation
              </button>
            </div>
          </form>
        </div>
      </section>

      {/* Related Products */}
      {product.relatedProducts?.length > 0 && (
        <section className="mt-16 border-t border-[#063D30]/15 pt-12">
          <h2 className="font-display text-3xl text-[#063D30]">You May Also Cherish</h2>
          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {product.relatedProducts.map((rp) => (
              <ProductCard key={rp._id} product={rp} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
