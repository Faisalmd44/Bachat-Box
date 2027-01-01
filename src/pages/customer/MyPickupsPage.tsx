import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Clock, Loader2, MapPin, Navigation, RefreshCw, ShoppingBag, XCircle } from 'lucide-react';
import PickupCode from '../../components/customer/PickupCode';
import FormMessage from '../../components/ui/FormMessage';
import { useAuth } from '../../context/AuthContext';
import { fetchMyOrders, isActiveOrder, type CustomerOrder } from '../../lib/customerApi';
import { toMessage } from '../../lib/errors';
import { formatDateTime, formatINR, formatPickupTime } from '../../lib/format';
import { directionsUrl } from '../../lib/geo';

// ---------------------------------------------------------------------------
// Active order: big pickup code + directions
// ---------------------------------------------------------------------------

function ActivePickupCard({ order }: { order: CustomerOrder }) {
  const deal = order.deals;
  const store = order.stores;
  const windowEnded = deal ? new Date(deal.pickup_end).getTime() < Date.now() : false;

  return (
    <article className="overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-orange-500/40">
      <div className="flex gap-3 p-4">
        {deal && <img src={deal.image_url} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" loading="lazy" />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-bold text-white">
            {order.quantity > 1 ? `${order.quantity} × ` : ''}
            {deal?.title ?? 'Deal'}
          </p>
          {store && (
            <p className="mt-0.5 flex items-start gap-1 text-xs text-slate-400">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
              <span>
                <span className="text-slate-200">{store.name}</span> · {store.address}
              </span>
            </p>
          )}
          {deal && (
            <p className={`mt-1 flex items-center gap-1 text-xs ${windowEnded ? 'text-red-400' : 'text-slate-400'}`}>
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {windowEnded ? 'Pickup window ended. Contact the store.' : `Pick up before ${formatPickupTime(deal.pickup_end)}`}
            </p>
          )}
        </div>
      </div>

      <div className="border-t border-slate-800 bg-slate-950/60 px-4 py-4">
        <p className="mb-2 text-center text-xs font-medium uppercase tracking-wide text-slate-400">Pickup code</p>
        <PickupCode code={order.pickup_code} />
        <p className="mt-3 text-center text-sm text-slate-400">
          Pay at store: <span className="text-base font-extrabold text-orange-500">{formatINR(order.total_amount)}</span>
        </p>
      </div>

      {store && (
        <a
          href={directionsUrl(store)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 border-t border-slate-800 py-3 text-sm font-semibold text-amber-400 hover:bg-slate-800/60"
        >
          <Navigation className="h-4 w-4" aria-hidden="true" />
          Get Directions
        </a>
      )}
    </article>
  );
}

// ---------------------------------------------------------------------------
// Past order row
// ---------------------------------------------------------------------------

function PastOrderRow({ order }: { order: CustomerOrder }) {
  const pickedUp = order.order_status === 'picked_up';
  const saved =
    pickedUp && order.deals ? Math.max(0, order.deals.original_price - order.deals.deal_price) * order.quantity : 0;

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      {pickedUp ? (
        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-400" aria-label="Picked up" />
      ) : (
        <XCircle className="h-5 w-5 shrink-0 text-slate-500" aria-label="Cancelled" />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-white">{order.deals?.title ?? 'Deal'}</p>
        <p className="truncate text-xs text-slate-500">
          {order.stores?.name ?? 'Store'} · {formatDateTime(order.created_at)}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-sm font-semibold text-slate-200">{formatINR(order.total_amount)}</p>
        <p className={`text-[11px] ${pickedUp ? 'text-amber-400' : 'text-slate-500'}`}>
          {pickedUp ? (saved > 0 ? `Saved ${formatINR(saved)}` : 'Picked up') : 'Cancelled'}
        </p>
      </div>
    </li>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function MyPickupsPage({ onBrowseDeals }: { onBrowseDeals: () => void }) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const [orders, setOrders] = useState<CustomerOrder[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!userId) return;
    setLoading(true);
    setError(null);
    try {
      setOrders(await fetchMyOrders(userId));
    } catch (loadError) {
      setError(toMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    void load();
  }, [load]);

  const active = orders?.filter(isActiveOrder) ?? [];
  const past = orders?.filter((order) => !isActiveOrder(order)) ?? [];

  return (
    <section className="space-y-4 px-4 pb-6 pt-5">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold text-white">My Pickups</h1>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          aria-label="Refresh pickups"
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-900 hover:text-slate-100 disabled:opacity-50"
        >
          <RefreshCw className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {error && <FormMessage tone="error">{error}</FormMessage>}

      {orders === null && loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-orange-500" aria-label="Loading pickups" />
        </div>
      ) : (
        orders && (
          <>
            <div>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">
                Active{active.length > 0 ? ` (${active.length})` : ''}
              </h2>
              {active.length > 0 ? (
                <div className="space-y-4">
                  {active.map((order) => (
                    <ActivePickupCard key={order.id} order={order} />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center rounded-2xl bg-slate-900 px-4 py-8 text-center ring-1 ring-slate-800">
                  <ShoppingBag className="h-8 w-8 text-slate-600" aria-hidden="true" />
                  <p className="mt-2 text-sm text-slate-400">No active reservations.</p>
                  <button
                    type="button"
                    onClick={onBrowseDeals}
                    className="mt-4 rounded-xl bg-orange-500 px-4 py-2 text-sm font-bold text-white hover:bg-orange-400"
                  >
                    Browse live deals
                  </button>
                </div>
              )}
            </div>

            {past.length > 0 && (
              <div>
                <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">Past</h2>
                <ul className="divide-y divide-slate-800 overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-slate-800">
                  {past.map((order) => (
                    <PastOrderRow key={order.id} order={order} />
                  ))}
                </ul>
              </div>
            )}
          </>
        )
      )}
    </section>
  );
}
