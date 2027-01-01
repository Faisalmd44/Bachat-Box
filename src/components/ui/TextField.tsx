import type { InputHTMLAttributes, ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  id: string;
  label: string;
  icon?: LucideIcon;
  /** Text shown inside the field on the left, e.g. "₹". Ignored if `icon` is set. */
  prefix?: string;
  /** Element pinned to the right edge, e.g. a show-password button. */
  trailing?: ReactNode;
  hint?: string;
};

export default function TextField({
  id,
  label,
  icon: Icon,
  prefix,
  trailing,
  hint,
  className = '',
  ...inputProps
}: TextFieldProps) {
  const hasLeading = Icon !== undefined || prefix !== undefined;

  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-xs font-semibold text-slate-700">
        {label}
      </label>
      <div className="relative">
        {Icon ? (
          <Icon
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
        ) : (
          prefix !== undefined && (
            <span
              className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-500"
              aria-hidden="true"
            >
              {prefix}
            </span>
          )
        )}
        <input
          id={id}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className={`w-full rounded-xl border border-slate-200 bg-white py-3 text-sm text-navy shadow-sm placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-4 focus:ring-emerald-600/15 disabled:bg-slate-50 disabled:opacity-70 ${
            hasLeading ? 'pl-10' : 'pl-3.5'
          } ${trailing ? 'pr-11' : 'pr-3.5'} ${className}`}
          {...inputProps}
        />
        {trailing && <div className="absolute right-1.5 top-1/2 -translate-y-1/2">{trailing}</div>}
      </div>
      {hint && (
        <p id={`${id}-hint`} className="mt-1 text-[11px] text-slate-500">
          {hint}
        </p>
      )}
    </div>
  );
}
