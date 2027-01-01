import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowLeft,
  BadgeCheck,
  Loader2,
  ReceiptText,
  RefreshCw,
  ShieldAlert,
  Store as StoreIcon,
  TrendingUp,
} from 'lucide-react';
import FormMessage from '../../components/ui/FormMessage';
import { useAdminMode } from '../../context/AdminModeContext';
import { useAuth } from '../../context/AuthContext';
import {
  adminRechargeStore,
  adminSetStoreVerified,
  fetchAllStores,
  fetchCommissionTotal,
  fetchRecentLedger,
} from '../../lib/adminApi';
import { storeCategoryLabel } from '../../lib/catalog';
import { toMessage } from '../../lib/errors';
import { formatDateTime, formatINR } from '../../lib/format';
import type { AdminLedgerRow, Store } from '../../types/database';

const QUICK_RECHARGE_AMOUNT = 500;
const LEDGER_LIMIT = 50;

type Dashboard = {
  commissionTotal: number;
  stores: Store[];
  ledger: AdminLedgerRow[];
};

// ---------------------------------------------------------------------------
// Pieces
// ---------------------------------------------------------------------------

function SectionTitle({ children }: { children: string }) {
  return <h2 className="mb-2 px-1 text-xs font-bold uppercase tracking-wide text-slate-500">{children}</h2>;
}

type StoreRowProps = {
  store: Store;
  busy: 'recharge' | 'verify' | null;
  disabled: boolean;
  onRecharge: (store: Store) => void;
  onToggleVerified: (store: Store) => void;
};

function StoreRow({ store, busy, disabled, onRecharge, onToggleVerified }: StoreRowProps) {
  const balance = store.wallet_balance ?? 0;
  const verified = store.is_verified === true;

  return (
    <li className="px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 truncate text-sm font-bold text-navy">
            <span className="truncate">{store.name}</span>
            {verified && <BadgeCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Verified" />}
          </p>
          <p className="truncate text-xs text-slate-500">
            {storeCategoryLabel(store.category)} · {store.phone}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className={`text-sm font-extrabold ${balance < 0 ? 'text-red-600' : 'text-navy'}`}>{formatINR(balance)}</p>
          <p className="text-[11px] text-slate-500">wallet</p>
        </div>
      </div>
      <div className="mt-2.5 flex gap-2">
        <button
          type="button"
          onClick={() => onRecharge(store)}
          disabled={disabled}
          className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-50"
        >
          {busy === 'recharge' && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}+
          {formatINR(QUICK_RECHARGE_AMOUNT)} Recharge
        </button>
        <button
          type="button"
          onClick={() => onToggleVerified(store)}
          disabled={disabled}
          className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
            verified
              ? 'bg-slate-100 text-slate-600 hover:bg-red-50 hover:text-red-600'
              : 'border border-emerald-600 bg-white text-emerald-700 hover:bg-emerald-50'
          }`}
        >
          {busy === 'verify' && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
          {verified ? 'Unverify' : 'Verify'}
        </button>
      </div>
    </li>
  );
}

function LedgerRow({ entry }: { entry: AdminLedgerRow }) {
  const isCommission = entry.type === 'commission_deduct';
  const Icon = isCommission ? ReceiptText : ArrowDownLeft;

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
          isCommission ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
        }`}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-navy">{entry.store_name ?? 'Deleted store'}</p>
        <p className="truncate text-xs text-slate-500">
          {isCommission ? 'Commission' : 'Recharge'} · {formatDateTime(entry.created_at)}
          {entry.note ? ` · ${entry.note}` : ''}
        </p>
      </div>
      <p className={`shrink-0 text-sm font-semibold ${isCommission ? 'text-emerald-700' : 'text-amber-700'}`}>
        {isCommission ? '+' : ''}
        {formatINR(Math.abs(entry.amount))}
      </p>
    </li>
  );
}

