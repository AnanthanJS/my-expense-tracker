interface FormatOptions {
  decimals?: 0 | 2;
  negative?: boolean;
}

export function formatCurrency(
  amount: number,
  currency: string,
  options: FormatOptions = {},
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const decimals = options.decimals ?? (Number.isInteger(safe) ? 0 : 2);

  const body = safe.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });

  return `${options.negative ? '-' : ''}${currency}${body}`;
}

export function formatCurrencyCompact(amount: number, currency: string): string {
  return formatCurrency(amount, currency, { decimals: 0 });
}
