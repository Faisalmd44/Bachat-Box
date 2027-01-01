import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';

type PlaceholderPageProps = {
  icon: LucideIcon;
  title: string;
  description: string;
  children?: ReactNode;
};

/** Stand-in for screens that are built in later steps. */
export default function PlaceholderPage({ icon: Icon, title, description, children }: PlaceholderPageProps) {
  return (
    <section className="flex flex-col items-center px-6 pt-16 text-center">
      <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl bg-orange-500/10 ring-1 ring-orange-500/30">
        <Icon className="h-8 w-8 text-orange-500" aria-hidden="true" />
      </div>
      <h1 className="text-xl font-bold text-white">{title}</h1>
      <p className="mt-2 max-w-xs text-sm text-slate-400">{description}</p>
      <span className="mt-6 rounded-full bg-slate-900 px-3 py-1 text-xs font-medium text-amber-400 ring-1 ring-slate-800">
        Coming soon
      </span>
      {children}
    </section>
  );
}
