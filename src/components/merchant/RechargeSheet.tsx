import { useState } from 'react';
import { CheckCircle2, FlaskConical, Loader2, Smartphone } from 'lucide-react';
import { toMessage } from '../../lib/errors';
import { formatINR } from '../../lib/format';
import { selfRechargeForTesting } from '../../lib/merchantApi';
import { PLATFORM_UPI_ID, upiPaymentLink } from '../../lib/upi';
import type { Store } from '../../types/database';
import BottomSheet from '../ui/BottomSheet';
import FormMessage from '../ui/FormMessage';

/** Must match the amounts allowed by mvp_self_recharge in supabase/admin_wallet.sql. */
const AMOUNTS = [200, 500, 1000] as const;
type Amount = (typeof AMOUNTS)[number];

type RechargeSheetProps = {
  store: Store;
  onClose: () => void;
  /** Called after a successful test recharge so the wallet can reload. */
  onRecharged: () => void;
};

export default function RechargeSheet({ store, onClose, onRecharged }: RechargeSheetProps) {
  const [amount, setAmount] = useState<Amount>(500);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [newBalance, setNewBalance] = useState<number | null>(null);

  async function handleTestRecharge() {
    setBusy(true);
    setError(null);
    try {
      setNewBalance(await selfRechargeForTesting(store.id, amount));
      onRecharged();
    } catch (rechargeError) {
      setError(toMessage(rechargeError));
    } finally {
      setBusy(false);
    }
  }

  if (newBalance !== null) {
    return (
      <BottomSheet title="Add Balance" onClose={onClose}>
        <div className="flex flex-col items-center py-4 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50">
            <CheckCircle2 className="h-9 w-9 text-emerald-600" aria-hidden="true" />
          </span>
          <p className="mt-3 text-lg font-extrabold text-navy">{formatINR(amount)} added</p>
          <p className="mt-1 text-sm text-slate-500">New balance: {formatINR(newBalance)}</p>
          <button
            type="button"
            onClick={onClose}
            className="mt-5 w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700"
          >
            Done
          </button>
        </div>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet title="Add Balance" onClose={onClose}>
      <p className="text-sm text-slate-600">
        Your wallet pays BachatBox's platform commission, deducted automatically after each verified pickup.
      </p>

      {/* Amount chips */}
      <div className="mt-4 grid grid-cols-3 gap-2" role="group" aria-label="Recharge amount">
        {AMOUNTS.map((value) => {
          const selected = amount === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={selected}
              onClick={() => setAmount(value)}
              className={`rounded-xl border py-3 text-base font-extrabold transition-colors ${
                selected
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-600/20'
                  : 'border-slate-200 bg-white text-navy hover:border-emerald-200'
              }`}
            >
              {formatINR(value)}
            </button>
          );
        })}
      </div>

      {/* Real payment via UPI */}
      <div className="mt-5 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <p className="flex items-center gap-2 text-sm font-bold text-navy">
          <Smartphone className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          Pay via UPI
        </p>
        {PLATFORM_UPI_ID ? (
          <>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-sm text-slate-600">
              <li>
                Pay <span className="font-semibold text-navy">{formatINR(amount)}</span> to{' '}
                <span className="font-mono font-semibold text-navy">{PLATFORM_UPI_ID}</span>.
              </li>
              <li>
                Add <span className="font-semibold text-navy">{store.name}</span> in the payment note.
              </li>
              <li>We add the balance once the payment is confirmed.</li>
            </ol>
            <a
              href={upiPaymentLink(PLATFORM_UPI_ID, amount, `BachatBox wallet: ${store.name}`)}
              className="mt-3 flex w-full items-center justify-center rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700"
            >
              Open UPI app · {formatINR(amount)}
            </a>
          </>
        ) : (
          <p className="mt-1 text-sm text-slate-500">Online UPI recharge is coming soon.</p>
        )}
      </div>

      {/* MVP self-recharge */}
      <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-4">
        <p className="flex items-center gap-2 text-sm font-bold text-amber-800">
          <FlaskConical className="h-4 w-4" aria-hidden="true" />
          Test recharge (MVP)
        </p>
        <p className="mt-1 text-xs text-amber-800">
          Adds the amount instantly without payment, and records a wallet_recharge entry. For testing only.
        </p>
        {error && (
          <div className="mt-2">
            <FormMessage tone="error">{error}</FormMessage>
          </div>
        )}
        <button
          type="button"
          onClick={() => void handleTestRecharge()}
          disabled={busy}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-white py-3 text-sm font-bold text-amber-800 transition-colors hover:bg-amber-100 disabled:opacity-60"
        >
          {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Add {formatINR(amount)} now (test)
        </button>
      </div>
    </BottomSheet>
  );
}
