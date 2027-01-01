import { useState } from 'react';
import { AlertTriangle, ClipboardCheck, CirclePlus, Flame, ShoppingBag, Store as StoreIcon, Wallet } from 'lucide-react';
import AppHeader from './components/AppHeader';
import BachatBoxLogo from './components/BachatBoxLogo';
import BottomNav from './components/BottomNav';
import SplashScreen from './components/SplashScreen';
import { useAuth } from './context/AuthContext';
import {
  CUSTOMER_TABS,
  DEFAULT_CUSTOMER_TAB,
  DEFAULT_MERCHANT_TAB,
  MERCHANT_TABS,
  type CustomerTab,
  type MerchantTab,
} from './lib/navigation';
import AuthPage from './pages/AuthPage';
import PlaceholderPage from './pages/PlaceholderPage';
import ProfilePage from './pages/ProfilePage';

// ---------------------------------------------------------------------------
// Role views. Each owns its own tab state, so switching roles unmounts one and
// mounts the other with its default tab.
// ---------------------------------------------------------------------------

function CustomerView() {
  const [tab, setTab] = useState<CustomerTab>(DEFAULT_CUSTOMER_TAB);

  return (
    <>
      <main className="mx-auto w-full max-w-md flex-1 pb-24">
        {tab === 'live-deals' && (
          <PlaceholderPage
            icon={Flame}
            title="Live Deals"
            description="Flash surplus deals from bakeries, cloud kitchens, dairy and kirana stores near you."
          />
        )}
        {tab === 'my-pickups' && (
          <PlaceholderPage
            icon={ShoppingBag}
            title="My Pickups"
            description="Your reserved boxes, pickup windows and pickup codes."
          />
        )}
        {tab === 'profile' && <ProfilePage />}
      </main>
      <BottomNav items={CUSTOMER_TABS} active={tab} onChange={setTab} />
    </>
  );
}

function MerchantView() {
  const { store } = useAuth();
  const [tab, setTab] = useState<MerchantTab>(DEFAULT_MERCHANT_TAB);

  return (
    <>
      <main className="mx-auto w-full max-w-md flex-1 pb-24">
        {store ? (
          <p className="mx-4 mt-4 flex items-center gap-2 text-sm text-slate-300">
            <StoreIcon className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <span className="truncate font-semibold text-white">{store.name}</span>
            {store.is_verified && <span className="text-xs text-amber-400">Verified</span>}
          </p>
        ) : (
          <div className="mx-4 mt-4 flex gap-3 rounded-xl bg-amber-400/10 p-3 text-sm text-amber-400 ring-1 ring-amber-400/30">
            <StoreIcon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>No store is linked to your account yet. Store setup is coming in a later step.</p>
          </div>
        )}

        {tab === 'post-deal' && (
          <PlaceholderPage
            icon={CirclePlus}
            title="Post a Deal"
            description="List surplus items with a deal price, quantity and pickup window."
          />
        )}
        {tab === 'orders' && (
          <PlaceholderPage
            icon={ClipboardCheck}
            title="Orders & Verify"
            description="See incoming reservations and verify customer pickup codes at the counter."
          />
        )}
        {tab === 'wallet' && (
          <PlaceholderPage
            icon={Wallet}
            title="Wallet"
            description="Your balance, commission deductions, recharges and payouts."
          />
        )}
      </main>
      <BottomNav items={MERCHANT_TABS} active={tab} onChange={setTab} />
    </>
  );
}

// ---------------------------------------------------------------------------
// Account error (e.g. profile row could not be read or created because of RLS)
// ---------------------------------------------------------------------------

function AccountErrorScreen({ message }: { message: string }) {
  const { refreshAccount, signOut } = useAuth();

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-slate-950 px-6 text-center">
      <BachatBoxLogo size="md" />
      <div className="w-full max-w-sm rounded-2xl bg-slate-900 p-5 ring-1 ring-slate-800">
        <AlertTriangle className="mx-auto h-8 w-8 text-amber-400" aria-hidden="true" />
        <h1 className="mt-3 text-base font-semibold text-white">We couldn't load your account</h1>
        <p className="mt-1 break-words text-sm text-slate-400">{message}</p>
        <div className="mt-5 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={refreshAccount}
            className="rounded-xl bg-orange-500 py-2.5 text-sm font-semibold text-white hover:bg-orange-400"
          >
            Try again
          </button>
          <button
            type="button"
            onClick={() => void signOut()}
            className="rounded-xl border border-slate-700 py-2.5 text-sm font-semibold text-slate-200 hover:border-slate-500"
          >
            Log out
          </button>
        </div>
      </div>
    </main>
  );
}

// ---------------------------------------------------------------------------
// Root
// ---------------------------------------------------------------------------

export default function App() {
  const { session, profile, initializing, accountLoading, accountError } = useAuth();

  if (initializing) return <SplashScreen />;
  if (!session) return <AuthPage />;
  if (accountError) return <AccountErrorScreen message={accountError} />;
  if (accountLoading || !profile) return <SplashScreen />;

  return (
    <div className="flex min-h-dvh flex-col bg-slate-950">
      <AppHeader />
      {profile.role === 'merchant' ? <MerchantView /> : <CustomerView />}
    </div>
  );
}
