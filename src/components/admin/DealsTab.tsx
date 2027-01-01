import { useCallback, useEffect, useState } from 'react';
import { Clock, Loader2, Package, PackageX, Trash2 } from 'lucide-react';
import { adminDeleteDeal, adminSetDealStatus, fetchAdminDeals } from '../../lib/adminApi';
import { toMessage } from '../../lib/errors';
import { formatINR, formatPickupTime } from '../../lib/format';
import type { AdminDealRow } from '../../types/database';
import FormMessage from '../ui/FormMessage';
import { Badge, CARD, EmptyBlock, LoadingBlock, PillGroup } from './ui';

type DealFilter = 'live' | 'all';

const FILTERS: readonly { value: DealFilter; label: string }[] = [
  { value: 'live', label: 'Live now' },
  { value: 'all', label: 'All recent' },
];

/** What customers effectively see, not just the stored status. */
function displayStatus(deal: AdminDealRow, now: number): { label: string; tone: 'emerald' | 'amber' | 'slate' } {
  if (deal.status === 'sold_out') return { label: 'Sold out', tone: 'slate' };
  if (deal.status === 'expired' || new Date(deal.pickup_end).getTime() <= now) return { label: 'Ended', tone: 'slate' };
  if (deal.quantity_available <= 0) return { label: 'No stock', tone: 'slate' };
  if (deal.store_is_active === false) return { label: 'Store paused', tone: 'amber' };
  return { label: 'Live', tone: 'emerald' };
}

type DealRowProps = {
  deal: AdminDealRow;
  busy: 'sold_out' | 'delete' | null;
  disabled: boolean;
  confirmingDelete: boolean;
  onSoldOut: () => void;
  onDeleteTap: () => void;
  onDeleteCancel: () => void;
};

function DealRow({ deal, busy, disabled, confirmingDelete, onSoldOut, onDeleteTap, onDeleteCancel }: DealRowProps) {
  const status = displayStatus(deal, Date.now());

  return (
    <li className="px-4 py-3">
      <div className="flex gap-3">
        <img
          src={deal.image_url}
          alt=""
          loading="lazy"
          className="h-16 w-16 shrink-0 rounded-xl border border-slate-200/80 bg-slate-100 object-cover"
        />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p className="truncate text-sm font-bold text-navy">{deal.title}</p>
            <Badge tone={status.tone}>{status.label}</Badge>
          </div>
          <p className="truncate text-xs text-slate-500">{deal.store_name ?? 'Deleted store'}</p>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
            <span className="font-bold text-navy">{formatINR(deal.deal_price)}</span>
            <span className="line-through">{formatINR(deal.original_price)}</span>
            <span className="inline-flex items-center gap-0.5">
              <Package className="h-3 w-3" aria-hidden="true" />
              {deal.quantity_available} left
            </span>
            <span className="inline-flex items-center gap-0.5">
              <Clock className="h-3 w-3" aria-hidden="true" />
              {formatPickupTime(deal.pickup_end)}
            </span>
          </p>
        </div>
      </div>

      <div className="mt-2.5 flex justify-end gap-2">
        {confirmingDelete ? (
          <>
            <span className="mr-auto self-center text-xs font-medium text-red-700">Delete this deal permanently?</span>
            <button
              type="button"
              onClick={onDeleteCancel}
              disabled={disabled}
              className="rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-200"
            >
              Keep
            </button>
            <button
              type="button"
              onClick={onDeleteTap}
              disabled={disabled}
              className="inline-flex items-center gap-1 rounded-full bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
            >
              {busy === 'delete' && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              Delete
            </button>
          </>
        ) : (
          <>
            {deal.status === 'live' && (
              <button
                type="button"
                onClick={onSoldOut}
                disabled={disabled}
                className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-amber-50 hover:text-amber-800 disabled:opacity-50"
              >
                {busy === 'sold_out' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <PackageX className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                Mark Sold Out
              </button>
            )}
            <button
              type="button"
              onClick={onDeleteTap}
              disabled={disabled}
              className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-red-600 ring-1 ring-red-200 hover:bg-red-50 disabled:opacity-50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Delete
            </button>
          </>
        )}
      </div>
    </li>
  );
}

export default function DealsTab() {
  const [filter, setFilter] = useState<DealFilter>('live');
  const [deals, setDeals] = useState<AdminDealRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<{ dealId: string; action: 'sold_out' | 'delete' } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const load = useCallback(async (nextFilter: DealFilter) => {
    setLoading(true);
    setError(null);
    try {
      setDeals(await fetchAdminDeals(nextFilter === 'live'));
    } catch (loadError) {
      setError(toMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setDeals(null);
    void load(filter);
  }, [filter, load]);

  async function markSoldOut(deal: AdminDealRow) {
    setBusy({ dealId: deal.id, action: 'sold_out' });
    setError(null);
    setNotice(null);
    try {
      await adminSetDealStatus(deal.id, 'sold_out');
      setNotice(`"${deal.title}" marked sold out.`);
      await load(filter);
    } catch (actionError) {
      setError(toMessage(actionError));
    } finally {
      setBusy(null);
    }
  }

  async function deleteDeal(deal: AdminDealRow) {
    if (confirmDeleteId !== deal.id) {
      setConfirmDeleteId(deal.id);
      return;
    }
    setBusy({ dealId: deal.id, action: 'delete' });
    setError(null);
    setNotice(null);
    try {
      await adminDeleteDeal(deal.id);
      setDeals((current) => current?.filter((item) => item.id !== deal.id) ?? null);
      setNotice(`"${deal.title}" deleted.`);
    } catch (actionError) {
      setError(toMessage(actionError));
    } finally {
      setBusy(null);
      setConfirmDeleteId(null);
    }
  }

  return (
    <div className="space-y-3">
      <PillGroup options={FILTERS} value={filter} onChange={setFilter} label="Deal filter" size="sm" />
      {error && <FormMessage tone="error">{error}</FormMessage>}
      {notice && <FormMessage tone="success">{notice}</FormMessage>}

      <div className={`overflow-hidden ${CARD}`}>
        {deals === null && loading ? (
          <LoadingBlock label="Loading deals" />
        ) : deals && deals.length > 0 ? (
          <ul className="divide-y divide-slate-100">
            {deals.map((deal) => (
              <DealRow
                key={deal.id}
                deal={deal}
                busy={busy?.dealId === deal.id ? busy.action : null}
                disabled={busy !== null}
                confirmingDelete={confirmDeleteId === deal.id}
                onSoldOut={() => void markSoldOut(deal)}
                onDeleteTap={() => void deleteDeal(deal)}
                onDeleteCancel={() => setConfirmDeleteId(null)}
              />
            ))}
          </ul>
        ) : (
          <EmptyBlock>{filter === 'live' ? 'No live deals right now.' : 'No deals yet.'}</EmptyBlock>
        )}
      </div>
    </div>
  );
}
