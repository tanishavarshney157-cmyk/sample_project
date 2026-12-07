import { MetalRate, type IProduct, type IProductVariant } from '../models/index.js';
import { computeProductPriceBreakdown, type PriceBreakdownSnapshot } from '../utils/money.js';

export async function getActiveMetalRatesMap(): Promise<Record<string, number>> {
  const rates = await MetalRate.find({ isActive: true }).sort({ effectiveDate: -1 }).lean();
  const map: Record<string, number> = {};
  for (const r of rates) {
    if (!(r.purity in map)) {
      map[r.purity] = r.ratePerGramMinor;
    }
  }
  return map;
}

export async function calculateAuthoritativeUnitPrice(
  product: Pick<
    IProduct,
    | 'pricingMode'
    | 'basePriceMinor'
    | 'originalPriceMinor'
    | 'discountPercent'
    | 'metalPurity'
    | 'netWeightGrams'
    | 'makingChargeType'
    | 'makingChargeValueMinor'
    | 'stoneChargeMinor'
    | 'taxRatePercent'
  >,
  variant?: Pick<IProductVariant, 'purity' | 'weightGrams' | 'priceOverrideMinor'> | null,
  ratesMapArg?: Record<string, number>
): Promise<PriceBreakdownSnapshot> {
  const ratesMap = ratesMapArg ?? (await getActiveMetalRatesMap());
  const effectivePurity = variant?.purity ?? product.metalPurity;
  const effectiveWeight = variant?.weightGrams ?? product.netWeightGrams;
  const metalRatePerGramMinor = ratesMap[effectivePurity] ?? 0;

  if (variant?.priceOverrideMinor && variant.priceOverrideMinor > 0) {
    return computeProductPriceBreakdown({
      pricingMode: 'fixed',
      basePriceMinor: variant.priceOverrideMinor,
      originalPriceMinor: product.originalPriceMinor,
      discountPercent: product.discountPercent,
      netWeightGrams: effectiveWeight,
      metalRatePerGramMinor,
      stoneChargeMinor: product.stoneChargeMinor,
      taxRatePercent: product.taxRatePercent,
    });
  }

  return computeProductPriceBreakdown({
    pricingMode: product.pricingMode,
    basePriceMinor: product.basePriceMinor,
    originalPriceMinor: product.originalPriceMinor,
    discountPercent: product.discountPercent,
    metalRatePerGramMinor,
    netWeightGrams: effectiveWeight,
    metalPurity: effectivePurity,
    makingChargeType: product.makingChargeType,
    makingChargeValueMinor: product.makingChargeValueMinor,
    stoneChargeMinor: product.stoneChargeMinor,
    taxRatePercent: product.taxRatePercent,
  });
}
