import { Link } from 'react-router-dom';
import { Box, Eye, Heart, ShoppingBag } from 'lucide-react';
import type { Product } from '../types';
import { useAppStore } from '../store/useAppStore';
import { formatMoneyMinor } from '../utils/currency';

export function ProductCard({
  product,
  onQuickView,
  onAddToCart,
  onToggleWishlist,
  isWishlisted = false,
  layout = 'grid',
}: {
  product: Product;
  onQuickView?: (p: Product) => void;
  onAddToCart?: (p: Product) => void;
  onToggleWishlist?: (p: Product) => void;
  isWishlisted?: boolean;
  layout?: 'grid' | 'list';
}) {
  const currency = useAppStore((s) => s.currency);
  const currencyRates = useAppStore((s) => s.currencyRates);

  const primaryImg = product.images.find((i) => i.isPrimary)?.url || product.images[0]?.url || '';
  const priceMinor = product.computedPriceMinor ?? product.basePriceMinor;
  const origMinor = product.computedOriginalPriceMinor ?? product.originalPriceMinor;
  const inStock = (product.totalStock ?? 1) > 0;

  if (layout === 'list') {
    return (
      <article className="group flex flex-col gap-6 border border-[#063D30]/15 bg-white p-5 transition hover:border-[#C9A45C] sm:flex-row">
        <Link
          to={`/product/${product.slug}`}
          className="relative h-56 w-full shrink-0 overflow-hidden bg-[#10251E]/5 sm:w-56"
        >
          <img
            src={primaryImg}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
          {product.model3d?.enabled && (
            <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 bg-[#063D30]/90 px-2 py-0.5 text-[10px] uppercase tracking-widest text-[#E8D5AD]">
              <Box className="h-3 w-3" /> 3D
            </span>
          )}
        </Link>
        <div className="flex flex-1 flex-col justify-between">
          <div>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.2em] text-[#C9A45C]">
                  {product.metalPurity} • {product.metalType} • {product.sku}
                </p>
                <Link to={`/product/${product.slug}`}>
                  <h3 className="mt-1 font-display text-2xl font-medium text-[#10251E] hover:text-[#063D30]">
                    {product.name}
                  </h3>
                </Link>
              </div>
              {onToggleWishlist && (
                <button
                  type="button"
                  onClick={() => onToggleWishlist(product)}
                  className="p-1.5 text-[#063D30] hover:text-[#C9A45C]"
                  aria-label="Toggle wishlist"
                >
                  <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-[#C9A45C] text-[#C9A45C]' : ''}`} />
                </button>
              )}
            </div>
            <p className="mt-2 line-clamp-2 text-sm text-[#10251E]/70">{product.shortDescription}</p>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-[#063D30]/10 pt-4">
            <div className="flex items-baseline gap-2.5">
              <span className="text-lg font-semibold text-[#063D30]">
                {formatMoneyMinor(priceMinor, currency, currencyRates)}
              </span>
              {product.discountPercent > 0 && origMinor && (
                <span className="text-xs text-[#10251E]/45 line-through">
                  {formatMoneyMinor(origMinor, currency, currencyRates)}
                </span>
              )}
              {!inStock && (
                <span className="text-[11px] uppercase tracking-wider text-amber-700">Out of Stock</span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {onQuickView && (
                <button
                  type="button"
                  onClick={() => onQuickView(product)}
                  className="border border-[#063D30]/25 px-3.5 py-2 text-xs uppercase tracking-[0.15em] text-[#063D30] hover:border-[#063D30]"
                >
                  Quick View
                </button>
              )}
              {onAddToCart && (
                <button
                  type="button"
                  disabled={!inStock}
                  onClick={() => onAddToCart(product)}
                  className="bg-[#063D30] px-4 py-2 text-xs uppercase tracking-[0.15em] text-[#FAF7EF] transition hover:bg-[#10251E] disabled:opacity-45"
                >
                  Add to Bag
                </button>
              )}
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="group flex flex-col border border-[#063D30]/12 bg-white transition duration-300 hover:border-[#C9A45C]">
      <div className="relative aspect-[4/4.3] overflow-hidden bg-[#10251E]/5">
        <Link to={`/product/${product.slug}`} className="block h-full w-full">
          <img
            src={primaryImg}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-cover transition duration-700 group-hover:scale-105"
          />
        </Link>

        {/* Top badges */}
        <div className="pointer-events-none absolute left-3 top-3 flex flex-col gap-1.5">
          {product.discountPercent > 0 && (
            <span className="bg-[#063D30] px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-[0.18em] text-[#E8D5AD]">
              Save {product.discountPercent}%
            </span>
          )}
          {product.model3d?.enabled && (
            <span className="inline-flex items-center gap-1 border border-[#C9A45C]/40 bg-[#10251E]/85 px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] text-[#E8D5AD]">
              <Box className="h-3 w-3" /> 3D View
            </span>
          )}
        </div>

        {/* Wishlist top right */}
        {onToggleWishlist && (
          <button
            type="button"
            onClick={() => onToggleWishlist(product)}
            aria-label={`Save ${product.name} to wishlist`}
            className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center border border-[#C9A45C]/30 bg-white/90 text-[#063D30] transition hover:border-[#C9A45C]"
          >
            <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-[#C9A45C] text-[#C9A45C]' : ''}`} />
          </button>
        )}

        {/* Quick actions bar */}
        <div className="absolute inset-x-3 bottom-3 flex translate-y-2 gap-2 opacity-0 transition duration-300 group-hover:translate-y-0 group-hover:opacity-100">
          {onQuickView && (
            <button
              type="button"
              onClick={() => onQuickView(product)}
              className="flex flex-1 items-center justify-center gap-1.5 border border-[#063D30]/20 bg-white/95 py-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[#063D30] hover:bg-[#FAF7EF]"
            >
              <Eye className="h-3.5 w-3.5" /> Quick View
            </button>
          )}
          {onAddToCart && (
            <button
              type="button"
              disabled={!inStock}
              onClick={() => onAddToCart(product)}
              className="flex flex-1 items-center justify-center gap-1.5 bg-[#063D30] py-2 text-[11px] font-medium uppercase tracking-[0.14em] text-[#FAF7EF] hover:bg-[#10251E] disabled:opacity-50"
            >
              <ShoppingBag className="h-3.5 w-3.5" /> {inStock ? 'Add' : 'Sold Out'}
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <div className="flex items-center justify-between text-[10px] uppercase tracking-[0.2em] text-[#C9A45C]">
            <span>{product.metalPurity} {product.metalType}</span>
            <span>{inStock ? `${product.netWeightGrams}g` : 'Out of Stock'}</span>
          </div>
          <Link to={`/product/${product.slug}`} className="mt-1.5 block">
            <h3 className="font-display text-xl font-medium leading-snug text-[#10251E] transition group-hover:text-[#063D30]">
              {product.name}
            </h3>
          </Link>
        </div>

        <div className="mt-3 flex items-baseline justify-between border-t border-[#063D30]/10 pt-2.5">
          <div className="flex items-baseline gap-2">
            <span className="text-sm font-semibold text-[#063D30]">
              {formatMoneyMinor(priceMinor, currency, currencyRates)}
            </span>
            {product.discountPercent > 0 && origMinor && (
              <span className="text-xs text-[#10251E]/45 line-through">
                {formatMoneyMinor(origMinor, currency, currencyRates)}
              </span>
            )}
          </div>
          <span className="text-[10px] uppercase tracking-wider text-[#10251E]/50">
            Sample Price
          </span>
        </div>
      </div>
    </article>
  );
}
