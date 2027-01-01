import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Clock, KeyRound, Loader2, PackageX, RefreshCw } from 'lucide-react';
import FormMessage from '../../components/ui/FormMessage';
import { useAuth } from '../../context/AuthContext';
import { toMessage } from '../../lib/errors';
import { discountPercent, formatINR, formatTime } from '../../lib/format';
import { fetchLiveDeals, markDealSoldOut, verifyPickup, type PickupVerification } from '../../lib/merchantApi';
import type { Deal, Store } from '../../types/database';

const PICKUP_CODE_LENGTH = 4;

// ---------------------------------------------------------------------------
// Pickup verification card
// ---------------------------------------------------------------------------

function VerifyPickupCard({ store }: { store: Store }) {
  const { refreshStore } = useAuth();
  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PickupVerification | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (code.length !== PICKUP_CODE_LENGTH) {
      setError(`Enter the ${PICKUP_CODE_LENGTH}-digit pickup code.`);
      return;
    }
    setVerifying(true);
    setError(null);
    setResult(null);
    try {
      const verification = await verifyPickup(store.id, code);
      setResult(verification);
      setCode('');
      // Pull the new wallet_balance into context; a failure here is not worth surfacing.
      void refreshStore();
    } catch (verifyError) {
      setError(toMessage(verifyError));
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="rounded-2xl bg-slate-900 p-4 ring-1 ring-slate-800">
      <h2 className="flex items-center gap-2 text-base font-bold text-white">
        <KeyRound className="h-4 w-4 text-orange-500" aria-hidden="true" />
        Verify pickup
      </h2>
      <p className="mt-0.5 text-xs text-slate-400">Ask the customer for their {PICKUP_CODE_LENGTH}-digit code.</p>

      <form onSubmit={handleSubmit} noValidate className="mt-3 space-y-3">
        <label htmlFor="pickup-code" className="sr-only">
          Pickup code
        </label>
        <input
          id="pickup-code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={PICKUP_CODE_LENGTH}
          placeholder="• • • •"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, PICKUP_CODE_LENGTH))}
          className="w-full rounded-xl border border-slate-700 bg-slate-950 py-3.5 text-center font-mono text-3xl font-bold tracking-[0.6em] text-white placeholder:text-slate-700 focus:border-orange-500 focus:outline-none focus:ring-1 focus:ring-orange-500"
        />
        <button
          type="submit"
          disabled={verifying || code.length !== PICKUP_CODE_LENGTH}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 text-sm font-bold text-white shadow-lg shadow-orange-500/20 transition-colors hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {verifying && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Verify &amp; Complete Pickup
        </button>
      </form>

      {error && (
        <div className="mt-3">
          <FormMessage tone="error">{error}</FormMessage>
        </div>
      )}

      {result && (
        <div className="mt-3 rounded-xl bg-emerald-500/10 p-3 ring-1 ring-emerald-500/30">
          <p className="flex items-center gap-2 text-sm font-semibold text-emerald-400">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            Pickup complete
          </p>
          <dl className="mt-2 grid grid-cols-2 gap-y-1 text-xs">
            <dt className="text-slate-400">Item</dt>
            <dd className="text-right text-slate-100">
              {result.order.quantity} × {result.dealTitle ?? 'Deal'}
            </dd>
            <dt className="text-slate-400">
              {result.order.payment_mode === 'upi_online' ? 'Paid online' : 'Collect at counter'}
            </dt>
            <dd className="text-right font-semibold text-white">{formatINR(result.order.total_amount)}</dd>
            <dt className="text-slate-400">Platform fee</dt>
            <dd className="text-right text-amber-400">−{formatINR(result.order.platform_fee)}</dd>
          </dl>
          {result.commissionError && (
            <div className="mt-2">
              <FormMessage tone="info">{result.commissionError}</FormMessage>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Active deals list
// ---------------------------------------------------------------------------

function ActiveDealRow({ deal, onSoldOut }: { deal: Deal; onSoldOut: (deal: Deal) => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const windowEnded = new Date(deal.pickup_end).getTime() < Date.now();
  const discount = discountPercent(deal.original_price, deal.deal_price);

  async function handleClick() {
    setBusy(true);
    await onSoldOut(deal);
    setBusy(false);
  }

  return (
    <li className="flex gap-3 p-3">
      <img src={deal.image_url} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" loading="lazy" />
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-white">{deal.title}</p>
        <p className="text-xs text-slate-400">
          <span className="font-semibold text-orange-500">{formatINR(deal.deal_price)}</span>{' '}
          <span className="line-through">{formatINR(deal.original_price)}</span>
          {discount > 0 && <span className="text-amber-400"> · {discount}% off</span>}
        </p>
        <p className={`mt-0.5 flex items-center gap-1 text-[11px] ${windowEnded ? 'text-red-400' : 'text-slate-500'}`}>
          <Clock className="h-3 w-3" aria-hidden="true" />
          {windowEnded ? 'Pickup window ended' : `Until ${formatTime(deal.pickup_end)}`} · {deal.quantity_available} left
        </p>
      </div>
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={busy}
        className="self-center rounded-lg border border-slate-700 px-2.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:border-red-400 hover:text-red-400 disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-label="Updating" /> : 'Mark Sold Out'}
      </button>
    </li>
  );
}

function ActiveDealsCard({ store }: { store: Store }) {
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setDeals(await fetchLiveDeals(store.id));
    } catch (loadError) {
      setError(toMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [store.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSoldOut = useCallback(
    async (deal: Deal) => {
      setError(null);
      try {
        await markDealSoldOut(store.id, deal.id);
        setDeals((current) => current?.filter((item) => item.id !== deal.id) ?? null);
      } catch (updateError) {
        setError(toMessage(updateError));
      }
    },
    [store.id],
  );

  return (
    <div className="overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-slate-800">
      <div className="flex items-center justify-between px-4 pb-2 pt-4">
        <h2 className="text-base font-bold text-white">
          Active deals{deals && deals.length > 0 ? ` (${deals.length})` : ''}
        </h2>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          aria-label="Refresh active deals"
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {error && (
        <div className="px-4 pb-3">
          <FormMessage tone="error">{error}</FormMessage>
        </div>
      )}

      {deals === null && loading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="h-5 w-5 animate-spin text-orange-500" aria-label="Loading deals" />
        </div>
      ) : deals && deals.length > 0 ? (
        <ul className="divide-y divide-slate-800">
          {deals.map((deal) => (
            <ActiveDealRow key={deal.id} deal={deal} onSoldOut={handleSoldOut} />
          ))}
        </ul>
      ) : (
        deals && (
          <div className="flex flex-col items-center px-4 pb-6 pt-2 text-center">
            <PackageX className="h-8 w-8 text-slate-600" aria-hidden="true" />
            <p className="mt-2 text-sm text-slate-400">No live deals right now.</p>
          </div>
        )
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function OrdersVerifyPage({ store }: { store: Store }) {
  return (
    <section className="space-y-4 px-4 pb-6 pt-5">
      <h1 className="text-xl font-bold text-white">Orders &amp; Verify</h1>
      <VerifyPickupCard store={store} />
      <ActiveDealsCard store={store} />
    </section>
  );
}
