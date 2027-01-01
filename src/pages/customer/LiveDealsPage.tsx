import { useCallback, useEffect, useMemo, useState } from 'react';
import { Clock, Loader2, LocateOff, MapPin, Package, RefreshCw, SearchX } from 'lucide-react';
import PickupPassModal from '../../components/customer/PickupPassModal';
import FormMessage from '../../components/ui/FormMessage';
import { useAuth } from '../../context/AuthContext';
import type { StoreCategory } from '../../lib/catalog';
import { fetchFeedDeals, reserveDeal, DealUnavailableError, type FeedDeal } from '../../lib/customerApi';
import { toMessage } from '../../lib/errors';
import { discountPercent, formatINR, formatPickupTime } from '../../lib/format';
import { formatKm, haversineKm } from '../../lib/geo';
import { useCurrentPosition } from '../../lib/useCurrentPosition';
import type { Order } from '../../types/database';

type CategoryFilter = 'all' | StoreCategory;

const FILTERS: readonly { value: CategoryFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'bakery', label: 'Bakery' },
  { value: 'cloud_kitchen', label: 'Cloud Kitchen' },
  { value: 'dairy', label: 'Dairy' },
  { value: 'kirana', label: 'Kirana' },
];

type FeedItem = { deal: FeedDeal; distanceKm: number | null };

// ---------------------------------------------------------------------------
// Deal card
// ---------------------------------------------------------------------------

type DealCardProps = {
  item: FeedItem;
  reserving: boolean;
  disabled: boolean;
  onReserve: (deal: FeedDeal) => void;
};

