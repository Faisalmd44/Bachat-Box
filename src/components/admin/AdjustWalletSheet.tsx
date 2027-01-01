import { useState, type FormEvent } from 'react';
import { Loader2, Minus, Plus, StickyNote } from 'lucide-react';
import { adjustWallet } from '../../lib/adminApi';
import { toMessage } from '../../lib/errors';
import { formatINR, roundMoney } from '../../lib/format';
import type { AdminDebitType, Store } from '../../types/database';
import BottomSheet from '../ui/BottomSheet';
import FormMessage from '../ui/FormMessage';
import TextField from '../ui/TextField';

type Direction = 'add' | 'deduct';

/** Quick chips: signed amounts. */
const QUICK_AMOUNTS = [200, 500, 1000, -100] as const;
const MAX_AMOUNT = 100000;

const DEBIT_TYPES: readonly { value: AdminDebitType; label: string; hint: string }[] = [
  { value: 'payout', label: 'Payout / refund', hint: 'Money returned to the store' },
  { value: 'commission_deduct', label: 'Extra commission', hint: 'Counts toward platform earnings' },
];

type AdjustWalletSheetProps = {
  store: Store;
  onClose: () => void;
  onAdjusted: (message: string) => void;
};

export default function AdjustWalletSheet({ store, onClose, onAdjusted }: AdjustWalletSheetProps) {
  const [direction, setDirection] = useState<Direction>('add');
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [debitType, setDebitType] = useState<AdminDebitType>('payout');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsed = Number(amount);
  const valid = amount.trim() !== '' && Number.isFinite(parsed) && parsed > 0 && parsed <= MAX_AMOUNT;
  const signed = valid ? roundMoney(direction === 'add' ? parsed : -parsed) : 0;
  const currentBalance = store.wallet_balance ?? 0;
  const newBalance = roundMoney(currentBalance + signed);

  function pickQuick(value: number) {
    setDirection(value > 0 ? 'add' : 'deduct');
    setAmount(String(Math.abs(value)));
    setError(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!valid) {
      setError(`Enter an amount between ₹1 and ${formatINR(MAX_AMOUNT)}.`);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const balance = await adjustWallet(store.id, signed, note.trim() || null, debitType);
      onAdjusted(
        `${direction === 'add' ? 'Added' : 'Deducted'} ${formatINR(Math.abs(signed))} ${
          direction === 'add' ? 'to' : 'from'
        } ${store.name}. New balance ${formatINR(balance)}.`,
      );
    } catch (saveError) {
      setError(toMessage(saveError));
      setSaving(false);
    }
  }

  return (
    <BottomSheet title="Adjust Wallet" onClose={onClose}>
      <p className="text-sm text-slate-600">
        <span className="font-semibold text-navy">{store.name}</span> · current balance{' '}
        <span className={`font-bold ${currentBalance < 0 ? 'text-red-600' : 'text-navy'}`}>{formatINR(currentBalance)}</span>
      </p>

      <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-4">
        {/* Quick chips */}
        <div className="grid grid-cols-4 gap-2" role="group" aria-label="Quick amounts">
          {QUICK_AMOUNTS.map((value) => {
            const selected = valid && signed === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={selected}
                onClick={() => pickQuick(value)}
                className={`rounded-xl border py-2.5 text-sm font-extrabold transition-colors ${
                  selected
                    ? value > 0
                      ? 'border-emerald-600 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-600/20'
                      : 'border-amber-500 bg-amber-50 text-amber-800 ring-2 ring-amber-500/20'
                    : 'border-slate-200 bg-white text-navy hover:border-emerald-200'
                }`}
              >
                {value > 0 ? '+' : '−'}
                {formatINR(Math.abs(value))}
              </button>
            );
          })}
        </div>

        {/* Direction + custom amount */}
        <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1" role="group" aria-label="Add or deduct">
          {(['add', 'deduct'] as const).map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={direction === value}
              onClick={() => setDirection(value)}
              className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-sm font-semibold transition-colors ${
                direction === value
                  ? value === 'add'
                    ? 'bg-white text-emerald-700 shadow-sm'
                    : 'bg-white text-amber-700 shadow-sm'
                  : 'text-slate-500 hover:text-navy'
              }`}
            >
              {value === 'add' ? <Plus className="h-4 w-4" aria-hidden="true" /> : <Minus className="h-4 w-4" aria-hidden="true" />}
              {value === 'add' ? 'Add' : 'Deduct'}
            </button>
          ))}
        </div>

        <TextField
          id="adjust-amount"
          label="Amount"
          prefix="₹"
          type="number"
          inputMode="decimal"
          min={1}
          max={MAX_AMOUNT}
          step="0.01"
          placeholder="Custom amount"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="text-base font-bold"
        />

        {direction === 'deduct' && (
          <fieldset>
            <legend className="mb-2 text-xs font-semibold text-slate-700">Record deduction as</legend>
            <div className="grid grid-cols-2 gap-2">
              {DEBIT_TYPES.map((option) => {
                const selected = debitType === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setDebitType(option.value)}
                    className={`rounded-xl border p-2.5 text-left transition-colors ${
                      selected
                        ? 'border-amber-500 bg-amber-50 ring-2 ring-amber-500/20'
                        : 'border-slate-200 bg-white hover:border-amber-200'
                    }`}
                  >
                    <span className="block text-sm font-semibold text-navy">{option.label}</span>
                    <span className="block text-[11px] leading-tight text-slate-500">{option.hint}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>
        )}

        <TextField
          id="adjust-note"
          label="Note (optional)"
          icon={StickyNote}
          maxLength={200}
          placeholder={direction === 'add' ? 'UPI ref #1234' : 'Manual adjustment'}
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />

        {valid && (
          <p className="rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-600">
            New balance: <span className={`font-bold ${newBalance < 0 ? 'text-red-600' : 'text-navy'}`}>{formatINR(newBalance)}</span>
          </p>
        )}

        {error && <FormMessage tone="error">{error}</FormMessage>}

        <button
          type="submit"
          disabled={saving || !valid}
          className={`flex w-full items-center justify-center gap-2 rounded-xl py-3.5 text-sm font-bold text-white shadow-md transition-colors disabled:opacity-50 ${
            direction === 'add'
              ? 'bg-emerald-600 shadow-emerald-600/20 hover:bg-emerald-700'
              : 'bg-amber-600 shadow-amber-600/20 hover:bg-amber-700'
          }`}
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {valid
            ? `${direction === 'add' ? 'Add' : 'Deduct'} ${formatINR(Math.abs(signed))}`
            : direction === 'add'
              ? 'Add balance'
              : 'Deduct balance'}
        </button>
      </form>
    </BottomSheet>
  );
}
