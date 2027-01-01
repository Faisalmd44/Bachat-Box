import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, Hash, Loader2, RefreshCw, Store as StoreIcon, X } from 'lucide-react';
import { fetchRechargeRequests, reviewRechargeRequest } from '../../lib/adminApi';
import { toMessage } from '../../lib/errors';
import { formatDateTime, formatINR } from '../../lib/format';
import type { AdminRechargeRow, RechargeStatus } from '../../types/database';
import FormMessage from '../ui/FormMessage';
import { Badge, CARD, EmptyBlock, LoadingBlock, PillGroup } from './ui';

const FILTERS: readonly { value: RechargeStatus; label: string }[] = [
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
];

type Decision = 'approve' | 'reject';

type RequestRowProps = {
  request: AdminRechargeRow;
  confirming: Decision | null;
  busy: boolean;
  disabled: boolean;
  onDecide: (decision: Decision, note: string) => void;
  onCancel: () => void;
};

function RequestRow({ request, confirming, busy, disabled, onDecide, onCancel }: RequestRowProps) {
  const [note, setNote] = useState('');
  const [copied, setCopied] = useState(false);
  const pending = request.status === 'pending';

  async function copyUtr() {
    if (!request.utr) return;
    try {
      await navigator.clipboard.writeText(request.utr);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard blocked; the UTR is visible on screen anyway.
    }
  }

  return (
    <li className="px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xl font-extrabold text-navy">{formatINR(request.amount)}</p>
          <p className="flex items-center gap-1 truncate text-xs text-slate-500">
            <StoreIcon className="h-3 w-3 shrink-0 text-emerald-600" aria-hidden="true" />
            {request.store_name ?? 'Deleted store'}
            {request.store_phone ? ` · ${request.store_phone}` : ''}
          </p>
          <p className="text-[11px] text-slate-400">Requested {formatDateTime(request.created_at)}</p>
        </div>
        {!pending && (
          <Badge tone={request.status === 'approved' ? 'emerald' : 'slate'}>
            {request.status === 'approved' ? 'Approved' : 'Rejected'}
          </Badge>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2">
        <span className="flex min-w-0 items-center gap-1.5 text-xs text-slate-600">
          <Hash className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
          {request.utr ? (
            <span className="truncate font-mono font-bold text-navy">{request.utr}</span>
          ) : (
            <span className="italic text-amber-700">No UTR given: check your bank app by amount and time</span>
          )}
        </span>
        {request.utr && (
          <button
            type="button"
            onClick={() => void copyUtr()}
            aria-label="Copy UTR"
            className="shrink-0 rounded-full p-1.5 text-slate-500 hover:bg-white hover:text-emerald-700"
          >
            {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
          </button>
        )}
      </div>

      {request.admin_note && <p className="mt-1.5 text-xs text-slate-500">Note: {request.admin_note}</p>}

      {pending &&
        (confirming ? (
          <div className="mt-3 space-y-2 rounded-xl border border-slate-200 bg-white p-3">
            <p className="text-xs font-medium text-navy">
              {confirming === 'approve'
                ? `Add ${formatINR(request.amount)} to ${request.store_name ?? 'this store'}? Only approve after the money shows in your bank.`
                : 'Reject this request? The merchant will see it as rejected.'}
            </p>
            <label htmlFor={`note-${request.id}`} className="sr-only">
              Note (optional)
            </label>
            <input
              id={`note-${request.id}`}
              type="text"
              maxLength={200}
              placeholder={confirming === 'approve' ? 'Note (optional)' : 'Reason, e.g. payment not received'}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs text-navy placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/15"
            />
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onCancel}
                disabled={disabled}
                className="rounded-full bg-slate-100 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => onDecide(confirming, note)}
                disabled={disabled}
                className={`inline-flex items-center justify-center gap-1 rounded-full py-2 text-xs font-bold text-white disabled:opacity-50 ${
                  confirming === 'approve' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
                {confirming === 'approve' ? 'Approve & credit' : 'Reject'}
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => onDecide('reject', '')}
              disabled={disabled}
              className="inline-flex items-center justify-center gap-1 rounded-full bg-white py-2 text-xs font-semibold text-red-600 ring-1 ring-red-200 hover:bg-red-50 disabled:opacity-50"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Reject
            </button>
            <button
              type="button"
              onClick={() => onDecide('approve', '')}
              disabled={disabled}
              className="inline-flex items-center justify-center gap-1 rounded-full bg-emerald-600 py-2 text-xs font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              Approve
            </button>
          </div>
        ))}
    </li>
  );
}

export default function RequestsTab({ onPendingCount }: { onPendingCount: (count: number) => void }) {
  const [filter, setFilter] = useState<RechargeStatus>('pending');
  const [requests, setRequests] = useState<AdminRechargeRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{ id: string; decision: Decision } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(
    async (nextFilter: RechargeStatus) => {
      setLoading(true);
      setError(null);
      try {
        const rows = await fetchRechargeRequests(nextFilter);
        setRequests(rows);
        if (nextFilter === 'pending') onPendingCount(rows.length);
      } catch (loadError) {
        setError(toMessage(loadError));
      } finally {
        setLoading(false);
      }
    },
    [onPendingCount],
  );

  useEffect(() => {
    setRequests(null);
    setConfirm(null);
    void load(filter);
  }, [filter, load]);

  async function decide(request: AdminRechargeRow, decision: Decision, note: string) {
    if (confirm?.id !== request.id || confirm.decision !== decision) {
      setConfirm({ id: request.id, decision });
      return;
    }
    setBusyId(request.id);
    setError(null);
    setNotice(null);
    try {
      await reviewRechargeRequest(request.id, decision === 'approve', note.trim() || null);
      setNotice(
        decision === 'approve'
          ? `Approved. ${formatINR(request.amount)} added to ${request.store_name ?? 'the store'}.`
          : 'Request rejected.',
      );
      setConfirm(null);
      await load(filter);
    } catch (reviewError) {
      setError(toMessage(reviewError));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <PillGroup options={FILTERS} value={filter} onChange={setFilter} label="Request status" size="sm" />
        </div>
        <button
          type="button"
          onClick={() => void load(filter)}
          disabled={loading}
          aria-label="Refresh requests"
          className="shrink-0 rounded-full border border-slate-200 bg-white p-2 text-slate-500 shadow-sm hover:text-emerald-600 disabled:opacity-50"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
        </button>
      </div>

      {filter === 'pending' && (
        <p className="px-1 text-xs text-slate-500">
          Match each request with a credit in your bank or UPI app (amount + UTR) before approving.
        </p>
      )}
      {error && <FormMessage tone="error">{error}</FormMessage>}
      {notice && <FormMessage tone="success">{notice}</FormMessage>}

      <div className={`overflow-hidden ${CARD}`}>
        {requests === null && loading ? (
          <LoadingBlock label="Loading requests" />
        ) : requests && requests.length > 0 ? (
          <ul className="divide-y divide-slate-100">
            {requests.map((request) => (
              <RequestRow
                key={request.id}
                request={request}
                confirming={confirm?.id === request.id ? confirm.decision : null}
                busy={busyId === request.id}
                disabled={busyId !== null}
                onDecide={(decision, note) => void decide(request, decision, note)}
                onCancel={() => setConfirm(null)}
              />
            ))}
          </ul>
        ) : (
          <EmptyBlock>{filter === 'pending' ? 'No pending recharge requests.' : `No ${filter} requests.`}</EmptyBlock>
        )}
      </div>
    </div>
  );
}