function DealCard({ item: { deal, distanceKm }, reserving, disabled, onReserve }: DealCardProps) {
  const discount = discountPercent(deal.original_price, deal.deal_price);
  const store = deal.stores;
  const fewLeft = deal.quantity_available <= 2;

  return (
    <article className="overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-slate-800">
      <div className="relative">
        <img src={deal.image_url} alt={deal.title} loading="lazy" className="aspect-[16/10] w-full object-cover" />
        {discount > 0 && (
          <span className="absolute left-3 top-3 rounded-lg bg-orange-500 px-2 py-1 text-xs font-extrabold text-white shadow">
            {discount}% OFF
          </span>
        )}
        {deal.tag && (
          <span className="absolute right-3 top-3 rounded-full bg-slate-950/85 px-2.5 py-1 text-[11px] font-semibold text-amber-400 ring-1 ring-amber-400/40">
            {deal.tag}
          </span>
        )}
      </div>

      <div className="p-4">
        <h2 className="text-base font-bold leading-snug text-white">{deal.title}</h2>
        {store && (
          <p className="mt-1 flex items-center gap-1 text-sm text-slate-400">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-500" aria-hidden="true" />
            <span className="truncate">{store.name}</span>
            {distanceKm !== null && <span className="shrink-0 text-slate-500">· {formatKm(distanceKm)}</span>}
          </p>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
          <span className="flex items-center gap-1 text-slate-400">
            <Clock className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            Pickup until {formatPickupTime(deal.pickup_end)}
          </span>
          <span className={`flex items-center gap-1 ${fewLeft ? 'font-semibold text-amber-400' : 'text-slate-400'}`}>
            <Package className="h-3.5 w-3.5" aria-hidden="true" />
            {deal.quantity_available} left
          </span>
        </div>

        <div className="mt-3 flex items-end justify-between gap-3">
          <p>
            <span className="text-2xl font-extrabold text-orange-500">{formatINR(deal.deal_price)}</span>{' '}
            <span className="text-sm text-slate-500 line-through">{formatINR(deal.original_price)}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => onReserve(deal)}
          disabled={disabled}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 py-3 text-sm font-bold text-white shadow-lg shadow-orange-500/20 transition-colors hover:bg-orange-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {reserving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Reserve Now (Pay at Store)
        </button>
      </div>
    </article>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

type LiveDealsPageProps = {
  onViewPickups: () => void;
};

export default function LiveDealsPage({ onViewPickups }: LiveDealsPageProps) {
  const { user } = useAuth();
  const location = useCurrentPosition();

  const [deals, setDeals] = useState<FeedDeal[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [reservingId, setReservingId] = useState<string | null>(null);
  const [reserveError, setReserveError] = useState<string | null>(null);
  const [pass, setPass] = useState<{ order: Order; deal: FeedDeal } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setDeals(await fetchFeedDeals());
    } catch (error) {
      setLoadError(toMessage(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const userPosition = location.status === 'ready' ? location.position : null;

  // Filter by category, then nearest first when we know where the user is
  // (otherwise keep the server order: pickup window ending soonest first).
  const items = useMemo<FeedItem[]>(() => {
    const visible = (deals ?? []).filter((deal) => filter === 'all' || deal.stores?.category === filter);
    const withDistance = visible.map((deal) => ({
      deal,
      distanceKm: userPosition && deal.stores ? haversineKm(userPosition, deal.stores) : null,
    }));
    if (userPosition) {
      withDistance.sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    }
    return withDistance;
  }, [deals, filter, userPosition]);

  async function handleReserve(deal: FeedDeal) {
    if (!user) return;
    setReservingId(deal.id);
    setReserveError(null);
    try {
      const order = await reserveDeal(deal, user.id);
      const remaining = deal.quantity_available - order.quantity;
      setDeals(
        (current) =>
          current
            ?.map((item) => (item.id === deal.id ? { ...item, quantity_available: remaining } : item))
            .filter((item) => item.quantity_available > 0) ?? null,
      );
      setPass({ order, deal });
    } catch (error) {
      setReserveError(toMessage(error));
      // The stock changed under us; show the real numbers.
      if (error instanceof DealUnavailableError) void load();
    } finally {
      setReservingId(null);
    }
  }

  const closePass = useCallback(() => setPass(null), []);

  return (
    <section className="pb-6 pt-5">
      <div className="flex items-center justify-between px-4">
        <div>
          <h1 className="text-xl font-bold text-white">Live Deals</h1>
          <p className="text-sm text-slate-400">Surplus food near you, at a fraction of the price.</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          aria-label="Refresh deals"
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-900 hover:text-slate-100 disabled:opacity-50"
        >
          <RefreshCw className={`h-5 w-5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {/* Category chips */}
      <div className="mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]" role="group" aria-label="Filter by category">
        {FILTERS.map(({ value, label }) => {
          const selected = filter === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={selected}
              onClick={() => setFilter(value)}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                selected
                  ? 'border-orange-500 bg-orange-500 text-white'
                  : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-600'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {location.status === 'unavailable' && (
        <button
          type="button"
          onClick={location.retry}
          className="mx-4 mt-3 flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-300"
        >
          <LocateOff className="h-3.5 w-3.5" aria-hidden="true" />
          {location.reason} Tap to retry.
        </button>
      )}

      <div className="mt-4 space-y-4 px-4">
        {loadError && <FormMessage tone="error">{loadError}</FormMessage>}
        {reserveError && <FormMessage tone="error">{reserveError}</FormMessage>}

        {deals === null && loading ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-orange-500" aria-label="Loading deals" />
          </div>
        ) : items.length > 0 ? (
          items.map((item) => (
            <DealCard
              key={item.deal.id}
              item={item}
              reserving={reservingId === item.deal.id}
              disabled={reservingId !== null}
              onReserve={(deal) => void handleReserve(deal)}
            />
          ))
        ) : (
          deals && (
            <div className="flex flex-col items-center py-16 text-center">
              <SearchX className="h-10 w-10 text-slate-600" aria-hidden="true" />
              <p className="mt-3 text-sm text-slate-400">
                {filter === 'all' ? 'No live deals right now. Check back this evening!' : 'No live deals in this category.'}
              </p>
            </div>
          )
        )}
      </div>

      {pass && (
        <PickupPassModal order={pass.order} deal={pass.deal} onClose={closePass} onViewPickups={onViewPickups} />
      )}
    </section>
  );
}
