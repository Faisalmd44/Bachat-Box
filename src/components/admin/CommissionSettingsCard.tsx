import { useEffect, useState, type FormEvent } from 'react';
import { AtSign, Loader2, Percent, Settings2, User } from 'lucide-react';
import { fetchSettings, updateSettings, updateUpiSettings } from '../../lib/adminApi';
import { toMessage } from '../../lib/errors';
import { formatINR } from '../../lib/format';
import type { PlatformSettings } from '../../types/database';
import FormMessage from '../ui/FormMessage';
import TextField from '../ui/TextField';
import { CARD } from './ui';

const UPI_PLACEHOLDER = 'yourupi@okaxis';
const UPI_ID_PATTERN = /^[a-z0-9._-]{2,256}@[a-z]{2,64}$/;

/** Fee for an example deal price, same formula as reserve_deal in admin_v2.sql. */
function exampleFee(dealPrice: number, percent: number, minFee: number): number {
  return Math.max(minFee, Math.round((dealPrice * percent) / 100));
}

export default function CommissionSettingsCard() {
  const [settings, setSettings] = useState<PlatformSettings | null>(null);
  const [percent, setPercent] = useState('');
  const [minFee, setMinFee] = useState('');
  const [upiId, setUpiId] = useState('');
  const [upiName, setUpiName] = useState('');
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchSettings()
      .then((result) => {
        if (cancelled) return;
        setSettings(result);
        setPercent(String(result.commission_percent));
        setMinFee(String(result.min_commission_fee));
        setUpiId(result.admin_upi_id);
        setUpiName(result.admin_upi_name);
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(toMessage(loadError));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const percentValue = Number(percent);
  const minFeeValue = Number(minFee);
  const valid =
    percent.trim() !== '' &&
    minFee.trim() !== '' &&
    Number.isFinite(percentValue) &&
    Number.isFinite(minFeeValue) &&
    percentValue >= 0 &&
    percentValue <= 50 &&
    minFeeValue >= 0 &&
    minFeeValue <= 500 &&
    UPI_ID_PATTERN.test(upiId.trim().toLowerCase()) &&
    upiName.trim().length >= 1 &&
    upiName.trim().length <= 50;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid) {
      setError('Commission must be 0–50%, the minimum fee ₹0–₹500, and the UPI ID like name@okaxis.');
      return;
    }
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      let result = await updateSettings(percentValue, minFeeValue);
      const nextUpiId = upiId.trim().toLowerCase();
      const nextUpiName = upiName.trim();
      if (nextUpiId !== result.admin_upi_id || nextUpiName !== result.admin_upi_name) {
        result = await updateUpiSettings(nextUpiId, nextUpiName);
      }
      setSettings(result);
      setEditing(false);
      setSaved(true);
    } catch (saveError) {
      setError(toMessage(saveError));
    } finally {
      setSaving(false);
    }
  }

  function cancel() {
    if (settings) {
      setPercent(String(settings.commission_percent));
      setMinFee(String(settings.min_commission_fee));
      setUpiId(settings.admin_upi_id);
      setUpiName(settings.admin_upi_name);
    }
    setEditing(false);
    setError(null);
  }

  return (
    <div className={`${CARD} p-4`}>
      <div className="flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2 text-sm font-bold text-navy">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-50">
            <Settings2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
          </span>
          Platform Settings
        </h2>
        {settings && !editing && (
          <button
            type="button"
            onClick={() => {
              setEditing(true);
              setSaved(false);
            }}
            className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 shadow-sm hover:border-emerald-200 hover:bg-emerald-50"
          >
            Edit
          </button>
        )}
      </div>

      {!settings && !error && (
        <Loader2 className="mx-auto mt-4 h-5 w-5 animate-spin text-emerald-600" aria-label="Loading settings" />
      )}

      {settings && !editing && (
        <div className="mt-3 grid grid-cols-2 gap-2">
          <div className="rounded-xl bg-emerald-50 px-3 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">Commission</p>
            <p className="text-xl font-extrabold text-navy">{settings.commission_percent}%</p>
          </div>
          <div className="rounded-xl bg-amber-50 px-3 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-amber-800">Minimum fee</p>
            <p className="text-xl font-extrabold text-navy">{formatINR(settings.min_commission_fee)}</p>
          </div>
          <div className="col-span-2 rounded-xl bg-slate-50 px-3 py-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Recharge UPI (payee)</p>
            <p className="truncate font-mono text-sm font-bold text-navy">{settings.admin_upi_id}</p>
            <p className="truncate text-xs text-slate-500">{settings.admin_upi_name}</p>
          </div>
        </div>
      )}
      {settings && settings.admin_upi_id === UPI_PLACEHOLDER && (
        <div className="mt-3">
          <FormMessage tone="info">
            Set your real UPI ID. Until then merchants see "UPI recharge isn't set up yet" and can't pay.
          </FormMessage>
        </div>
      )}

      {settings && editing && (
        <form onSubmit={handleSubmit} noValidate className="mt-3 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <TextField
              id="commission-percent"
              label="Commission %"
              icon={Percent}
              type="number"
              inputMode="decimal"
              min={0}
              max={50}
              step="0.5"
              value={percent}
              onChange={(e) => setPercent(e.target.value)}
            />
            <TextField
              id="min-fee"
              label="Minimum fee"
              prefix="₹"
              type="number"
              inputMode="decimal"
              min={0}
              max={500}
              step="1"
              value={minFee}
              onChange={(e) => setMinFee(e.target.value)}
            />
          </div>
          <TextField
            id="admin-upi-id"
            label="Recharge UPI ID (money goes here)"
            icon={AtSign}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="name@okaxis"
            value={upiId}
            onChange={(e) => setUpiId(e.target.value)}
          />
          <TextField
            id="admin-upi-name"
            label="Payee name shown in UPI apps"
            icon={User}
            maxLength={50}
            value={upiName}
            onChange={(e) => setUpiName(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={cancel}
              disabled={saving}
              className="rounded-xl border border-slate-200 bg-white py-2.5 text-sm font-semibold text-slate-700 hover:border-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !valid}
              className="flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700 disabled:opacity-50"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              Save
            </button>
          </div>
        </form>
      )}

      {settings && (
        <p className="mt-3 text-xs text-slate-500">
          Commission applies to new reservations. Example: a {formatINR(99)} deal pays{' '}
          <span className="font-semibold text-navy">
            {formatINR(
              valid && editing
                ? exampleFee(99, percentValue, minFeeValue)
                : exampleFee(99, settings.commission_percent, settings.min_commission_fee),
            )}
          </span>
          , a {formatINR(300)} deal pays{' '}
          <span className="font-semibold text-navy">
            {formatINR(
              valid && editing
                ? exampleFee(300, percentValue, minFeeValue)
                : exampleFee(300, settings.commission_percent, settings.min_commission_fee),
            )}
          </span>
          .
        </p>
      )}

      {error && (
        <div className="mt-3">
          <FormMessage tone="error">{error}</FormMessage>
        </div>
      )}
      {saved && (
        <div className="mt-3">
          <FormMessage tone="success">Settings saved.</FormMessage>
        </div>
      )}
    </div>
  );
}
