const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

const dateTimeFormatter = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});

const timeFormatter = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });

export function formatINR(amount: number): string {
  return inrFormatter.format(amount);
}

export function formatDateTime(iso: string | null): string {
  return iso ? dateTimeFormatter.format(new Date(iso)) : '—';
}

export function formatTime(iso: string | null): string {
  return iso ? timeFormatter.format(new Date(iso)) : '—';
}

/** Time only if the moment is today, otherwise date + time. */
export function formatPickupTime(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  return date.toDateString() === new Date().toDateString() ? timeFormatter.format(date) : dateTimeFormatter.format(date);
}

/** Rounds to paise to avoid floating-point drift in money maths. */
export function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/** Whole-number discount percentage, e.g. 200 → 120 gives 40. */
export function discountPercent(originalPrice: number, dealPrice: number): number {
  if (originalPrice <= 0 || dealPrice >= originalPrice) return 0;
  return Math.round(((originalPrice - dealPrice) / originalPrice) * 100);
}
