/**
 * Monetary precision helpers: all internal values stored as integer minor units (paise: 1 INR = 100 paise).
 */

export function toMinorUnits(majorAmount: number): number {
  return Math.round(majorAmount * 100);
}

export function fromMinorUnits(minorAmount: number): number {
  return Math.round(minorAmount) / 100;
}

export function applyPercentageMinor(baseMinor: number, percent: number): number {
  return Math.round((baseMinor * percent) / 100);
}

export function convertMinorCurrency(amountInrMinor: number, rateFromInr: number): number {
  return Math.round(amountInrMinor * rateFromInr);
}

export const PURITY_MULTIPLIER: Record<string, number> = {
  '24K': 1,
  '22K': 0.916,
  '18K': 0.75,
  '14K': 0.585,
  Platinum: 1,
};

export interface CalculatedPriceInput {
  pricingMode: 'fixed' | 'calculated';
  basePriceMinor: number;
  originalPriceMinor?: number;
  discountPercent?: number;
  metalRatePerGramMinor?: number;
  netWeightGrams?: number;
  metalPurity?: string;
  makingChargeType?: 'flat' | 'percent' | 'per_gram';
  makingChargeValueMinor?: number;
  stoneChargeMinor?: number;
  taxRatePercent?: number;
}

export interface PriceBreakdownSnapshot {
  metalRateMinor: number;
  netWeightGrams: number;
  metalValueMinor: number;
  diamondValueMinor: number;
  makingChargeMinor: number;
  otherChargesMinor: number;
  subtotalMinor: number;
  discountMinor: number;
  taxMinor: number;
  finalUnitPriceMinor: number;
  originalUnitPriceMinor: number;
}

export function computeProductPriceBreakdown(input: CalculatedPriceInput): PriceBreakdownSnapshot {
  const taxRate = input.taxRatePercent ?? 3;
  const discountPct = Math.max(0, Math.min(90, input.discountPercent ?? 0));

  let metalValueMinor = 0;
  let makingChargeMinor = 0;
  const diamondValueMinor = input.stoneChargeMinor ?? 0;
  const netWeight = input.netWeightGrams ?? 0;
  const metalRateMinor = input.metalRatePerGramMinor ?? 0;

  if (input.pricingMode === 'calculated' && metalRateMinor > 0 && netWeight > 0) {
    metalValueMinor = Math.round(metalRatePerGramMinorSafe(metalRateMinor) * netWeight);
    if (input.makingChargeType === 'percent') {
      // makingChargeValueMinor stores basis points * 100 or percent integer (e.g. 12 means 12%)
      makingChargeMinor = Math.round((metalValueMinor * (input.makingChargeValueMinor ?? 12)) / 100);
    } else if (input.makingChargeType === 'per_gram') {
      makingChargeMinor = Math.round((input.makingChargeValueMinor ?? 0) * netWeight);
    } else {
      makingChargeMinor = input.makingChargeValueMinor ?? 0;
    }
  } else {
    // Fixed price mode: basePriceMinor is pre-tax or inclusive base; break down cleanly
    const baseExTax = Math.round(input.basePriceMinor / (1 + taxRate / 100));
    metalValueMinor = Math.max(0, baseExTax - diamondValueMinor);
  }

  const preDiscountSubtotal = metalValueMinor + diamondValueMinor + makingChargeMinor;
  const discountMinor = discountPct > 0 ? Math.round((preDiscountSubtotal * discountPct) / 100) : 0;
  const taxableAmount = Math.max(0, preDiscountSubtotal - discountMinor);
  const taxMinor = Math.round((taxableAmount * taxRate) / 100);
  const finalUnitPriceMinor = taxableAmount + taxMinor;
  const originalUnitPriceMinor =
    input.originalPriceMinor && input.originalPriceMinor > finalUnitPriceMinor
      ? input.originalPriceMinor
      : preDiscountSubtotal + Math.round((preDiscountSubtotal * taxRate) / 100);

  return {
    metalRateMinor,
    netWeightGrams: netWeight,
    metalValueMinor,
    diamondValueMinor,
    makingChargeMinor,
    otherChargesMinor: 0,
    subtotalMinor: preDiscountSubtotal,
    discountMinor,
    taxMinor,
    finalUnitPriceMinor,
    originalUnitPriceMinor,
  };
}

function metalRatePerGramMinorSafe(rate: number): number {
  return Math.max(0, Math.round(rate));
}
