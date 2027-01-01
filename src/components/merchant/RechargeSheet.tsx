import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Check, CheckCircle2, Clock, Copy, Hash, Loader2, Smartphone, XCircle } from 'lucide-react';
import { toMessage } from '../../lib/errors';
import { formatDateTime, formatINR } from '../../lib/format';
import { fetchMyRechargeRequests, fetchRechargeInfo, submitRechargeRequest } from '../../lib/merchantApi';
import { upiPaymentLink } from '../../lib/upi';
import type { RechargeInfo, RechargeRequest, RechargeStatus, Store } from '../../types/database';
import BottomSheet from '../ui/BottomSheet';
import FormMessage from '../ui/FormMessage';
import TextField from '../ui/TextField';

const QUICK_AMOUNTS = [200, 500, 1000] as const;
const UTR_PATTERN = /^[A-Za-z0-9]{6,30}$/;

const STATUS_DISPLAY: Record<RechargeStatus, { label: string; className: string; icon: typeof Clock }> = {
  pending: { label: 'Pending', className: 'bg-amber-50 text-amber-800 ring-amber-200', icon: Clock },
  approved: { label: 'Added', className: 'bg-emerald-50 text-emerald-700 ring-emerald-200', icon: CheckCircle2 },
  rejected: { label: 'Rejected', className: 'bg-slate-100 text-slate-600 ring-slate-200', icon: XCircle },
};

type RechargeSheetProps = {
  store: Store;
  onClose: () => void;
};

