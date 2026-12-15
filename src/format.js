/** Display formatting. Indian digit grouping and lakh/crore shorthand; swap the symbol and locale to localise. */

const grouped = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });
const MINUS = '−';

const oneDecimal = (x) => String(Math.round(x * 10) / 10);

/** 800000 -> "₹8,00,000" */
export function inr(n) {
  const rounded = Math.round(n);
  return `${rounded < 0 ? MINUS : ''}₹${grouped.format(Math.abs(rounded))}`;
}

/** 1250000 -> "₹12.5L", 45000000 -> "₹4.5Cr". Used where space is tight, such as chart axes. */
export function inrCompact(n) {
  const sign = Math.round(n) < 0 ? MINUS : '';
  const a = Math.abs(n);
  if (a >= 1e7) return `${sign}₹${oneDecimal(a / 1e7)}Cr`;
  if (a >= 1e5) return `${sign}₹${oneDecimal(a / 1e5)}L`;
  if (a >= 1e3) return `${sign}₹${oneDecimal(a / 1e3)}k`;
  return `${sign}₹${Math.round(a)}`;
}

/** 0.356 -> "36%" */
export const pct = (ratio) => `${Math.round(ratio * 100)}%`;

/** 6.923 -> "6.9 months". Absurdly long spans collapse so the copy never prints 900000 months. */
export function months(n) {
  if (!Number.isFinite(n)) return 'no limit';
  if (n > 120) return 'over 10 years';
  const rounded = Math.round(n * 10) / 10;
  return `${rounded} ${rounded === 1 ? 'month' : 'months'}`;
}
