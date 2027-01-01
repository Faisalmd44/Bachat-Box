import { useCallback, useEffect, useMemo, useState } from 'react';
import { BadgeCheck, Loader2, Pause, Play, Search, ShieldCheck, ShieldOff, Wallet, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { adminSetStoreActive, adminSetStoreVerified, fetchAllStores } from '../../lib/adminApi';
import { STORE_CATEGORIES, storeCategoryLabel, type StoreCategory } from '../../lib/catalog';
import { toMessage } from '../../lib/errors';
import { formatINR } from '../../lib/format';
import type { Store } from '../../types/database';
import FormMessage from '../ui/FormMessage';
import AdjustWalletSheet from './AdjustWalletSheet';
import { Badge, CARD, EmptyBlock, LoadingBlock, PillGroup } from './ui';

type CategoryFilter = 'all' | StoreCategory;
type StoreAction = 'verify' | 'active';

const CATEGORY_FILTERS: readonly { value: CategoryFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  ...STORE_CATEGORIES.map((category) => ({ value: category.value, label: category.label })),
];

function matchesSearch(store: Store, query: string): boolean {
  const text = query.trim().toLowerCase();
  if (text === '') return true;
  if (store.name.toLowerCase().includes(text)) return true;
  const digits = text.replace(/\D/g, '');
  return digits.length >= 3 && store.phone.replace(/\D/g, '').includes(digits);
}

type StoreCardProps = {
  store: Store;
  busy: StoreAction | null;
  disabled: boolean;
  onAdjust: () => void;
  onToggle: (action: StoreAction) => void;
};

function StoreCard({ store, busy, disabled, onAdjust, onToggle }: StoreCardProps) {
  const balance = store.wallet_balance ?? 0;
  const verified = store.is_verified === true;
  const active = store.is_active !== false;

  return (
    <li className={`${CARD} p-4 ${active ? '' : 'border-amber-200 bg-amber-50/40'}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-bold text-navy">
            <span className="truncate">{store.name}</span>
            {verified && <BadgeCheck className="h-4 w-4 shrink-0 text-emerald-600" aria-label="Verified" />}
            {!active && <Badge tone="amber">Paused</Badge>}
          </p>
          <p className="truncate text-xs text-slate-500">
            {storeCategoryLabel(store.category)} · {store.phone}
          </p>
          <p className="truncate text-xs text-slate-400">{store.address}</p>
        </div>
        <div className="shrink-0 text-right">
          <p className={`text-base font-extrabold ${balance < 0 ? 'text-red-600' : 'text-navy'}`}>{formatINR(balance)}</p>
          <p className="text-[11px] text-slate-500">wallet</p>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onAdjust}
          disabled={disabled}
          className="flex items-center justify-center gap-1 rounded-full bg-emerald-600 px-2 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
        >
          <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
          Adjust Wallet
        </button>
        <button
          type="button"
          onClick={() => onToggle('verify')}
          disabled={disabled}
          aria-pressed={verified}
          className={`flex items-center justify-center gap-1 rounded-full px-2 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
            verified
              ? 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              : 'border border-emerald-600 bg-white text-emerald-700 hover:bg-emerald-50'
          }`}
        >
          {busy === 'verify' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : verified ? (
            <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {verified ? 'Unverify' : 'Verify'}
        </button>
        <button
          type="button"
          onClick={() => onToggle('active')}
          disabled={disabled}
          aria-pressed={!active}
          className={`flex items-center justify-center gap-1 rounded-full px-2 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
            active
              ? 'border border-amber-300 bg-white text-amber-700 hover:bg-amber-50'
              : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 hover:bg-emerald-100'
          }`}
        >
          {busy === 'active' ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : active ? (
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          {active ? 'Pause' : 'Activate'}
        </button>
      </div>
    </li>
  );
}

export default function StoresTab() {
  const { refreshStore } = useAuth();
  const [stores, setStores] = useState<Store[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [busy, setBusy] = useState<{ storeId: string; action: StoreAction } | null>(null);
  const [adjusting, setAdjusting] = useState<Store | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setStores(await fetchAllStores());
    } catch (loadError) {
      setError(toMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(
    () =>
      (stores ?? []).filter(
        (store) => (category === 'all' || store.category === category) && matchesSearch(store, query),
      ),
    [stores, category, query],
  );

  function replaceStore(updated: Store) {
    setStores((current) => current?.map((store) => (store.id === updated.id ? updated : store)) ?? null);
  }

  async function toggle(store: Store, action: StoreAction) {
    setBusy({ storeId: store.id, action });
    setError(null);
    setNotice(null);
    try {
      const updated =
        action === 'verify'
          ? await adminSetStoreVerified(store.id, store.is_verified !== true)
          : await adminSetStoreActive(store.id, store.is_active === false);
      replaceStore(updated);
      setNotice(
        action === 'verify'
          ? `${updated.name} is now ${updated.is_verified ? 'verified' : 'unverified'}.`
          : updated.is_active
            ? `${updated.name} is active again. Its deals are visible to customers.`
            : `${updated.name} is paused. Its deals are hidden and can't be reserved.`,
      );
      // If the admin also owns this store, keep their merchant view in sync.
      void refreshStore();
    } catch (actionError) {
      setError(toMessage(actionError));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
        <label htmlFor="store-search" className="sr-only">
          Search stores by name or phone
        </label>
        <input
          id="store-search"
          type="search"
          placeholder="Search by store name or phone"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-white py-3 pl-10 pr-10 text-sm text-navy shadow-sm placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-600/15"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1.5 text-slate-400 hover:text-navy"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <PillGroup options={CATEGORY_FILTERS} value={category} onChange={setCategory} label="Filter by category" size="sm" />

      {error && <FormMessage tone="error">{error}</FormMessage>}
      {notice && <FormMessage tone="success">{notice}</FormMessage>}

      {stores === null && loading ? (
        <LoadingBlock label="Loading stores" />
      ) : visible.length > 0 ? (
        <>
          <p className="px-1 text-xs text-slate-500">
            {visible.length} of {stores?.length ?? 0} stores
          </p>
          <ul className="space-y-3">
            {visible.map((store) => (
              <StoreCard
                key={store.id}
                store={store}
                busy={busy?.storeId === store.id ? busy.action : null}
                disabled={busy !== null}
                onAdjust={() => {
                  setNotice(null);
                  setAdjusting(store);
                }}
                onToggle={(action) => void toggle(store, action)}
              />
            ))}
          </ul>
        </>
      ) : (
        <div className={CARD}>
          <EmptyBlock>{stores && stores.length > 0 ? 'No stores match your search.' : 'No stores registered yet.'}</EmptyBlock>
        </div>
      )}

      {adjusting && (
        <AdjustWalletSheet
          store={adjusting}
          onClose={() => setAdjusting(null)}
          onAdjusted={(message) => {
            setAdjusting(null);
            setNotice(message);
            void load();
            void refreshStore();
          }}
        />
      )}
    </div>
  );
}