export default function RechargeSheet({ store, onClose }: RechargeSheetProps) {
  const [info, setInfo] = useState<RechargeInfo | null>(null);
  const [infoError, setInfoError] = useState<string | null>(null);
  const [amountText, setAmountText] = useState('500');
  const [utr, setUtr] = useState('');
  const [copied, setCopied] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState<RechargeRequest | null>(null);
  const [requests, setRequests] = useState<RechargeRequest[] | null>(null);

  const loadRequests = useCallback(async () => {
    try {
      setRequests(await fetchMyRechargeRequests(store.id));
    } catch {
      setRequests([]);
    }
  }, [store.id]);

  useEffect(() => {
    let cancelled = false;
    fetchRechargeInfo()
      .then((result) => {
        if (!cancelled) setInfo(result);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setInfoError(toMessage(loadError));
      });
    void loadRequests();
    return () => {
      cancelled = true;
    };
  }, [loadRequests]);

  const minAmount = info?.min_amount ?? 100;
  const maxAmount = info?.max_amount ?? 50000;
  const amount = Number(amountText);
  const amountValid =
    amountText.trim() !== '' && Number.isInteger(amount) && amount >= minAmount && amount <= maxAmount;
  const ready = info !== null && info.configured;

  async function copyUpiId() {
    if (!info) return;
    try {
      await navigator.clipboard.writeText(info.upi_id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(`Couldn't copy. The UPI ID is ${info.upi_id}`);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!amountValid) {
      setError(`Enter a whole amount from ${formatINR(minAmount)} to ${formatINR(maxAmount)}.`);
      return;
    }
    const trimmedUtr = utr.trim().replace(/\s/g, '');
    if (trimmedUtr !== '' && !UTR_PATTERN.test(trimmedUtr)) {
      setError('The UTR / reference should be 6–30 letters or digits (usually 12 digits).');
      return;
    }
    setSubmitting(true);
    try {
      setSubmitted(await submitRechargeRequest(store.id, amount, trimmedUtr === '' ? null : trimmedUtr));
      void loadRequests();
    } catch (submitError) {
      setError(toMessage(submitError));
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <BottomSheet title="Add Balance" onClose={onClose}>
        <div className="flex flex-col items-center py-4 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50">
            <Clock className="h-8 w-8 text-emerald-600" aria-hidden="true" />
          </span>
          <p className="mt-3 text-lg font-extrabold text-navy">Request sent</p>
          <p className="mt-1 max-w-xs text-sm text-slate-500">
            We'll add {formatINR(submitted.amount)} to your wallet once we confirm the payment
            {submitted.utr ? ` (UTR ${submitted.utr})` : ''}. This usually takes a few hours.
          </p>
          <button
            type="button"
            onClick={onClose}
            className="mt-5 w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700"
          >
            Done
          </button>
        </div>
      </BottomSheet>
    );
  }

  return (
    <BottomSheet title="Add Balance" onClose={onClose}>
      <p className="text-sm text-slate-600">
        Your wallet pays BachatBox's platform commission, deducted automatically after each verified pickup.
      </p>

      {infoError && (
        <div className="mt-3">
          <FormMessage tone="error">{infoError}</FormMessage>
        </div>
      )}
      {info && !info.configured && (
        <div className="mt-3">
          <FormMessage tone="info">UPI recharge isn't set up yet. Please contact BachatBox support.</FormMessage>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
        {/* Step 1: amount */}
        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">1 · Amount</p>
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Quick amounts">
            {QUICK_AMOUNTS.map((value) => {
              const selected = amountValid && amount === value;
              return (
                <button
                  key={value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setAmountText(String(value))}
                  className={`rounded-xl border py-3 text-base font-extrabold transition-colors ${
                    selected
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-600/20'
                      : 'border-slate-200 bg-white text-navy hover:border-emerald-200'
                  }`}
                >
                  {formatINR(value)}
                </button>
              );
            })}
          </div>
          <div className="mt-2">
            <TextField
              id="recharge-amount"
              label="Or enter an amount"
              prefix="₹"
              type="number"
              inputMode="numeric"
              min={minAmount}
              max={maxAmount}
              step={1}
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
              hint={`${formatINR(minAmount)} to ${formatINR(maxAmount)}`}
              className="font-bold"
            />
          </div>
        </div>

        {/* Step 2: pay */}
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">2 · Pay via UPI</p>
          {info === null && !infoError ? (
            <Loader2 className="mx-auto h-5 w-5 animate-spin text-emerald-600" aria-label="Loading UPI details" />
          ) : ready ? (
            <>
              <div className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-500">Pay to {info.upi_name}</p>
                  <p className="truncate font-mono text-sm font-bold text-navy">{info.upi_id}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void copyUpiId()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 shadow-sm hover:bg-emerald-50"
                >
                  {copied ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                  {copied ? 'Copied' : 'Copy UPI ID'}
                </button>
              </div>
              <a
                href={amountValid ? upiPaymentLink(info.upi_id, info.upi_name, amount) : undefined}
                aria-disabled={!amountValid}
                onClick={(event) => {
                  if (!amountValid) event.preventDefault();
                }}
                className={`mt-3 flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 transition-colors ${
                  amountValid ? 'bg-emerald-600 hover:bg-emerald-700' : 'pointer-events-none bg-emerald-600/50'
                }`}
              >
                <Smartphone className="h-4 w-4" aria-hidden="true" />
                Pay {amountValid ? formatINR(amount) : ''} via UPI
              </a>
              <p className="mt-2 text-[11px] text-slate-500">
                Opens GPay, PhonePe, Paytm or any UPI app. If it doesn't open, copy the UPI ID and pay manually.
              </p>
            </>
          ) : null}
        </div>

        {/* Step 3: request approval */}
        {ready && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-emerald-800">3 · Confirm your payment</p>
            <TextField
              id="recharge-utr"
              label="UTR / transaction reference (optional)"
              icon={Hash}
              inputMode="numeric"
              autoComplete="off"
              maxLength={30}
              placeholder="12-digit UTR from your UPI app"
              value={utr}
              onChange={(e) => setUtr(e.target.value)}
              hint="Adding the UTR gets your balance approved faster."
            />
            {error && (
              <div className="mt-3">
                <FormMessage tone="error">{error}</FormMessage>
              </div>
            )}
            <button
              type="submit"
              disabled={submitting || !amountValid}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-600 bg-white py-3 text-sm font-bold text-emerald-700 transition-colors hover:bg-emerald-50 disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}I have paid — Request approval
            </button>
          </div>
        )}
      </form>

      {requests && requests.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">Your recent requests</p>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200/80 bg-white">
            {requests.map((request) => {
              const { label, className, icon: Icon } = STATUS_DISPLAY[request.status];
              return (
                <li key={request.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-navy">{formatINR(request.amount)}</p>
                    <p className="truncate text-[11px] text-slate-500">
                      {formatDateTime(request.created_at)}
                      {request.utr ? ` · UTR ${request.utr}` : ''}
                      {request.admin_note ? ` · ${request.admin_note}` : ''}
                    </p>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ${className}`}
                  >
                    <Icon className="h-3 w-3" aria-hidden="true" />
                    {label}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </BottomSheet>
  );
}
