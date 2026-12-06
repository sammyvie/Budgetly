export const CURRENCIES = [
  { code: 'PHP', symbol: '₱', label: 'PHP (₱)', name: 'Philippine Peso' },
  { code: 'NZD', symbol: 'NZ$', label: 'NZD (NZ$)', name: 'New Zealand Dollar' },
  { code: 'AUD', symbol: 'A$', label: 'AUD (A$)', name: 'Australian Dollar' },
];

export const CURRENCY_MAP = Object.fromEntries(
  CURRENCIES.map((c) => [c.code, c])
);

let activeEurRates = null;

/**
 * Updates the active EUR-based exchange rates loaded from GET /api/rates/latest.
 */
export function setLiveEurRates(rates) {
  if (!rates) return;
  activeEurRates = {
    ...rates,
    EUR: 1,
  };
}

export function getLiveEurRates() {
  return activeEurRates;
}

/**
 * Converts an amount between currencies using live EUR-based cross rates:
 *   e.g. NZD -> PHP = amount * (PHP_per_EUR / NZD_per_EUR)
 */
export function convertAmount(amount, fromCurrency, toCurrency, eurRates) {
  if (fromCurrency === toCurrency) return amount;
  const rates = eurRates || activeEurRates;
  if (!rates) return amount;
  const fromRate = fromCurrency === 'EUR' ? 1 : Number(rates[fromCurrency]);
  const toRate = toCurrency === 'EUR' ? 1 : Number(rates[toCurrency]);
  if (!fromRate || !toRate) return amount;
  return (amount / fromRate) * toRate;
}

/**
 * Format an amount cleanly for everyday readability.
 * - Pass { wholeNumber: true } for hero headline figures (like "Left to spend")
 *   to always display a whole number with no cents.
 * - Lists and detail views preserve cents when present.
 */
export function formatMoney(amount, currencyCode, options = {}) {
  const { showDecimals = false, wholeNumber = false, signed = false } = options;
  const currency = CURRENCY_MAP[currencyCode] ?? CURRENCY_MAP.PHP;
  const isNegative = amount < 0;
  const absValue = Math.abs(amount);

  const hasCents = Math.abs(absValue - Math.round(absValue)) > 0.004;
  const useDecimals =
    !wholeNumber &&
    (showDecimals ||
      (currencyCode !== 'PHP' && hasCents) ||
      (currencyCode === 'PHP' && showDecimals));

  const formattedNumber = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: useDecimals ? 2 : 0,
    maximumFractionDigits: useDecimals ? 2 : 0,
  }).format(useDecimals ? absValue : Math.round(absValue));

  const sign = isNegative ? '-' : signed && amount > 0 ? '+' : '';
  return `${sign}${currency.symbol}${formattedNumber}`;
}
