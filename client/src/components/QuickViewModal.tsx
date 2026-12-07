import { useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import type { Product } from '../types';
import { useAppStore } from '../store/useAppStore';
import { formatMoneyMinor } from '../utils/currency';

export function QuickViewModal({
  product,
  onClose,
  onAddToCart,
}: {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, variantId: string) => void;
}) {
  const currency = useAppStore((s) => s.currency);
  const currencyRates = useAppStore((s) => s.currencyRates);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');

  if (!product) return null;

  const variants = product.variants || [];
  const activeVariant =
    variants.find((v) => v._id === selectedVariantId) ||
    product.defaultVariant ||
    variants[0];

  const primaryImg = product.images.find((i) => i.isPrimary)?.url || product.images[0]?.url || '';
  const priceMinor = product.computedPriceMinor ?? product.basePriceMinor;

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-[#10251E]/65 backdrop-blur-xs" onClick={onClose} />
      <div className="relative z-10 grid w-full max-w-3xl grid-cols-1 overflow-hidden border border-[#C9A45C]/40 bg-[#FAF7EF] shadow-2xl md:grid-cols-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute right-3 top-3 z-20 bg-white/90 p-1.5 text-[#063D30]"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="bg-[#10251E]/5">
          <img src={primaryImg} alt={product.name} className="h-full max-h-96 w-full object-cover" />
        </div>

        <div className="flex flex-col justify-between p-6">
          <div>
            <p className="text-[11px] uppercase tracking-[0.2em] text-[#C9A45C]">
              {product.sku} • {product.metalPurity} {product.metalType}
            </p>
            <h2 className="mt-1 font-display text-3xl text-[#063D30]">{product.name}</h2>
            <p className="mt-2 text-lg font-semibold text-[#10251E]">
              {formatMoneyMinor(priceMinor, currency, currencyRates)}
            </p>
            <p className="mt-3 text-xs leading-relaxed text-[#10251E]/75">
              {product.shortDescription}
            </p>

            {variants.length > 0 && (
              <div className="mt-4">
                <span className="block text-[10px] uppercase tracking-[0.18em] text-[#10251E]/60">
                  Select Variant
                </span>
                <div className="mt-2 flex flex-wrap gap-2">
                  {variants.map((v) => (
                    <button
                      key={v._id}
                      type="button"
                      onClick={() => setSelectedVariantId(v._id)}
                      className={`border px-2.5 py-1 text-xs ${
                        activeVariant?._id === v._id
                          ? 'border-[#063D30] bg-[#063D30] text-white'
                          : 'border-[#063D30]/20 bg-white text-[#10251E]'
                      }`}
                    >
                      {v.metalColor}
                      {v.size ? ` (${v.size})` : ''}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="mt-6 flex flex-col gap-2.5">
            <button
              type="button"
              disabled={!activeVariant || activeVariant.stockQuantity < 1}
              onClick={() => {
                if (activeVariant) {
                  onAddToCart(product, activeVariant._id);
                  onClose();
                }
              }}
              className="w-full bg-[#063D30] py-3 text-xs uppercase tracking-[0.18em] text-[#FAF7EF] hover:bg-[#10251E] disabled:opacity-50"
            >
              {activeVariant && activeVariant.stockQuantity > 0 ? 'Add to Shopping Bag' : 'Out of Stock'}
            </button>
            <Link
              to={`/product/${product.slug}`}
              onClick={onClose}
              className="block w-full border border-[#063D30]/30 py-2.5 text-center text-xs uppercase tracking-[0.18em] text-[#063D30] hover:border-[#063D30]"
            >
              Inspect Full Details &amp; 3D View
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
