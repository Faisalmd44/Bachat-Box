import { BadgeCheck, MapPin, Store as StoreIcon } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BachatBoxLogo from './BachatBoxLogo';

/**
 * Minimal top bar: wordmark on the left, a quiet context pill on the right
 * (store name for merchants, "Near you" for customers).
 * Switch Mode and Log out live in ProfilePage (customer) and WalletPage (merchant).
 */
export default function AppHeader() {
  const { profile, store } = useAuth();
  if (!profile) return null;

  const isMerchant = profile.role === 'merchant';

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-cream/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex max-w-md items-center justify-between gap-3 px-4 py-3">
        <BachatBoxLogo size="sm" variant="wordmark" />
        <span className="inline-flex min-w-0 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-sm">
          {isMerchant ? (
            <>
              <StoreIcon className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
              <span className="truncate">{store?.name ?? 'Store Partner'}</span>
              {store?.is_verified && (
                <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-label="Verified store" />
              )}
            </>
          ) : (
            <>
              <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
              <span>Near you</span>
            </>
          )}
        </span>
      </div>
    </header>
  );
}
