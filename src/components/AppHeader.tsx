import { useState } from 'react';
import { ArrowLeftRight, Loader2, LogOut } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import BachatBoxLogo from './BachatBoxLogo';

/**
 * Top bar: logo, current mode badge, the temporary MVP "Switch Mode" toggle, and logout.
 * TODO: remove the Switch Mode button before launch.
 */
export default function AppHeader() {
  const { profile, switchRole, signOut } = useAuth();
  const [busy, setBusy] = useState<'switch' | 'logout' | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!profile) return null;

  const isMerchant = profile.role === 'merchant';
  const targetLabel = isMerchant ? 'Customer' : 'Merchant';

  async function handleSwitch() {
    setBusy('switch');
    setError(null);
    const result = await switchRole();
    setBusy(null);
    setError(result.error);
  }

  async function handleLogout() {
    setBusy('logout');
    setError(null);
    const result = await signOut();
    // On success the provider unmounts this screen, so only reset on failure.
    if (result.error) {
      setBusy(null);
      setError(result.error);
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950/95 pt-[env(safe-area-inset-top)] backdrop-blur">
      <div className="mx-auto flex max-w-md items-center gap-2 px-4 py-3">
        <BachatBoxLogo size="sm" />
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${
            isMerchant ? 'bg-amber-400/15 text-amber-400' : 'bg-orange-500/15 text-orange-500'
          }`}
        >
          {isMerchant ? 'Store Partner' : 'Customer'}
        </span>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={handleSwitch}
            disabled={busy !== null}
            title={`Switch to ${targetLabel} mode (MVP testing)`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-orange-500 hover:text-orange-500 disabled:opacity-50"
          >
            {busy === 'switch' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            ) : (
              <ArrowLeftRight className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {targetLabel}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            disabled={busy !== null}
            aria-label="Log out"
            title="Log out"
            className="rounded-lg p-2 text-slate-400 transition-colors hover:bg-slate-900 hover:text-slate-100 disabled:opacity-50"
          >
            {busy === 'logout' ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
      {error && (
        <p role="alert" className="mx-auto max-w-md px-4 pb-2 text-xs text-red-400">
          {error}
        </p>
      )}
    </header>
  );
}
