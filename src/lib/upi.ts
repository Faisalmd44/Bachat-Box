/**
 * UPI deep link that opens GPay / PhonePe / Paytm etc. with the payee and amount filled in:
 * upi://pay?pa={upiId}&pn={name}&am={amount}&cu=INR&tn={note}
 *
 * `pa` is left unencoded on purpose: some UPI apps reject "%40" in place of "@".
 * The UPI ID is validated server-side (admin_update_upi) to [a-z0-9._-]@[a-z].
 */
export function upiPaymentLink(upiId: string, payeeName: string, amount: number, note = 'BachatBoxWallet'): string {
  return (
    `upi://pay?pa=${upiId}` +
    `&pn=${encodeURIComponent(payeeName)}` +
    `&am=${amount.toFixed(2)}` +
    '&cu=INR' +
    `&tn=${encodeURIComponent(note)}`
  );
}
