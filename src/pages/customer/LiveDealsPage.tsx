import { useCallback, useEffect, useMemo, useState } from 'react';
import { Leaf, Loader2, LocateOff, MapPin, Navigation, Package, RefreshCw, Timer } from 'lucide-react';
import PickupPassModal from '../../components/customer/PickupPassModal';
import FormMessage from '../../components/ui/FormMessage';
import type { StoreCategory } from '../../lib/catalog';
import { fetchFeedDeals, reserveDeal, type FeedDeal } from '../../lib/customerApi';
import { toMessage } from '../../lib/errors';
import { discountPercent, formatCountdown, formatINR, formatPickupTime, roundMoney } from '../../lib/format';
import { directionsUrl, formatKm, haversineKm } from '../../lib/geo';
import { useCurrentPosition } from '../../lib/useCurrentPosition';
import { useNow } from '../../lib/useNow';
import type { Order } from '../../types/database';

type CategoryFilter = 'all' | StoreCategory;

const FILTERS: readonly { value: CategoryFilter; label: string; emoji: string }[] = [
  { value: 'all', label: 'All', emoji: '✨' },
  { value: 'bakery', label: 'Bakery', emoji: '🥐' },
  { value: 'cloud_kitchen', label: 'Cloud Kitchen', emoji: '🍱' },
  { value: 'dairy', label: 'Dairy', emoji: '🥛' },
  { value: 'kirana', label: 'Kirana', emoji: '🧺' },
];

/** Under this many minutes left, the countdown chip turns amber. */
const ENDING_SOON_MINUTES = 60;

type FeedItem = { deal: FeedDeal; distanceKm: number | null };

// ---------------------------------------------------------------------------
// Deal card
// ---------------------------------------------------------------------------

type DealCardProps = {
  item: FeedItem;
  now: number;
  reserving: boolean;
  disabled: boolean;
  onReserve: (deal: FeedDeal) => void;
};

