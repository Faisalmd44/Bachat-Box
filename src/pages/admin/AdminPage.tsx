import { useCallback, useState } from 'react';
import { ArrowLeft, Loader2, ShieldAlert } from 'lucide-react';
import CommissionSettingsCard from '../../components/admin/CommissionSettingsCard';
import DealsTab from '../../components/admin/DealsTab';
import OrdersTab from '../../components/admin/OrdersTab';
import OverviewTab from '../../components/admin/OverviewTab';
import RequestsTab from '../../components/admin/RequestsTab';
import StoresTab from '../../components/admin/StoresTab';
import { PillGroup } from '../../components/admin/ui';
import { useAdminMode } from '../../context/AdminModeContext';
import { useAuth } from '../../context/AuthContext';

type AdminTab = 'overview' | 'requests' | 'stores' | 'deals' | 'orders';


function NotAdmin({ onRecheck }: { onRecheck: () => void }) {
  const { user } = useAuth();
  return (
    <div className="rounded-2xl border border-amber-200 bg-white p-5 shadow-sm">
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-50">
        <ShieldAlert className="h-6 w-6 text-amber-600" aria-hidden="true" />
      </span>
      <h2 className="mt-3 text-base font-bold text-navy">Admin access required</h2>
      <p className="mt-1 text-sm text-slate-600">
        Run <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">supabase/admin_wallet.sql</code>,{' '}
        <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">supabase/admin_v2.sql</code> and{' '}
        <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">supabase/launch_prep.sql</code> in the Supabase SQL
        editor. launch_prep.sql adds faisalmd44@gmail.com automatically; for another account run:
      </p>
      <pre className="mt-3 overflow-x-auto rounded-xl bg-slate-900 p-3 text-[11px] leading-relaxed text-emerald-200">
        {`insert into public.app_admins (user_id)\nvalues ('${user?.id ?? '<your-user-id>'}')\non conflict do nothing;`}
      </pre>
      <button
        type="button"
        onClick={onRecheck}
        className="mt-4 w-full rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white shadow-md shadow-emerald-600/20 hover:bg-emerald-700"
      >
        Check again
      </button>
    </div>
  );
}

/**
 * MVP admin dashboard. The UI is only a convenience: every action is an RPC in
 * supabase/admin_wallet.sql or admin_v2.sql that checks public.app_admins server-side.
 */
export default function AdminPage({ onClose }: { onClose: () => void }) {
  const { isAdmin, recheckAdmin } = useAdminMode();
  const [tab, setTab] = useState<AdminTab>('overview');
  const [pendingRequests, setPendingRequests] = useState<number | null>(null);
  const handlePendingCount = useCallback((count: number) => setPendingRequests(count), []);

  const tabs: readonly { value: AdminTab; label: string }[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'requests', label: pendingRequests ? `Requests (${pendingRequests})` : 'Requests' },
    { value: 'stores', label: 'Stores' },
    { value: 'deals', label: 'Deals' },
    { value: 'orders', label: 'Orders' },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-cream">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-cream/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="mx-auto flex max-w-md items-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            aria-label="Back to app"
            className="rounded-full border border-slate-200 bg-white p-2 text-slate-600 shadow-sm hover:text-navy"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <h1 className="flex-1 text-lg font-extrabold tracking-tight text-navy">Admin Dashboard</h1>
          <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-amber-700 ring-1 ring-amber-200">
            MVP
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-md flex-1 space-y-4 px-4 pb-10 pt-5">
        {isAdmin === null ? (
          <div className="flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-emerald-600" aria-label="Checking admin access" />
          </div>
        ) : !isAdmin ? (
          <NotAdmin onRecheck={recheckAdmin} />
        ) : (
          <>
            <CommissionSettingsCard />
            <div className="sticky top-[calc(env(safe-area-inset-top)+3.75rem)] z-20 -mx-4 bg-cream/95 px-4 py-2 backdrop-blur-md">
              <PillGroup options={tabs} value={tab} onChange={setTab} label="Admin sections" />
            </div>
            {tab === 'overview' && <OverviewTab />}
            {tab === 'requests' && <RequestsTab onPendingCount={handlePendingCount} />}
            {tab === 'stores' && <StoresTab />}
            {tab === 'deals' && <DealsTab />}
            {tab === 'orders' && <OrdersTab />}
          </>
        )}
      </main>
    </div>
  );
}
