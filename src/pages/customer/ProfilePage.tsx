import { useEffect, useState } from 'react';
import { Loader2, Mail, Phone, PiggyBank, User, type LucideIcon } from 'lucide-react';
import AccountActions from '../../components/AccountActions';
import FormMessage from '../../components/ui/FormMessage';
import { useAuth } from '../../context/AuthContext';
import { fetchSavings, type SavingsSummary } from '../../lib/customerApi';
import { toMessage } from '../../lib/errors';
import { formatINR } from '../../lib/format';

function DetailRow({ icon: Icon, label, value }: { icon: LucideIcon; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-50 text-slate-500">
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <p className="truncate text-sm font-medium text-navy">{value}</p>
      </div>
    </div>
  );
}

export default function ProfilePage() {
  const { user, profile } = useAuth();
  const userId = user?.id ?? null;

  const [savings, setSavings] = useState<SavingsSummary | null>(null);
  const [savingsError, setSavingsError] = useState<string | null>(null);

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

  const initial = (profile?.full_name ?? user?.email ?? '?').trim().charAt(0).toUpperCase();

  return (
    <section className="space-y-4 px-4 pb-6 pt-5">
      {/* Greeting */}
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-lg font-extrabold text-white shadow-md shadow-emerald-600/20">
          {initial}
        </span>
        <div className="min-w-0">
          <h1 className="truncate text-xl font-extrabold tracking-tight text-navy">
            {profile?.full_name ? `Hi, ${profile.full_name.split(' ')[0]}` : 'Profile'}
          </h1>
          <p className="truncate text-sm text-slate-500">{user?.email}</p>
        </div>
      </div>

      {/* Savings highlight */}
      <div className="relative overflow-hidden rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-5 shadow-sm">
        <div aria-hidden="true" className="pointer-events-none absolute -right-8 -top-8 h-28 w-28 rounded-full bg-amber-100/80" />
        <p className="relative flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-700">
          <PiggyBank className="h-4 w-4" aria-hidden="true" />
          Total saved with BachatBox
        </p>
        {savings ? (
          <>
            <p className="relative mt-1 text-4xl font-extrabold text-navy">{formatINR(savings.totalSaved)}</p>
            <p className="relative mt-1 text-sm text-slate-600">
              {savings.pickupCount === 0
                ? 'Pick up your first deal to start saving.'
                : `Across ${savings.pickupCount} pickup${savings.pickupCount === 1 ? '' : 's'}. Nice work! 🌱`}
            </p>
          </>
        ) : savingsError ? (
          <p className="relative mt-2 text-sm font-medium text-slate-600">Couldn't load savings.</p>
        ) : (
          <Loader2 className="relative mt-3 h-6 w-6 animate-spin text-amber-600" aria-label="Loading savings" />
        )}
      </div>
      {savingsError && <FormMessage tone="error">{savingsError}</FormMessage>}

      {/* Details */}
      <div>
        <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-slate-500">Account</h2>
        <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
          <DetailRow icon={User} label="Name" value={profile?.full_name ?? 'Not set'} />
          <DetailRow icon={Mail} label="Email" value={user?.email ?? 'Not set'} />
          <DetailRow icon={Phone} label="Phone" value={profile?.phone ?? 'Not set'} />
        </div>
      </div>

      <AccountActions />
    </section>
  );
}