function NotAdmin({ onRecheck }: { onRecheck: () => void }) {
  const { user } = useAuth();
  return (
    <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-50">
        <ShieldAlert className="h-6 w-6 text-amber-600" aria-hidden="true" />
      </span>
      <h2 className="mt-3 text-base font-bold text-navy">Admin access required</h2>
      <p className="mt-1 text-sm text-slate-600">
        Run <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">supabase/admin_wallet.sql</code> in the
        Supabase SQL editor, then add your account as an admin:
      </p>
      <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-900 p-3 text-[11px] leading-relaxed text-emerald-200">
        {`insert into public.app_admins (user_id)\nvalues ('${user?.id ?? '<your-user-id>'}')\non conflict do nothing;`}
      </pre>
      <button
        type="button"
        onClick={onRecheck}
        className="mt-4 w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700"
      >
        Check again
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default function AdminPage({ onClose }: { onClose: () => void }) {
  const { isAdmin, recheckAdmin } = useAdminMode();
  const { refreshStore } = useAuth();

  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<{ storeId: string; action: 'recharge' | 'verify' } | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [commissionTotal, stores, ledger] = await Promise.all([
        fetchCommissionTotal(),
        fetchAllStores(),
        fetchRecentLedger(LEDGER_LIMIT),
      ]);
      setDashboard({ commissionTotal, stores, ledger });
    } catch (loadError) {
      setError(toMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
  }, [isAdmin, load]);

  async function runAction(store: Store, action: 'recharge' | 'verify') {
    setBusy({ storeId: store.id, action });
    setError(null);
    setNotice(null);
    try {
      if (action === 'recharge') {
        const balance = await adminRechargeStore(store.id, QUICK_RECHARGE_AMOUNT);
        setNotice(`Added ${formatINR(QUICK_RECHARGE_AMOUNT)} to ${store.name}. New balance ${formatINR(balance)}.`);
      } else {
        const updated = await adminSetStoreVerified(store.id, store.is_verified !== true);
        setNotice(`${updated.name} is now ${updated.is_verified ? 'verified' : 'unverified'}.`);
      }
      await load();
      // If the admin is also this store's merchant, keep their own wallet/badge in sync.
      void refreshStore();
    } catch (actionError) {
      setError(toMessage(actionError));
    } finally {
      setBusy(null);
    }
  }

  const stores = dashboard?.stores ?? [];
  const verifiedCount = stores.filter((store) => store.is_verified === true).length;

  return (
    <div className="flex min-h-dvh flex-col bg-cream">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-cream/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex max-w-md items-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to app"
            className="rounded-full border border-slate-200 bg-white p-2 text-slate-600 shadow-sm hover:text-navy"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <h1 className="flex-1 text-lg font-extrabold tracking-tight text-navy">Admin</h1>
          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-700 ring-1 ring-amber-200">
            MVP testing
          </span>
          {isAdmin && (
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              aria-label="Refresh dashboard"
              className="rounded-full border border-slate-200 bg-white p-2 text-slate-500 shadow-sm hover:text-emerald-600 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-md flex-1 space-y-5 px-4 pb-10 pt-5">
        {isAdmin === null ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-emerald-600" aria-label="Checking admin access" />
          </div>
        ) : !isAdmin ? (
          <NotAdmin onRecheck={recheckAdmin} />
        ) : (
          <>
            {error && <FormMessage tone="error">{error}</FormMessage>}
            {notice && <FormMessage tone="success">{notice}</FormMessage>}

            {/* Commission total */}
            <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 p-5 text-white shadow-lg shadow-emerald-700/25">
              <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10" />
              <p className="relative flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-50/90">
                <TrendingUp className="h-4 w-4" aria-hidden="true" />
                Total platform commission earned
              </p>
              <p className="relative mt-1 text-4xl font-extrabold tracking-tight">
                {dashboard ? formatINR(dashboard.commissionTotal) : '—'}
              </p>
              <p className="relative mt-2 text-sm text-emerald-50/90">
                {stores.length} store{stores.length === 1 ? '' : 's'} · {verifiedCount} verified
              </p>
            </div>

            {/* Stores */}
            <section>
              <SectionTitle>Stores overview</SectionTitle>
              <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                {dashboard === null && loading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="h-5 w-5 animate-spin text-emerald-600" aria-label="Loading stores" />
                  </div>
                ) : stores.length > 0 ? (
                  <ul className="divide-y divide-slate-100">
                    {stores.map((store) => (
                      <StoreRow
                        key={store.id}
                        store={store}
                        busy={busy?.storeId === store.id ? busy.action : null}
                        disabled={busy !== null}
                        onRecharge={(target) => void runAction(target, 'recharge')}
                        onToggleVerified={(target) => void runAction(target, 'verify')}
                      />
                    ))}
                  </ul>
                ) : (
                  <p className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-slate-500">
                    <StoreIcon className="h-4 w-4" aria-hidden="true" />
                    No stores registered yet.
                  </p>
                )}
              </div>
            </section>

            {/* Ledger */}
            <section>
              <SectionTitle>Recent commission ledger</SectionTitle>
              <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
                {dashboard && dashboard.ledger.length > 0 ? (
                  <ul className="divide-y divide-slate-100">
                    {dashboard.ledger.map((entry) => (
                      <LedgerRow key={entry.id} entry={entry} />
                    ))}
                  </ul>
                ) : (
                  <p className="px-4 py-8 text-center text-sm text-slate-500">
                    {dashboard ? 'No commissions or recharges yet.' : 'Loading…'}
                  </p>
                )}
              </div>
              {dashboard && dashboard.ledger.length === LEDGER_LIMIT && (
                <p className="mt-2 text-center text-[11px] text-slate-500">Showing the latest {LEDGER_LIMIT} entries.</p>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
