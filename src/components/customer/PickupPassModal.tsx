import { useEffect } from 'react';
import { Clock, MapPin, Navigation, PartyPopper, X } from 'lucide-react';
import type { FeedDeal } from '../../lib/customerApi';
import { formatINR, formatPickupTime } from '../../lib/format';
import { directionsUrl } from '../../lib/geo';
import type { Order } from '../../types/database';
import PickupCode from './PickupCode';

type PickupPassModalProps = {
  order: Order;
  deal: FeedDeal;
  onClose: () => void;
  onViewPickups: () => void;
};

/** Shown right after a successful reservation. */
export default function PickupPassModal({ order, deal, onClose, onViewPickups }: PickupPassModalProps) {
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    document.addEventListener('keydown', handleKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [onClose]);

  const store = deal.stores;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/80 backdrop-blur-sm sm:items-center">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="pickup-pass-title"
        className="relative w-full max-w-md rounded-t-3xl bg-slate-900 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-6 ring-1 ring-slate-800 sm:rounded-3xl"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        <div className="text-center">
          <PartyPopper className="mx-auto h-8 w-8 text-orange-500" aria-hidden="true" />
          <h2 id="pickup-pass-title" className="mt-2 text-lg font-bold text-white">
            Reserved! Your pickup pass
          </h2>
          <p className="mt-0.5 text-sm text-slate-400">Show this code at the counter.</p>
        </div>

        <div className="mt-5">
          <PickupCode code={order.pickup_code} />
        </div>

        <div className="mt-5 space-y-2 rounded-2xl bg-slate-950 p-4 text-sm ring-1 ring-slate-800">
          <p className="font-semibold text-white">{deal.title}</p>
          {store && (
            <p className="flex items-start gap-1.5 text-slate-400">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
              <span>
                <span className="text-slate-200">{store.name}</span> · {store.address}
              </span>
            </p>
          )}
          <p className="flex items-center gap-1.5 text-slate-400">
            <Clock className="h-4 w-4 text-slate-500" aria-hidden="true" />
            Pick up before <span className="font-medium text-slate-200">{formatPickupTime(deal.pickup_end)}</span>
          </p>
          <p className="flex items-center justify-between border-t border-slate-800 pt-2">
            <span className="text-slate-400">Pay at store</span>
            <span className="text-lg font-extrabold text-orange-500">{formatINR(order.total_amount)}</span>
          </p>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2">
          {store ? (
            <a
              href={directionsUrl(store)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 py-3 text-sm font-semibold text-slate-200 hover:border-slate-500"
            >
              <Navigation className="h-4 w-4" aria-hidden="true" />
              Directions
            </a>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onViewPickups}
            className="rounded-xl bg-orange-500 py-3 text-sm font-bold text-white hover:bg-orange-400"
          >
            My Pickups
          </button>
        </div>
      </div>
    </div>
  );
}
