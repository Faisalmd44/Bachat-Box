import { Crosshair, Loader2, LocateFixed, LocateOff, MapPin } from 'lucide-react';
import { formatAgo } from '../../lib/format';
import { useCurrentPosition } from '../../lib/useCurrentPosition';
import { useNow } from '../../lib/useNow';
import BottomSheet from '../ui/BottomSheet';

/** GPS status + "Refresh location", opened from the header's "Near you" pill. */
export default function LocationSheet({ onClose }: { onClose: () => void }) {
  const location = useCurrentPosition();
  const now = useNow(15_000);
  const { status, fix, reason } = location;
  const locating = status === 'locating';

  return (
    <BottomSheet title="Your location" onClose={onClose}>
      <div
        className={`flex items-start gap-3 rounded-2xl border p-4 ${
          fix && status !== 'unavailable'
            ? 'border-emerald-200 bg-emerald-50'
            : status === 'unavailable'
              ? 'border-amber-200 bg-amber-50'
              : 'border-slate-200 bg-slate-50'
        }`}
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white shadow-sm">
          {locating ? (
            <Loader2 className="h-5 w-5 animate-spin text-emerald-600" aria-hidden="true" />
          ) : status === 'unavailable' ? (
            <LocateOff className="h-5 w-5 text-amber-600" aria-hidden="true" />
          ) : (
            <LocateFixed className="h-5 w-5 text-emerald-600" aria-hidden="true" />
          )}
        </span>
        <div className="min-w-0 text-sm" aria-live="polite">
          <p className="font-bold text-navy">
            {locating
              ? 'Finding your location…'
              : status === 'unavailable'
                ? fix
                  ? "Couldn't refresh your location"
                  : 'Location is off'
                : fix
                  ? 'Location is on'
                  : 'Location not checked yet'}
          </p>
          {status === 'unavailable' && reason && <p className="mt-0.5 text-amber-800">{reason}</p>}
          {fix && (
            <p className="mt-0.5 text-slate-600">
              Accurate to ±{Math.round(fix.accuracy)} m · updated {formatAgo(fix.updatedAt, now)}
              {status === 'unavailable' && ' (using this last known location)'}
            </p>
          )}
        </div>
      </div>

      {fix && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
          <MapPin className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          {fix.position.lat.toFixed(5)}, {fix.position.lng.toFixed(5)}
        </p>
      )}

      <p className="mt-3 text-sm text-slate-600">
        Live Deals are sorted by distance from this point. Refresh after you move to keep distances accurate.
      </p>

      <button
        type="button"
        onClick={location.refresh}
        disabled={locating}
        className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition-colors hover:bg-emerald-700 disabled:opacity-60"
      >
        {locating ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
        ) : (
          <Crosshair className="h-4 w-4" aria-hidden="true" />
        )}
        {locating ? 'Locating…' : 'Refresh location'}
      </button>
    </BottomSheet>
  );
}
