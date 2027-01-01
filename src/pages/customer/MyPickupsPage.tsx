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
    <article className="overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-md shadow-emerald-600/5">
      <div className="flex gap-3 p-4">
        {deal && <img src={deal.image_url} alt="" className="h-16 w-16 shrink-0 rounded-xl border border-slate-200/80 bg-slate-100 object-cover" loading="lazy" />}
        <div className="min-w-0 flex-1">
          <p className="truncate text-base font-bold text-navy">
            {order.quantity > 1 ? `${order.quantity} × ` : ''}
            {deal?.title ?? 'Deal'}
          </p>
          {store && (
            <p className="mt-0.5 flex items-start gap-1 text-xs text-slate-500">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>
                <span className="text-slate-700">{store.name}</span> · {store.address}
              </span>
            </p>
          )}
          {deal && (
            <p className={`mt-1 flex items-center gap-1 text-xs ${windowEnded ? 'text-red-600' : 'text-slate-500'}`}>
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {windowEnded ? 'Pickup window ended. Contact the store.' : `Pick up before ${formatPickupTime(deal.pickup_end)}`}
            </p>
          )}
        </div>
      </div>

      <div className="border-t border-emerald-100 bg-emerald-50/50 px-4 py-4">
        <p className="mb-2 text-center text-xs font-bold uppercase tracking-wide text-emerald-700">Pickup code</p>
        <PickupCode code={order.pickup_code} />
        <p className="mt-3 text-center text-sm text-slate-500">
          Pay at store: <span className="text-base font-extrabold text-navy">{formatINR(order.total_amount)}</span>
        </p>
      </div>

      {store && (
        <a
          href={directionsUrl(store)}
          target="_blank"
          rel="noopener noreferrer"
          className="m-3 flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700"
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
        <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-label="Picked up" />
      ) : (
        <XCircle className="h-5 w-5 shrink-0 text-slate-500" aria-label="Cancelled" />
      )}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-navy">{order.deals?.title ?? 'Deal'}</p>
        <p className="truncate text-xs text-slate-500">
          {order.stores?.name ?? 'Store'} · {formatDateTime(order.created_at)}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <p className="text-sm font-semibold text-slate-700">{formatINR(order.total_amount)}</p>
        <p className={`text-[11px] font-semibold ${pickedUp ? 'text-amber-700' : 'text-slate-500'}`}>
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
        <h1 className="text-2xl font-extrabold tracking-tight text-navy">My Pickups</h1>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          aria-label="Refresh pickups"
          className="rounded-full border border-slate-200 bg-white p-2.5 text-slate-500 shadow-sm transition-colors hover:text-emerald-600 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {error && <FormMessage tone="error">{error}</FormMessage>}

      {orders === null && loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-6 w-6 animate-spin text-emerald-600" aria-label="Loading pickups" />
        </div>
      ) : (
        orders && (
          <>
            <div>
              <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-slate-500">
                Active{active.length > 0 ? ` (${active.length})` : ''}
              </h2>
              {active.length > 0 ? (
                <div className="space-y-4">
                  {active.map((order) => (
                    <ActivePickupCard key={order.id} order={order} />
                  ))}
                </div>
              ) : (
                <div className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white px-6 py-10 text-center shadow-sm">
                  <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50">
                    <ShoppingBag className="h-8 w-8 text-emerald-600" aria-hidden="true" />
                  </span>
                  <p className="mt-4 text-base font-bold text-navy">No active pickups</p>
                  <p className="mt-1 text-sm text-slate-500">Reserve a surplus box and your pickup code shows up here.</p>
                  <button
                    type="button"
                    onClick={onBrowseDeals}
                    className="mt-5 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700"
                  >
                    Browse live deals
                  </button>
                </div>
              )}
            </div>

            {past.length > 0 && (
              <div>
                <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-slate-500">Past</h2>
                <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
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
