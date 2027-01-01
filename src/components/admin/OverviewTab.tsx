import { useCallback, useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, RefreshCw, ReceiptText, TrendingUp, type LucideIcon } from 'lucide-react';
import { fetchOverview, fetchRecentLedger } from '../../lib/adminApi';
import { toMessage } from '../../lib/errors';
import { formatDateTime, formatINR } from '../../lib/format';
import type { AdminLedgerRow, AdminOverview, LedgerEntryType } from '../../types/database';
import FormMessage from '../ui/FormMessage';
import { CARD, EmptyBlock, LoadingBlock, SectionTitle } from './ui';

const LEDGER_LIMIT = 50;

const LEDGER_DISPLAY: Record<LedgerEntryType, { label: string; icon: LucideIcon; tone: string; sign: string }> = {
  commission_deduct: { label: 'Commission', icon: ReceiptText, tone: 'bg-emerald-50 text-emerald-600', sign: '+' },
  wallet_recharge: { label: 'Recharge', icon: ArrowDownLeft, tone: 'bg-amber-50 text-amber-600', sign: '' },
  payout: { label: 'Payout', icon: ArrowUpRight, tone: 'bg-slate-100 text-slate-600', sign: '' },
};

function Stat({ label, value, tone = 'text-navy' }: { label: string; value: string; tone?: string }) {
  return (
    <div className={`${CARD} px-3 py-3`}>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-0.5 text-xl font-extrabold ${tone}`}>{value}</p>
    </div>
  );
}

export default function OverviewTab() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [ledger, setLedger] = useState<AdminLedgerRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [nextOverview, nextLedger] = await Promise.all([fetchOverview(), fetchRecentLedger(LEDGER_LIMIT)]);
      setOverview(nextOverview);
      setLedger(nextLedger);
    } catch (loadError) {
      setError(toMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-5">
      {error && <FormMessage tone="error">{error}</FormMessage>}

      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 p-5 text-white shadow-lg shadow-emerald-700/25">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10" />
        <div className="relative flex items-start justify-between gap-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-50/90">
            <TrendingUp className="h-4 w-4" aria-hidden="true" />
            Total platform commission earned
          </p>
          <button
            type="button"
            onClick={() => void load()}
            disabled={loading}
            aria-label="Refresh overview"
            className="rounded-full bg-white/15 p-1.5 text-white hover:bg-white/25 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
        </div>
        <p className="relative mt-1 text-4xl font-extrabold tracking-tight">
          {overview ? formatINR(overview.commission_total) : '—'}
        </p>
        <p className="relative mt-2 text-sm text-emerald-50/90">
          {overview ? `${overview.picked_up_count} completed pickups` : '\u00a0'}
        </p>
      </div>

      {overview && (
        <div className="grid grid-cols-2 gap-2.5">
          <Stat label="Stores" value={`${overview.store_count}`} />
          <Stat label="Verified" value={`${overview.verified_count}`} tone="text-emerald-700" />
          <Stat label="Paused" value={`${overview.paused_count}`} tone={overview.paused_count > 0 ? 'text-amber-700' : 'text-navy'} />
          <Stat label="Live deals" value={`${overview.live_deal_count}`} />
          <Stat label="Active reservations" value={`${overview.reserved_order_count}`} />
          <Stat
            label="Wallets total"
            value={formatINR(overview.wallet_total)}
            tone={overview.wallet_total < 0 ? 'text-red-600' : 'text-navy'}
          />
        </div>
      )}

      <section>
        <SectionTitle>Recent commission ledger</SectionTitle>
        <div className={`overflow-hidden ${CARD}`}>
          {ledger === null && loading ? (
            <LoadingBlock label="Loading ledger" />
          ) : ledger && ledger.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {ledger.map((entry) => {
                const { label, icon: Icon, tone, sign } = LEDGER_DISPLAY[entry.type];
                return (
                  <li key={entry.id} className="flex items-center gap-3 px-4 py-3">
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${tone}`}>
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-navy">{entry.store_name ?? 'Deleted store'}</p>
                      <p className="truncate text-xs text-slate-500">
                        {label} · {formatDateTime(entry.created_at)}
                        {entry.note ? ` · ${entry.note}` : ''}
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold text-navy">
                      {sign}
                      {formatINR(Math.abs(entry.amount))}
                    </p>
                  </li>
                );
              })}
            </ul>
          ) : (
            <EmptyBlock>No commissions or recharges yet.</EmptyBlock>
          )}
        </div>
      </section>
    </div>
  );
}
