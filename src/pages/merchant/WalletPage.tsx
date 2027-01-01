import { useCallback, useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Banknote, Loader2, ReceiptText, RefreshCw, type LucideIcon } from 'lucide-react';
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

function LedgerRow({ entry }: { entry: StoreLedgerEntry }) {
  const { label, icon: Icon, credit } = ENTRY_DISPLAY[entry.type];
  const amount = Math.abs(entry.amount);

  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <div
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
          credit ? 'bg-emerald-500/10 text-emerald-400' : 'bg-orange-500/10 text-orange-500'
        }`}
      >
        <Icon className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-white">{label}</p>
        <p className="truncate text-xs text-slate-500">
          {formatDateTime(entry.created_at)}
          {entry.note ? ` · ${entry.note}` : ''}
        </p>
      </div>
      <p className={`shrink-0 text-sm font-semibold ${credit ? 'text-emerald-400' : 'text-slate-200'}`}>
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

  return (
    <section className="space-y-4 px-4 pb-6 pt-5">
      <h1 className="text-xl font-bold text-white">Wallet</h1>

      <div className="rounded-2xl bg-gradient-to-br from-orange-500 to-amber-400 p-5 text-slate-950 shadow-lg shadow-orange-500/20">
        <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-900/80">
          <Banknote className="h-4 w-4" aria-hidden="true" />
          Wallet balance
        </p>
        <p className="mt-1 text-4xl font-extrabold">{formatINR(balance)}</p>
        <p className="mt-1 truncate text-xs font-medium text-slate-900/80">{store.name}</p>
      </div>

      {lowBalance && (
        <FormMessage tone="info">
          {balance < 0
            ? 'Your wallet is negative. Platform commissions are deducted from this balance, so please recharge soon.'
            : 'Your balance is low. Platform commissions are deducted from this balance after each pickup.'}
        </FormMessage>
      )}

      {error && <FormMessage tone="error">{error}</FormMessage>}

      <div className="overflow-hidden rounded-2xl bg-slate-900 ring-1 ring-slate-800">
        <div className="flex items-center justify-between px-4 pb-2 pt-4">
          <h2 className="text-base font-bold text-white">Transactions</h2>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            aria-label="Refresh wallet"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>

        {entries === null && loading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-orange-500" aria-label="Loading transactions" />
          </div>
        ) : entries && entries.length > 0 ? (
          <>
            <ul className="divide-y divide-slate-800">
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
          entries && <p className="px-4 pb-6 pt-2 text-center text-sm text-slate-400">No transactions yet.</p>
        )}
      </div>
    </section>
  );
}
