import type { CurrencyCode } from '../types/store';

export const DEFAULT_RATES: Record<CurrencyCode, number> = {
  NGN: 1,
  USD: 0.00063,
  GBP: 0.0005,
};

export function formatMoneyFromKobo(
  kobo: number,
  currency: CurrencyCode = 'NGN',
  rates: Record<CurrencyCode, number> = DEFAULT_RATES
): string {
  const ngnAmount = kobo / 100;
  if (currency === 'NGN') {
    return `₦${Math.round(ngnAmount).toLocaleString('en-NG')}`;
  }
  const rate = rates[currency] ?? DEFAULT_RATES[currency];
  const converted = ngnAmount * rate;
  const symbol = currency === 'USD' ? '$' : '£';
  return `${symbol}${converted.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function calculateDiscountPercent(
  priceKobo: number,
  compareAtKobo: number | null
): number | null {
  if (!compareAtKobo || compareAtKobo <= priceKobo) return null;
  return Math.round(((compareAtKobo - priceKobo) / compareAtKobo) * 100);
}
