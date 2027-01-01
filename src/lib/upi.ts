/** BachatBox's UPI ID for wallet recharges, or null if not configured. */
export const PLATFORM_UPI_ID: string | null = import.meta.env.VITE_PLATFORM_UPI_ID?.trim() || null;

/** UPI deep link (opens GPay / PhonePe / Paytm etc.) for paying `amount` rupees to `payeeVpa`. */
export function upiPaymentLink(payeeVpa: string, amount: number, note: string): string {
  const params = new URLSearchParams({
    pa: payeeVpa,
    pn: 'BachatBox',
    am: amount.toFixed(2),
    cu: 'INR',
    tn: note,
  });
  return `upi://pay?${params.toString()}`;
}
