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
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-800 bg-slate-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
    >
      <ul className="mx-auto flex max-w-md">
        {items.map(({ id, label, icon: Icon }) => {
          const isActive = id === active;
          return (
            <li key={id} className="flex-1">
              <button
                type="button"
                onClick={() => onChange(id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex w-full flex-col items-center gap-1 pb-2 pt-3 text-[11px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-500 ${
                  isActive ? 'text-orange-500' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`absolute top-0 h-0.5 w-10 rounded-full bg-amber-400 transition-opacity ${
                    isActive ? 'opacity-100' : 'opacity-0'
                  }`}
                />
                <Icon className="h-5 w-5" strokeWidth={isActive ? 2.5 : 2} aria-hidden="true" />
                <span>{label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
