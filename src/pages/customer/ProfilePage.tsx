import { useEffect, useState } from 'react';
import { ArrowLeftRight, Loader2, LogOut, Mail, PiggyBank, Phone, User, type LucideIcon } from 'lucide-react';
import FormMessage from '../../components/ui/FormMessage';
import { useAuth } from '../../context/AuthContext';
import { fetchSavings, type SavingsSummary } from '../../lib/customerApi';
import { toMessage } from '../../lib/errors';
import { formatINR } from '../../lib/format';

function DetailRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <Icon className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <p className="truncate text-sm text-slate-100">{value}</p>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { user, profile, switchRole, signOut } = useAuth();
  const userId = user?.id ?? null;

  const [savings, setSavings] = useState<SavingsSummary | null>(null);
  const [savingsError, setSavingsError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'switch' | 'logout' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    fetchSavings(userId)
      .then((summary) => {
        if (!cancelled) setSavings(summary);
      })
      .catch((error: unknown) => {
        if (!cancelled) setSavingsError(toMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  async function handleSwitch() {
    setBusy('switch');
    setActionError(null);
    const result = await switchRole();
    // On success the app swaps to merchant mode and unmounts this page.
    if (result.error) {
      setBusy(null);
      setActionError(result.error);
    }
  }

  async function handleLogout() {
    setBusy('logout');
    setActionError(null);
    const result = await signOut();
    if (result.error) {
      setBusy(null);
      setActionError(result.error);
    }
  }

  return (
    <section className="space-y-4 px-4 pb-6 pt-5">
      <h1 className="text-xl font-bold text-white">Profile</h1>

      {/* Savings */}
      <div className="rounded-2xl bg-gradient-to-br from-orange-500 to-amber-400 p-5 text-slate-950 shadow-lg shadow-orange-500/20">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-900/80">
          <PiggyBank className="h-4 w-4" aria-hidden="true" />
          Total saved with BachatBox
        </p>
        {savings ? (
          <>
            <p className="mt-1 text-4xl font-extrabold">{formatINR(savings.totalSaved)}</p>
            <p className="mt-1 text-xs font-medium text-slate-900/80">
              {savings.pickupCount === 0
                ? 'Pick up your first deal to start saving.'
                : `Across ${savings.pickupCount} pickup${savings.pickupCount === 1 ? '' : 's'}`}
            </p>
          </>
        ) : savingsError ? (
          <p className="mt-2 text-sm font-medium">Couldn't load savings.</p>
        ) : (
          <Loader2 className="mt-3 h-6 w-6 animate-spin" aria-label="Loading savings" />
        )}
      </div>
      {savingsError && <FormMessage tone="error">{savingsError}</FormMessage>}

      {/* Details */}
      <div className="divide-y divide-slate-800 overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-slate-800">
        <DetailRow icon={User} label="Name" value={profile?.full_name ?? 'Not set'} />
        <DetailRow icon={Mail} label="Email" value={user?.email ?? 'Not set'} />
        <DetailRow icon={Phone} label="Phone" value={profile?.phone ?? 'Not set'} />
      </div>

      {actionError && <FormMessage tone="error">{actionError}</FormMessage>}

      {/* Actions */}
      <div className="space-y-2">
        {/* TODO: remove before launch (MVP testing only). */}
        <button
          type="button"
          onClick={() => void handleSwitch()}
          disabled={busy !== null}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/40 bg-amber-400/10 py-3 text-sm font-semibold text-amber-400 transition-colors hover:bg-amber-400/15 disabled:opacity-50"
        >
          {busy === 'switch' ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
          )}
          Switch to Store Partner mode (testing)
        </button>
        <button
          type="button"
          onClick={() => void handleLogout()}
          disabled={busy !== null}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 py-3 text-sm font-semibold text-slate-200 transition-colors hover:border-red-400 hover:text-red-400 disabled:opacity-50"
        >
          {busy === 'logout' ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <LogOut className="h-4 w-4" aria-hidden="true" />
          )}
          Log out
        </button>
      </div>
    </section>
  );
}
