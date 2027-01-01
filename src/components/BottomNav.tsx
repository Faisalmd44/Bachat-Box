import type { NavItem } from '../lib/navigation';

type BottomNavProps<T extends string> = {
  items: readonly NavItem<T>[];
  active: T;
  onChange: (tab: T) => void;
};

/** Fixed mobile bottom bar. Pass CUSTOMER_TABS or MERCHANT_TABS from lib/navigation. */
export default function BottomNav<T extends string>({ items, active, onChange }: BottomNavProps<T>) {
  return (
    <nav
      aria-label="Main navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md"
    >
      <ul className="mx-auto flex max-w-md px-2">
        {items.map(({ id, label, icon: Icon }) => {
          const isActive = id === active;
          return (
            <li key={id} className="flex-1">
              <button
                type="button"
                onClick={() => onChange(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex w-full flex-col items-center gap-1 rounded-xl py-2 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                  isActive ? 'text-emerald-600' : 'text-slate-500 hover:text-navy'
                }`}
              >
                <span
                  className={`flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                    isActive ? 'bg-emerald-50' : 'bg-transparent'
                  }`}
                >
                  <Icon className="h-5 w-5" strokeWidth={isActive ? 2.5 : 2} aria-hidden="true" />
                </span>
                <span>{label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
