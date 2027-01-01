import { useState } from 'react';
import { BadgeCheck, ChevronDown, MapPin, Store as StoreIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCurrentPosition } from '../lib/useCurrentPosition';
import BachatBoxLogo from './BachatBoxLogo';
import LocationSheet from './customer/LocationSheet';

const PILL =
  'inline-flex min-w-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-sm';

/** Customers: "Near you" button with a GPS status dot; opens the location sheet. */
function NearYouButton() {
  const { status, fix } = useCurrentPosition();
  const [open, setOpen] = useState(false);

  const dot =
    status === 'locating'
      ? 'bg-amber-400 animate-pulse'
      : fix && status !== 'unavailable'
        ? 'bg-emerald-500'
        : status === 'unavailable'
          ? 'bg-amber-500'
          : 'bg-slate-300';

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-label="Location status"
        className={`${PILL} transition-colors hover:border-emerald-200 hover:bg-emerald-50`}
      >
        <span className="relative">
          <MapPin className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
          <span aria-hidden="true" className={`absolute -right-0.5 -top-0.5 h-1.5 w-1.5 rounded-full ring-2 ring-white ${dot}`} />
        </span>
        <span>Near you</span>
        <ChevronDown className="h-3 w-3 text-slate-400" aria-hidden="true" />
      </button>
      {open && <LocationSheet onClose={() => setOpen(false)} />}
    </>
  );
}

/**
 * Minimal top bar: wordmark on the left; on the right, the store name for
 * merchants or the interactive "Near you" location button for customers.
 */
export default function AppHeader() {
  const { profile, store } = useAuth();
  if (!profile) return null;

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-cream/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-4 py-3">
        <BachatBoxLogo size="sm" variant="wordmark" />
        {profile.role === 'merchant' ? (
          <span className={PILL}>
            <StoreIcon className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
            <span className="truncate">{store?.name ?? 'Store Partner'}</span>
            {store?.is_verified && (
              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-label="Verified store" />
            )}
            {store?.is_active === false && (
              <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                Paused
              </span>
            )}
          </span>
        ) : (
          <NearYouButton />
        )}
      </div>
    </header>
  );
}
