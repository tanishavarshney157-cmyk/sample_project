import type { CurrencyCode, CurrencyRate } from '../types';

const FALLBACK_RATES: Record<CurrencyCode, CurrencyRate> = {
  INR: {
    code: 'INR',
    symbol: '₹',
    name: 'Indian Rupee',
    rateFromInr: 1,
    decimalPlaces: 0,
    isSettlementSupported: true,
    disclaimer: 'Base currency',
  },
  USD: {
    code: 'USD',
    symbol: '$',
    name: 'US Dollar',
    rateFromInr: 0.0119,
    decimalPlaces: 2,
    isSettlementSupported: false,
    disclaimer: 'Indicative conversion from INR',
  },
  GBP: {
    code: 'GBP',
    symbol: '£',
    name: 'British Pound',
    rateFromInr: 0.0094,
    decimalPlaces: 2,
    isSettlementSupported: false,
    disclaimer: 'Indicative conversion from INR',
  },
  EUR: {
    code: 'EUR',
    symbol: '€',
    name: 'Euro',
    rateFromInr: 0.011,
    decimalPlaces: 2,
    isSettlementSupported: false,
    disclaimer: 'Indicative conversion from INR',
  },
  AED: {
    code: 'AED',
    symbol: 'AED ',
    name: 'UAE Dirham',
    rateFromInr: 0.0437,
    decimalPlaces: 2,
    isSettlementSupported: false,
    disclaimer: 'Indicative conversion from INR',
  },
};

export function formatMoneyMinor(
  amountInrMinor: number,
  currency: CurrencyCode = 'INR',
  ratesMap?: Partial<Record<CurrencyCode, CurrencyRate>>
): string {
  const rateInfo = ratesMap?.[currency] ?? FALLBACK_RATES[currency] ?? FALLBACK_RATES.INR;
  const inrMajor = amountInrMinor / 100;
  const converted = inrMajor * rateInfo.rateFromInr;

  if (currency === 'INR') {
    return `₹${Math.round(converted).toLocaleString('en-IN')}`;
  }

  return `${rateInfo.symbol}${converted.toLocaleString('en-US', {
    minimumFractionDigits: rateInfo.decimalPlaces,
    maximumFractionDigits: rateInfo.decimalPlaces,
  })}`;
}
