import { useState } from 'react';
import { ArrowLeftRight, Loader2, LogOut, ShieldCheck } from 'lucide-react';
import { useAdminMode } from '../context/AdminModeContext';
import { useAuth } from '../context/AuthContext';
import FormMessage from './ui/FormMessage';

/**
 * Log out for everyone; Switch Mode and Admin Mode only for admins (testing / operations). Shown at the bottom of ProfilePage (customer)
 * and WalletPage (merchant).
 */
export default function AccountActions() {
  const { profile, switchRole, signOut } = useAuth();
  const { showAdminTools, openAdmin } = useAdminMode();
  const [busy, setBusy] = useState<'switch' | 'logout' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const targetLabel = profile?.role === 'merchant' ? 'Customer' : 'Store Partner';

  async function run(action: 'switch' | 'logout') {
    setBusy(action);
    setError(null);
    const result = action === 'switch' ? await switchRole() : await signOut();
    // On success the app re-renders into the other mode (or the login screen) and unmounts this.
    if (result.error) {
      setBusy(null);
      setError(result.error);
    }
  }

  return (
    <div className="space-y-2">
      {error && <FormMessage tone="error">{error}</FormMessage>}
      <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        {showAdminTools && (
          <button
            type="button"
            onClick={() => void run('switch')}
            disabled={busy !== null}
            className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-semibold text-navy transition-colors hover:bg-emerald-50/60 disabled:opacity-50"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
              {busy === 'switch' ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
              )}
            </span>
            <span className="flex-1">
              Switch to {targetLabel} mode
              <span className="block text-xs font-normal text-slate-500">Admin testing tool</span>
            </span>
          </button>
        )}
        {showAdminTools && (
          <button
            type="button"
            onClick={openAdmin}
            disabled={busy !== null}
            className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-semibold text-navy transition-colors hover:bg-amber-50/60 disabled:opacity-50"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-amber-50 text-amber-600">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="flex-1">
              Admin Mode
              <span className="block text-xs font-normal text-slate-500">Platform dashboard</span>
            </span>
          </button>
        )}
        <button
          type="button"
          onClick={() => void run('logout')}
          disabled={busy !== null}
          className="flex w-full items-center gap-3 px-4 py-3.5 text-left text-sm font-semibold text-red-600 transition-colors hover:bg-red-50/60 disabled:opacity-50"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-red-50">
            {busy === 'logout' ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
          Log out
        </button>
      </div>
    </div>
  );
}