function DealCard({ item: { deal, distanceKm }, now, reserving, disabled, onReserve }: DealCardProps) {
  const discount = discountPercent(deal.original_price, deal.deal_price);
  const saving = roundMoney(deal.original_price - deal.deal_price);
  const store = deal.stores;
  const fewLeft = deal.quantity_available <= 2;
  const minutesLeft = (new Date(deal.pickup_end).getTime() - now) / 60_000;
  const endingSoon = minutesLeft < ENDING_SOON_MINUTES;

  return (
    <article className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-shadow hover:shadow-md">
      <div className="relative">
        <img
          src={deal.image_url}
          alt={deal.title}
          loading="lazy"
          className="aspect-[16/10] w-full bg-slate-100 object-cover"
        />
        {discount > 0 && (
          <span className="absolute left-3 top-3 rounded-lg bg-amber-500 px-2.5 py-1 text-xs font-extrabold tracking-wide text-navy shadow-md">
            {discount}% OFF
          </span>
        )}
        {deal.tag && (
          <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-navy shadow-sm backdrop-blur">
            {deal.tag}
          </span>
        )}
        <span
          className={`absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm backdrop-blur ${
            endingSoon ? 'bg-amber-50/95 text-amber-700' : 'bg-white/90 text-emerald-700'
          }`}
        >
          <Timer className="h-3.5 w-3.5" aria-hidden="true" />
          {formatCountdown(deal.pickup_end, now)}
        </span>
      </div>

      <div className="p-4">
        <h2 className="text-base font-bold leading-snug text-navy">{deal.title}</h2>
        {store && (
          <div className="mt-1 flex items-center justify-between gap-2">
            <p className="flex min-w-0 items-center gap-1 text-sm text-slate-500">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
              <span className="truncate font-medium text-slate-700">{store.name}</span>
              {distanceKm !== null && <span className="shrink-0">• {formatKm(distanceKm)}</span>}
            </p>
            <a
              href={directionsUrl(store)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={`Directions to ${store.name}`}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-700 shadow-sm transition-colors hover:border-emerald-200 hover:bg-emerald-50"
            >
              <Navigation className="h-3 w-3" aria-hidden="true" />
              Directions
            </a>
          </div>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
          <span>Pickup until {formatPickupTime(deal.pickup_end)}</span>
          <span className={`inline-flex items-center gap-1 ${fewLeft ? 'font-semibold text-amber-700' : ''}`}>
            <Package className="h-3.5 w-3.5" aria-hidden="true" />
            {fewLeft ? `Only ${deal.quantity_available} left` : `${deal.quantity_available} left`}
          </span>
        </div>

        <div className="mt-3 flex items-end justify-between gap-3">
          <p className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-navy">{formatINR(deal.deal_price)}</span>
            <span className="text-sm text-slate-400 line-through">{formatINR(deal.original_price)}</span>
          </p>
          {saving > 0 && (
            <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700">
              Save {formatINR(saving)}
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={() => onReserve(deal)}
          disabled={disabled}
          className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition-colors hover:bg-emerald-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {reserving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Reserve Now
          <span className="font-medium text-emerald-100">· Pay at Store</span>
        </button>
      </div>
    </article>
  );
}

function DealCardSkeleton() {
  return (
    <div aria-hidden="true" className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
      <div className="aspect-[16/10] w-full animate-pulse bg-slate-100" />
      <div className="space-y-2 p-4">
        <div className="h-4 w-2/3 animate-pulse rounded bg-slate-100" />
        <div className="h-3 w-1/2 animate-pulse rounded bg-slate-100" />
        <div className="h-11 w-full animate-pulse rounded-xl bg-slate-100" />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

type LiveDealsPageProps = {
  onViewPickups: () => void;
};

export default function LiveDealsPage({ onViewPickups }: LiveDealsPageProps) {
  const location = useCurrentPosition();
  const now = useNow();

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

  const userPosition = location.fix?.position ?? null;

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
    setReservingId(deal.id);
    setReserveError(null);
    try {
      const order = await reserveDeal(deal.id);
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
      // Usually means the deal sold out or closed meanwhile; show current stock.
      void load();
    } finally {
      setReservingId(null);
    }
  }

  const closePass = useCallback(() => setPass(null), []);

  return (
    <section className="pb-6 pt-5">
      <div className="flex items-start justify-between gap-3 px-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-navy">Live Deals</h1>
          <p className="mt-0.5 text-sm text-slate-500">Fresh surplus from stores near you, at a fraction of the price.</p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          aria-label="Refresh deals"
          className="rounded-full border border-slate-200 bg-white p-2.5 text-slate-500 shadow-sm transition-colors hover:text-emerald-600 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {/* Category chips */}
      <div
        className="mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]"
        role="group"
        aria-label="Filter by category"
      >
        {FILTERS.map(({ value, label, emoji }) => {
          const selected = filter === value;
          return (
            <button
              key={value}
              type="button"
              aria-pressed={selected}
              onClick={() => setFilter(value)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors ${
                selected
                  ? 'border-emerald-600 bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                  : 'border-slate-200 bg-white text-slate-700 shadow-sm hover:border-emerald-200 hover:bg-emerald-50'
              }`}
            >
              <span aria-hidden="true">{emoji}</span>
              {label}
            </button>
          );
        })}
      </div>

      {location.status === 'unavailable' && !location.fix && (
        <button
          type="button"
          onClick={location.refresh}
          className="mx-4 mt-3 inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-emerald-700"
        >
          <LocateOff className="h-3.5 w-3.5" aria-hidden="true" />
          {location.reason} Tap to retry.
        </button>
      )}

      <div className="mt-4 space-y-4 px-4">
        {loadError && <FormMessage tone="error">{loadError}</FormMessage>}
        {reserveError && <FormMessage tone="error">{reserveError}</FormMessage>}

        {deals === null && loading ? (
          <>
            <DealCardSkeleton />
            <DealCardSkeleton />
          </>
        ) : items.length > 0 ? (
          items.map((item) => (
            <DealCard
              key={item.deal.id}
              item={item}
              now={now}
              reserving={reservingId === item.deal.id}
              disabled={reservingId !== null}
              onReserve={(deal) => void handleReserve(deal)}
            />
          ))
        ) : (
          deals && (
            <div className="flex flex-col items-center rounded-2xl border border-slate-200/80 bg-white px-6 py-12 text-center shadow-sm">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50">
                <Leaf className="h-8 w-8 text-emerald-600" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-base font-bold text-navy">
                {filter === 'all' ? 'No deals right now' : 'Nothing in this category yet'}
              </h2>
              <p className="mt-1 max-w-xs text-sm text-slate-500">
                {filter === 'all'
                  ? 'Stores post surplus through the day, especially in the evening. Check back soon!'
                  : 'Try another category, or check back in a little while.'}
              </p>
              <button
                type="button"
                onClick={() => void load()}
                disabled={loading}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                Refresh deals
              </button>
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
