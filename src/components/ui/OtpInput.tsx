import { useState } from 'react';

type OtpInputProps = {
  id: string;
  length: number;
  value: string;
  onChange: (digits: string) => void;
  disabled?: boolean;
};

/**
 * OTP-style digit boxes. A single transparent <input> sits on top of the boxes,
 * so typing, paste, SMS autofill and the numeric keypad all behave normally.
 */
export default function OtpInput({ id, length, value, onChange, disabled = false }: OtpInputProps) {
  const [focused, setFocused] = useState(false);
  const activeIndex = Math.min(value.length, length - 1);

  return (
    <div className="relative">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]*"
        maxLength={length}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, length))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        // text-base avoids iOS zooming into the field
        className="absolute inset-0 z-10 h-full w-full cursor-text text-base opacity-0"
      />
      <div aria-hidden="true" className="grid gap-3" style={{ gridTemplateColumns: `repeat(${length}, minmax(0, 1fr))` }}>
        {Array.from({ length }, (_, index) => {
          const digit = value[index] ?? '';
          const isActive = focused && index === activeIndex;
          return (
            <div
              key={index}
              className={`flex h-16 items-center justify-center rounded-2xl border-2 bg-white font-mono text-3xl font-extrabold text-navy shadow-sm transition-all ${
                isActive
                  ? 'border-emerald-600 ring-4 ring-emerald-600/15'
                  : digit
                    ? 'border-slate-300'
                    : 'border-slate-200'
              } ${disabled ? 'opacity-60' : ''}`}
            >
              {digit || (isActive && <span className="h-8 w-0.5 animate-pulse rounded bg-emerald-600" />)}
            </div>
          );
        })}
      </div>
    </div>
  );
}
