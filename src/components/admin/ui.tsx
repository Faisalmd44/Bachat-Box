import type { ReactNode } from 'react';
import { Loader2 } from 'lucide-react';

export const CARD = 'rounded-2xl border border-slate-200/80 bg-white shadow-sm';

export function SectionTitle({ children, action }: { children: string; action?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between px-1">
      <h2 className="text-xs font-bold uppercase tracking-wide text-slate-500">{children}</h2>
      {action}
    </div>
  );
}

type Option<T extends string> = { value: T; label: string };

/** Horizontally scrolling filter / tab chips. Emerald when selected. */
export function PillGroup<T extends string>({
  options,
  value,
  onChange,
  label,
  size = 'md',
}: {
  options: readonly Option<T>[];
  value: T;
  onChange: (value: T) => void;
  label: string;
  size?: 'sm' | 'md';
}) {
  return (
    <div role="group" aria-label={label} className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(option.value)}
            className={`shrink-0 rounded-full border font-semibold transition-colors ${
              size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-sm'
            } ${
              selected
                ? 'border-emerald-600 bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                : 'border-slate-200 bg-white text-slate-700 shadow-sm hover:border-emerald-200 hover:bg-emerald-50'
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function LoadingBlock({ label }: { label: string }) {
  return (
    <div className="flex justify-center py-10">
      <Loader2 className="h-5 w-5 animate-spin text-emerald-600" aria-label={label} />
    </div>
  );
}

export function EmptyBlock({ children }: { children: string }) {
  return <p className="px-4 py-10 text-center text-sm text-slate-500">{children}</p>;
}

/** Small status badge. */
export function Badge({ tone, children }: { tone: 'emerald' | 'amber' | 'slate' | 'red'; children: string }) {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    amber: 'bg-amber-50 text-amber-800 ring-amber-200',
    slate: 'bg-slate-100 text-slate-600 ring-slate-200',
    red: 'bg-red-50 text-red-700 ring-red-200',
  };
  return (
    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ring-1 ${tones[tone]}`}>
      {children}
    </span>
  );
}
