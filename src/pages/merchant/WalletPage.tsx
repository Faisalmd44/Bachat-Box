import { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Gift,
  Info,
  Loader2,
  Plus,
  ReceiptText,
  RefreshCw,
  type LucideIcon,
} from 'lucide-react';
import AccountActions from '../../components/AccountActions';
import RechargeSheet from '../../components/merchant/RechargeSheet';
import FormMessage from '../../components/ui/FormMessage';
import { useAuth } from '../../context/AuthContext';
import { toMessage } from '../../lib/errors';
import { formatDateTime, formatINR } from '../../lib/format';
import { fetchLedger, LEDGER_PAGE_SIZE } from '../../lib/merchantApi';
import type { LedgerEntryType, Store, StoreLedgerEntry } from '../../types/database';

/** Balance below this shows a top-up warning. */
const LOW_BALANCE_THRESHOLD = 100;

/**
 * Ledger amounts are stored as positive numbers; the entry type decides the direction.
 * Recharges add to the wallet, commissions and payouts take from it.
 */
const ENTRY_DISPLAY: Record<LedgerEntryType, { label: string; icon: LucideIcon; credit: boolean }> = {
  wallet_recharge: { label: 'Wallet recharge', icon: ArrowDownLeft, credit: true },
  commission_deduct: { label: 'Platform commission', icon: ReceiptText, credit: false },
  payout: { label: 'Payout', icon: ArrowUpRight, credit: false },
};

/** Written by the stores_welcome_credit trigger (supabase/launch_prep.sql). */
const WELCOME_NOTE = 'Welcome bonus credit';
const WELCOME_CREDIT = 200;
/** How long the welcome banner stays on the wallet after the store is created. */
const WELCOME_BANNER_DAYS = 14;

function isWelcomeCredit(entry: StoreLedgerEntry): boolean {
  return entry.type === 'wallet_recharge' && entry.note === WELCOME_NOTE;
}

function LedgerRow({ entry }: { entry: StoreLedgerEntry }) {
  const welcome = isWelcomeCredit(entry);
  const display = ENTRY_DISPLAY[entry.type];
  const { credit } = display;
  const label = welcome ? 'Welcome bonus' : display.label;
  const Icon = welcome ? Gift : display.icon;
  const amount = Math.abs(entry.amount);

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
          credit ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
        }`}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-navy">{label}</p>
        <p className="truncate text-xs text-slate-500">
          {formatDateTime(entry.created_at)}
          {entry.note ? ` · ${entry.note}` : ''}
        </p>
      </div>
      <p className={`shrink-0 text-sm font-semibold ${credit ? 'text-emerald-600' : 'text-slate-700'}`}>
        {credit ? '+' : '−'}
        {formatINR(amount)}
      </p>
    </li>
  );
}

export default function WalletPage({ store }: { store: Store }) {
  const { refreshStore } = useAuth();
  const [entries, setEntries] = useState<StoreLedgerEntry[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rechargeOpen, setRechargeOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      // Refresh the balance and the history together so they stay consistent.
      const [ledger, storeResult] = await Promise.all([fetchLedger(store.id), refreshStore()]);
      setEntries(ledger);
      if (storeResult.error) setError(storeResult.error);
    } catch (loadError) {
      setError(toMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [store.id, refreshStore]);

  useEffect(() => {
    void load();
  }, [load]);

  const balance = store.wallet_balance ?? 0;
  const lowBalance = balance < LOW_BALANCE_THRESHOLD;
  const storeAgeDays = store.created_at ? (Date.now() - new Date(store.created_at).getTime()) / 86_400_000 : Infinity;
  const showWelcome = storeAgeDays <= WELCOME_BANNER_DAYS && (entries ?? []).some(isWelcomeCredit);
  // New store, history loaded, but no welcome entry: the device/phone/account had already claimed it.
  const bonusAlreadyUsed =
    storeAgeDays <= WELCOME_BANNER_DAYS && entries !== null && !entries.some(isWelcomeCredit);

  return (
    <section className="space-y-4 px-4 pb-6 pt-5">
      <h1 className="text-2xl font-extrabold tracking-tight text-navy">Wallet</h1>

      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 p-5 text-white shadow-lg shadow-emerald-700/25">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-12 right-10 h-24 w-24 rounded-full bg-amber-400/20" />
        <p className="relative flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-50/90">
          <Banknote className="h-4 w-4" aria-hidden="true" />
          Wallet balance
        </p>
        <p className="relative mt-1 text-5xl font-extrabold tracking-tight">{formatINR(balance)}</p>
        <p className="relative mt-2 truncate text-sm font-medium text-emerald-50/90">{store.name}</p>
        <button
          type="button"
          onClick={() => setRechargeOpen(true)}
          className="relative mt-4 inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-bold text-emerald-700 shadow-md transition-colors hover:bg-emerald-50"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Balance
        </button>
      </div>

      <p className="flex items-start gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 text-xs text-slate-600 shadow-sm">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
        This balance pays BachatBox platform commissions. The fee for each order is deducted automatically when you
        verify its pickup.
      </p>

      {showWelcome && (
        <p className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-800">
          <Gift className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" />
          <span>
            <span className="font-bold">Welcome to BachatBox!</span> We added {formatINR(WELCOME_CREDIT)} free starter
            credit to cover your first commissions.
          </span>
        </p>
      )}

      {bonusAlreadyUsed && (
        <p className="flex items-start gap-2 rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 text-xs text-slate-600 shadow-sm">
          <Gift className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
          The {formatINR(WELCOME_CREDIT)} welcome credit wasn't added because this device, phone number or account has
          already used it. Tap Add Balance to top up.
        </p>
      )}

      {lowBalance && (
        <FormMessage tone="info">
          {balance < 0
            ? 'Your wallet is negative. Platform commissions are deducted from this balance, so please recharge soon.'
            : 'Your balance is low. Platform commissions are deducted from this balance after each pickup.'}
        </FormMessage>
      )}

      {error && <FormMessage tone="error">{error}</FormMessage>}

      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="flex items-center justify-between px-4 pb-2 pt-4">
          <h2 className="text-base font-bold text-navy">Transactions</h2>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            aria-label="Refresh wallet"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-navy disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>

        {entries === null && loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-600" aria-label="Loading transactions" />
          </div>
        ) : entries && entries.length > 0 ? (
          <>
            <ul className="divide-y divide-slate-100">
              {entries.map((entry) => (
                <LedgerRow key={entry.id} entry={entry} />
              ))}
            </ul>
            {entries.length === LEDGER_PAGE_SIZE && (
              <p className="px-4 py-3 text-center text-[11px] text-slate-500">
                Showing the latest {LEDGER_PAGE_SIZE} transactions.
              </p>
            )}
          </>
        ) : (
          entries && (
            <p className="px-4 pb-6 pt-2 text-center text-sm text-slate-500">
              No transactions yet. Commissions appear here after each pickup.
            </p>
          )
        )}
      </div>

      <AccountActions />

      {rechargeOpen && (
        <RechargeSheet
          store={store}
          onClose={() => {
            setRechargeOpen(false);
            void load();
          }}
        />
      )}
    </section>
  );
}
